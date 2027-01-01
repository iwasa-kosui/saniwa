import { createHash, createPrivateKey, createPublicKey, generateKeyPair, sign, verify } from "node:crypto";
import type { KeyObject } from "node:crypto";
import { promisify } from "node:util";
import { err, none, ok, some } from "../../../generated/typescript/runtime.ts";
import type { Option, Result } from "../../../generated/typescript/runtime.ts";
import { AccountId, signingAlgorithms } from "../../../generated/typescript/session.ts";
import type { IdTokenClaims, MetadataValue, ServerUri } from "../../../generated/typescript/session.ts";
import { membersOf } from "./json.ts";
import type { JsonMembers } from "./json.ts";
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

export type SigningKeyFailure = "NotRsa" | "ModulusTooShort" | "PublicExponentOutOfRange" | "Unusable";

const minimumModulusBits = 2048;
const probe = Buffer.from("saniwa", "ascii");

const encode = (value: object): string => Buffer.from(JSON.stringify(value), "utf8").toString("base64url");

const publicJwkOf = (publicKey: KeyObject): PublicJwk => {
  const { n, e } = publicKey.export({ format: "jwk" });
  if (n === undefined || e === undefined) throw new Error("RSA の公開鍵ではありません");
  const kid = createHash("sha256").update(JSON.stringify({ e, kty: "RSA", n })).digest("base64url");
  return { kty: "RSA", use: "sig", alg: algorithm, kid, n, e };
};

const declaredForSigning = (members: JsonMembers) => {
  const operations: unknown = members.get("key_ops");
  return (members.get("use") ?? "sig") === "sig"
    && (members.get("alg") ?? algorithm) === algorithm
    && (operations === undefined || (Array.isArray(operations) && operations.includes("sign")));
};

const privateKeyOf = (members: JsonMembers): Option<KeyObject> => {
  try {
    return some(createPrivateKey({ key: Object.fromEntries(members), format: "jwk" }));
  } catch {
    return none();
  }
};

const signsFor = (privateKey: KeyObject, publicKey: KeyObject) => {
  try {
    return verify(digestAlgorithm, probe, publicKey, sign(digestAlgorithm, probe, privateKey));
  } catch {
    return false;
  }
};

// FIPS 186-5 5.4(e)。範囲外の指数では、署名が入力と同じ値になる鍵を作れる
const hasAllowedExponent = (privateKey: KeyObject) => {
  const exponent = privateKey.asymmetricKeyDetails?.publicExponent;
  return exponent !== undefined && exponent > 2n ** 16n && exponent < 2n ** 256n && exponent % 2n === 1n;
};

export const signingKeyFrom = (jwk: unknown): Result<SigningKey, SigningKeyFailure> => {
  if (!signingAlgorithms.has(algorithm)) throw new Error("規則が定める署名のアルゴリズムに対応していません");
  const members = membersOf(jwk);
  if (members.get("kty") !== "RSA") return err("NotRsa");
  if (!declaredForSigning(members)) return err("Unusable");
  const loaded = privateKeyOf(members);
  if (loaded.kind === "None") return err("Unusable");
  const privateKey = loaded.value;
  if ((privateKey.asymmetricKeyDetails?.modulusLength ?? 0) < minimumModulusBits) return err("ModulusTooShort");
  if (!hasAllowedExponent(privateKey)) return err("PublicExponentOutOfRange");
  const publicKey = createPublicKey(privateKey);
  if (!signsFor(privateKey, publicKey)) return err("Unusable");
  const publicJwk = publicJwkOf(publicKey);
  return ok({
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
        ...(claims.acr.kind === "Some" ? { acr: claims.acr.value } : {}),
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
  });
};

export const generateSigningKey = async (): Promise<SigningKey> => {
  const { privateKey } = await promisify(generateKeyPair)("rsa", { modulusLength: minimumModulusBits });
  const loaded = signingKeyFrom(privateKey.export({ format: "jwk" }));
  if (loaded.kind === "Err") throw new Error("生成した署名の鍵を使用できません");
  return loaded.value;
};
