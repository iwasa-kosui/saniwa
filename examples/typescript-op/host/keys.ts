import { createHash, generateKeyPair, sign, verify } from "node:crypto";
import type { KeyObject } from "node:crypto";
import { promisify } from "node:util";
import { err, ok } from "../../../generated/typescript/runtime.ts";
import type { Result } from "../../../generated/typescript/runtime.ts";
import { AccountId, MetadataValue, signingAlgorithms } from "../../../generated/typescript/session.ts";
import type { IdTokenClaims, ServerUri } from "../../../generated/typescript/session.ts";

export type PublicJwk = {
  readonly kty: "RSA";
  readonly use: "sig";
  readonly alg: MetadataValue;
  readonly kid: string;
  readonly n: string;
  readonly e: string;
};

export type SigningKey = {
  readonly publicJwk: PublicJwk;
  readonly signIdToken: (claims: IdTokenClaims) => string;
  readonly readIdTokenHint: (text: string, issuer: ServerUri) => Result<AccountId, "UnverifiedHint">;
};

const algorithm = MetadataValue.from("RS256");
const digestAlgorithm = "RSA-SHA256";

const encode = (value: object): string => Buffer.from(JSON.stringify(value), "utf8").toString("base64url");

const decode = (part: string): ReadonlyMap<string, unknown> => {
  try {
    const value: unknown = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
    return new Map<string, unknown>(typeof value === "object" && value !== null ? Object.entries(value) : []);
  } catch {
    return new Map();
  }
};

const publicJwkOf = (publicKey: KeyObject): PublicJwk => {
  const { n, e } = publicKey.export({ format: "jwk" });
  if (n === undefined || e === undefined) throw new Error("RSA の公開鍵ではありません");
  const kid = createHash("sha256").update(JSON.stringify({ e, kty: "RSA", n })).digest("base64url");
  return { kty: "RSA", use: "sig", alg: algorithm, kid, n, e };
};

export const generateSigningKey = async (): Promise<SigningKey> => {
  if (!signingAlgorithms.has(algorithm)) throw new Error("規則が定める署名のアルゴリズムに対応していません");
  const { publicKey, privateKey } = await promisify(generateKeyPair)("rsa", { modulusLength: 2048 });
  const publicJwk = publicJwkOf(publicKey);
  return {
    publicJwk,
    signIdToken: (claims) => {
      const content = `${encode({ alg: algorithm, typ: "JWT", kid: publicJwk.kid })}.${encode({
        iss: claims.issuer,
        sub: claims.subject,
        aud: claims.audience,
        exp: claims.expiresAt,
        iat: claims.issuedAt,
        auth_time: claims.authTime,
        ...(claims.nonce.kind === "Some" ? { nonce: claims.nonce.value } : {}),
      })}`;
      return `${content}.${sign(digestAlgorithm, Buffer.from(content, "ascii"), privateKey).toString("base64url")}`;
    },
    readIdTokenHint: (text, issuer) => {
      const [header, payload, signature, ...rest] = text.split(".");
      if (header === undefined || payload === undefined || signature === undefined || rest.length > 0) return err("UnverifiedHint");
      if (decode(header).get("alg") !== algorithm) return err("UnverifiedHint");
      if (!verify(digestAlgorithm, Buffer.from(`${header}.${payload}`, "utf8"), publicKey, Buffer.from(signature, "base64url"))) return err("UnverifiedHint");
      const claims = decode(payload);
      const subject = AccountId.parse(claims.get("sub"));
      return claims.get("iss") === issuer && subject.kind === "Ok" ? ok(subject.value) : err("UnverifiedHint");
    },
  };
};
