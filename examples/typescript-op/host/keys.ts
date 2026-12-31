import { createHash, generateKeyPair, sign } from "node:crypto";
import type { KeyObject } from "node:crypto";
import { promisify } from "node:util";
import { err, ok, some } from "../../../generated/typescript/runtime.ts";
import type { Result } from "../../../generated/typescript/runtime.ts";
import { AccountId, signingAlgorithms } from "../../../generated/typescript/session.ts";
import type { IdTokenClaims, MetadataValue, ServerUri } from "../../../generated/typescript/session.ts";
import { algorithm, digestAlgorithm, readSignedJwt } from "./jwt.ts";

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

const encode = (value: object): string => Buffer.from(JSON.stringify(value), "utf8").toString("base64url");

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
      const verified = readSignedJwt(text, () => some(publicKey));
      if (verified.kind === "Err") return err("UnverifiedHint");
      const claims = verified.value;
      const subject = AccountId.parse(claims.get("sub"));
      return claims.get("iss") === issuer && subject.kind === "Ok" ? ok(subject.value) : err("UnverifiedHint");
    },
  };
};
