// ID Token の署名と、公開する鍵の組。Node.js の標準ライブラリだけを使う
import { createHash, createPublicKey, sign as signBytes, verify as verifyBytes } from "node:crypto";
import type { KeyObject } from "node:crypto";

export type PublicJwk = { readonly kty: "RSA"; readonly n: string; readonly e: string; readonly kid: string; readonly use: "sig"; readonly alg: "RS256" };

export type Signer = {
  readonly algorithm: string;
  /** claims を JWT として署名する */
  readonly sign: (claims: Readonly<Record<string, unknown>>) => Promise<string>;
  /** この OP が署名した JWT なら、内容を返す。有効期限は確かめない */
  readonly verify: (jwt: string) => Promise<Readonly<Record<string, unknown>> | undefined>;
  /** 公開する鍵の組。秘密の鍵の値を含めない */
  readonly jwks: () => { readonly keys: readonly PublicJwk[] };
};

const encode = (value: unknown): string => Buffer.from(JSON.stringify(value), "utf8").toString("base64url");

// base64url は同じバイト列を1通りにだけ書く。読めない文字や余りのビットを無視しない
const decode = (text: string): Buffer | undefined => {
  const bytes = Buffer.from(text, "base64url");
  return bytes.toString("base64url") === text ? bytes : undefined;
};

const objectOf = (text: string): Readonly<Record<string, unknown>> | undefined => {
  const bytes = decode(text);
  if (bytes === undefined) return undefined;
  try {
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Readonly<Record<string, unknown>>) : undefined;
  } catch {
    return undefined;
  }
};

// 秘密の値が混ざらないように、公開する項目だけを選ぶ。kid は RFC 7638 のサムプリントとする
const publicJwkOf = (key: KeyObject): PublicJwk => {
  const { kty, n, e } = (key.type === "private" ? createPublicKey(key) : key).export({ format: "jwk" });
  if (kty !== "RSA" || n === undefined || e === undefined) throw new TypeError("RS256 の鍵は RSA の鍵でなければなりません");
  const kid = createHash("sha256").update(JSON.stringify({ e, kty, n })).digest("base64url");
  return { kty, n, e, kid, use: "sig", alg: "RS256" };
};

/** RS256 の署名。retired には、もう署名には使わず、検証のために公開し続ける鍵を渡す */
export const rs256Signer = (current: KeyObject, retired: readonly KeyObject[] = []): Signer => {
  if (current.type !== "private") throw new TypeError("署名には秘密鍵が必要です");
  for (const key of [current, ...retired]) {
    // RFC 7518 Section 3.3: 2048 ビット以上の鍵を使う
    if (key.asymmetricKeyType !== "rsa" || (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048) throw new TypeError("RS256 の鍵は 2048 ビット以上の RSA の鍵でなければなりません");
  }
  const keys = [current, ...retired].map((key) => ({ jwk: publicJwkOf(key), key: key.type === "private" ? createPublicKey(key) : key }));
  const { kid } = publicJwkOf(current);
  return {
    algorithm: "RS256",
    sign: async (claims) => {
      const input = `${encode({ alg: "RS256", typ: "JWT", kid })}.${encode(claims)}`;
      return `${input}.${signBytes("sha256", Buffer.from(input, "ascii"), current).toString("base64url")}`;
    },
    verify: async (jwt) => {
      const [header, payload, signature, ...rest] = jwt.split(".");
      if (header === undefined || payload === undefined || signature === undefined || rest.length > 0) return undefined;
      const given = objectOf(header);
      const found = keys.find((k) => k.jwk.kid === given?.["kid"]);
      const bytes = decode(signature);
      if (given?.["alg"] !== "RS256" || given["crit"] !== undefined || found === undefined || bytes === undefined) return undefined;
      return verifyBytes("sha256", Buffer.from(`${header}.${payload}`, "ascii"), found.key, bytes) ? objectOf(payload) : undefined;
    },
    jwks: () => ({ keys: keys.map((k) => k.jwk) }),
  };
};
