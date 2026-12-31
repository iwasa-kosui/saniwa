import { createHash, createHmac, generateKeyPairSync, sign as signWithKey, timingSafeEqual, verify as verifyWithKey } from "node:crypto";
import type { KeyObject } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { check } from "../src/check/check.ts";
import type { CheckErrorKind } from "../src/check/check.ts";
import type { ExternDecl, Module } from "../src/ir/ir.ts";
import type { Basis, BasisItem } from "../src/ir/provenance.ts";
import { ContractClauseId } from "../src/ir/name.ts";
import { buildTrace, renderTraceMarkdown } from "../src/trace/trace.ts";

type Check = "Verified" | "Rejected";

const root = path.resolve(import.meta.dirname, "..");
const externOf = (name: string): ExternDecl => {
  const found = sessionModule.externs.find((x) => x.name === name);
  if (found === undefined) throw new Error(`外部関数 ${name} がありません`);
  return found;
};
const loadVectors = <V>(file: string): { readonly vectors: readonly V[]; readonly audience?: string } => {
  const parsed: unknown = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  if (typeof parsed !== "object" || parsed === null || !("vectors" in parsed) || !Array.isArray(parsed.vectors)) {
    throw new Error("テストベクターの形式が不正です");
  }
  return { vectors: parsed.vectors, ...("audience" in parsed && typeof parsed.audience === "string" ? { audience: parsed.audience } : {}) };
};

type SecretVector = {
  readonly id: string;
  readonly clause: string;
  readonly client: string;
  readonly registered: string | null;
  readonly presented: string;
  readonly expected: Check;
};

const digestOf = (text: string): Buffer => createHash("sha256").update(text, "utf8").digest();

const verifySecret = (registered: string | null, presented: string): Check => {
  const same = timingSafeEqual(digestOf(presented), digestOf(registered ?? ""));
  return registered !== null && presented.length > 0 && same ? "Verified" : "Rejected";
};

type Attempt = {
  readonly client: string;
  readonly method: "ClientSecretJwt" | "PrivateKeyJwt";
  readonly alg: string;
  readonly signWith: "registered" | "wrong" | "other" | "none";
  readonly now: number;
  readonly claims: Readonly<Record<string, unknown>>;
  readonly tamper?: "payload";
  readonly expected: Check;
};
type AssertionVector = { readonly id: string; readonly clause: string; readonly attempts: readonly Attempt[] };

const secrets: Readonly<Record<string, string>> = { c1: "assertion-secret-c1", c2: "assertion-secret-c2" };
const pair = () => generateKeyPairSync("ec", { namedCurve: "P-256" });
const keyPairs: Readonly<Record<string, ReturnType<typeof pair>>> = { c1: pair(), c2: pair(), other: pair() };
const hmacAlgorithms: Readonly<Record<string, string>> = { HS256: "sha256", HS384: "sha384", HS512: "sha512" };

const encode = (value: unknown): string => Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
const decode = (text: string): unknown => JSON.parse(Buffer.from(text, "base64url").toString("utf8"));
const objectOf = (value: unknown): Readonly<Record<string, unknown>> | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? Object.fromEntries(Object.entries(value)) : undefined;

const buildToken = (a: Attempt): string => {
  const signingInput = `${encode({ alg: a.alg, typ: "JWT" })}.${encode(a.claims)}`;
  const hmac = hmacAlgorithms[a.alg];
  let signature = "";
  if (hmac !== undefined) {
    const key = a.signWith === "registered" ? (secrets[a.client] ?? "unregistered") : a.signWith === "other" ? "other-secret" : "wrong-secret";
    signature = createHmac(hmac, key).update(signingInput).digest("base64url");
  } else if (a.alg !== "none") {
    const owner = a.signWith === "registered" ? (keyPairs[a.client] ?? keyPairs["other"]) : keyPairs["other"];
    if (owner !== undefined) signature = signWithKey("sha256", Buffer.from(signingInput), { key: owner.privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
  }
  if (a.tamper === "payload") return `${encode({ alg: a.alg, typ: "JWT" })}.${encode({ ...a.claims, jti: "tampered" })}.${signature}`;
  return `${signingInput}.${signature}`;
};

const hmacMatches = (algorithm: string, key: string, input: string, signature: string): boolean => {
  const expected = createHmac(algorithm, key).update(input).digest();
  const given = Buffer.from(signature, "base64url");
  return given.length === expected.length && timingSafeEqual(given, expected);
};

const verifyAssertion = (seen: Set<string>, audience: string, client: string, method: "ClientSecretJwt" | "PrivateKeyJwt", token: string, now: number): Check => {
  const parts = token.split(".");
  const [head, body, signature] = parts;
  if (parts.length !== 3 || head === undefined || body === undefined || signature === undefined) return "Rejected";
  const header = objectOf(decode(head));
  const alg = header?.["alg"];
  if (typeof alg !== "string") return "Rejected";
  const input = `${head}.${body}`;
  const hmac = hmacAlgorithms[alg];
  if (method === "ClientSecretJwt") {
    const secret = secrets[client];
    if (hmac === undefined || secret === undefined || !hmacMatches(hmac, secret, input, signature)) return "Rejected";
  } else {
    const owner = keyPairs[client];
    const publicKey: KeyObject | undefined = owner?.publicKey;
    if (alg !== "ES256" || publicKey === undefined) return "Rejected";
    if (!verifyWithKey("sha256", Buffer.from(input), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"))) return "Rejected";
  }
  const claims = objectOf(decode(body));
  if (claims === undefined) return "Rejected";
  const { iss, sub, aud, jti, exp } = claims;
  if (iss === undefined || sub === undefined || aud === undefined || jti === undefined || exp === undefined) return "Rejected";
  if (iss !== client || sub !== client) return "Rejected";
  const audiences = Array.isArray(aud) ? aud : [aud];
  if (!audiences.includes(audience)) return "Rejected";
  if (typeof exp !== "number" || now >= exp) return "Rejected";
  if (typeof jti !== "string" || jti === "") return "Rejected";
  const recorded = `${client}\n${jti}`;
  if (seen.has(recorded)) return "Rejected";
  seen.add(recorded);
  return "Verified";
};

const mapBasis = (basis: Basis, f: (b: BasisItem) => BasisItem): Basis => {
  const [first, ...rest] = basis;
  return [f(first), ...rest.map(f)];
};

const contractOf = (name: string) => {
  const contract = externOf(name).contract;
  if (contract === undefined) throw new Error(`外部関数 ${name} に契約がありません`);
  return contract;
};

describe("外部関数 verifyClientSecret の契約", () => {
  const contract = contractOf("verifyClientSecret");
  const { vectors } = loadVectors<SecretVector>(contract.vectors);

  it("契約を、条項とテストベクターの場所としてデータに持つ", () => {
    expect(contract.vectors).toBe("tests/vectors/client-credential-verification.json");
    expect(contract.clauses.map((c) => c.id)).toEqual(["secret-match", "secret-empty", "secret-constant-time"]);
    for (const c of contract.clauses) expect(c.text.trim().length, c.id).toBeGreaterThan(10);
  });

  it("秘密の比較は、比較の時間から値を推測されない方法とすることを、契約の条項に書く", () => {
    const clause = contract.clauses.find((c) => c.id === "secret-constant-time");
    expect(clause?.text).toContain("比較にかかる時間から登録済みの秘密を推測できない方法");
    expect(clause?.text).toContain("定数時間");
    expect(clause?.text).toContain("長さの異なる値");
  });

  it("テストベクターが、すべての条項を3件以上検査し、契約に無い条項を指さない", () => {
    const declared = contract.clauses.map((c) => c.id as string).sort();
    expect([...new Set(vectors.map((v) => v.clause))].sort()).toEqual(declared);
    for (const clause of declared) expect(vectors.filter((v) => v.clause === clause).length, clause).toBeGreaterThanOrEqual(3);
    expect(new Set(vectors.map((v) => v.id)).size).toBe(vectors.length);
  });

  for (const v of vectors) {
    it(`参照実装が、テストベクターの期待結果を満たす: ${v.clause} ${v.id}`, () => {
      expect(verifySecret(v.registered, v.presented)).toBe(v.expected);
    });
  }

  it("参照実装は、定数時間の比較を使う", () => {
    expect(verifySecret.toString()).toContain("timingSafeEqual");
  });
});

describe("外部関数 verifyClientAssertion の契約", () => {
  const contract = contractOf("verifyClientAssertion");
  const { vectors, audience } = loadVectors<AssertionVector>(contract.vectors);
  const endpoint = audience ?? "";

  it("契約を、条項とテストベクターの場所としてデータに持つ", () => {
    expect(contract.vectors).toBe("tests/vectors/client-assertion-verification.json");
    expect(contract.clauses.map((c) => c.id).sort()).toEqual(
      [
        "assertion-audience",
        "assertion-client",
        "assertion-expiry",
        "assertion-jti-present",
        "assertion-jti-unused",
        "assertion-method",
        "assertion-required-claims",
        "assertion-signature",
      ],
    );
    for (const c of contract.clauses) expect(c.text.trim().length, c.id).toBeGreaterThan(10);
  });

  it("jti の再使用の検出は、検証の成功と記録を不可分にし、失敗した JWT の jti を記録しないことを、条項に書く", () => {
    const clause = contract.clauses.find((c) => c.id === "assertion-jti-unused");
    expect(clause?.text).toContain("不可分");
    expect(clause?.text).toContain("記録しない");
  });

  it("テストベクターが、すべての条項を3件以上検査し、契約に無い条項を指さない", () => {
    const declared = contract.clauses.map((c) => c.id as string).sort();
    expect([...new Set(vectors.map((v) => v.clause))].sort()).toEqual(declared);
    for (const clause of declared) expect(vectors.filter((v) => v.clause === clause).length, clause).toBeGreaterThanOrEqual(3);
    expect(new Set(vectors.map((v) => v.id)).size).toBe(vectors.length);
  });

  for (const v of vectors) {
    it(`参照実装が、テストベクターの期待結果を満たす: ${v.clause} ${v.id}`, () => {
      const seen = new Set<string>();
      for (const [index, attempt] of v.attempts.entries()) {
        const result = verifyAssertion(seen, endpoint, attempt.client, attempt.method, buildToken(attempt), attempt.now);
        expect(result, `${v.id} の ${index + 1} 回目`).toBe(attempt.expected);
      }
    });
  }
});

describe("契約による担保の根拠", () => {
  const contractBases = (name: string) =>
    externOf(name).constraint.basis.flatMap((b) => (b.kind === "requirement" && b.treatment.kind === "contract" ? [{ id: b.id as string, clauses: b.treatment.clauses as readonly string[], reason: b.treatment.reason }] : []));

  it("照合を担う外部関数の制約は、契約の条項を指して、要求を契約により担保すると書く", () => {
    for (const name of ["verifyClientSecret", "verifyClientAssertion"]) {
      const declared = new Set((externOf(name).contract?.clauses ?? []).map((c) => c.id as string));
      const bases = contractBases(name);
      expect(bases.length, name).toBeGreaterThan(0);
      for (const b of bases) {
        expect(b.clauses.length, `${name} ${b.id}`).toBeGreaterThan(0);
        for (const c of b.clauses) expect(declared.has(c), `${name} ${b.id} ${c}`).toBe(true);
        expect(b.reason.trim().length, `${name} ${b.id}`).toBeGreaterThan(5);
      }
    }
    expect(contractBases("verifyClientAssertion").map((b) => b.id)).toEqual(
      expect.arrayContaining([
        "oidc-core/client-auth/client-secret-jwt",
        "oidc-core/client-auth/private-key-jwt",
        "oidc-core/client-auth/jwt-iss",
        "oidc-core/client-auth/jwt-sub",
        "oidc-core/client-auth/jwt-aud",
        "oidc-core/client-auth/jwt-jti",
        "oidc-core/client-auth/jwt-exp",
      ]),
    );
  });

  it("trace は、契約により担保する要求を、要求どおりの適用や一部の適用と区別して出す", () => {
    const trace = buildTrace(sessionModule, []);
    const secret = trace.constraints.find((c) => c.id === "session/client-auth/verify-secret");
    expect(secret?.applied).toBe(true);
    expect(secret?.basis).toContainEqual(expect.objectContaining({ id: "oidc-core/client-auth/client-secret-basic", treatment: "contract", clauses: ["secret-match"] }));
    const markdown = renderTraceMarkdown(trace);
    expect(markdown).toContain("外部関数の契約により担保する (条項 secret-match)");
    expect(markdown).toContain("照合の正しさはモデル検査の対象外で、契約とテストベクターが担う");
  });

  const kinds = (m: Module): readonly CheckErrorKind[] => {
    const r = check(m);
    return r.ok ? [] : r.error.map((e) => e.kind);
  };
  const withExtern = (name: string, f: (e: ExternDecl) => ExternDecl): Module => ({
    ...sessionModule,
    externs: sessionModule.externs.map((e) => (e.name === name ? f(e) : e)),
  });
  const clause = (id: string): ContractClauseId => {
    const parsed = ContractClauseId.parse(id);
    if (!parsed.ok) throw new Error(id);
    return parsed.value;
  };

  it("契約に無い条項を指す根拠は、検査で失敗する", () => {
    const m = withExtern("verifyClientSecret", (e) => ({
      ...e,
      constraint: {
        ...e.constraint,
        basis: mapBasis(e.constraint.basis, (b) =>
          b.kind === "requirement" && b.treatment.kind === "contract" ? { ...b, treatment: { ...b.treatment, clauses: [clause("no-such-clause")] } } : b),
      },
    }));
    expect(kinds(m)).toContain("undefinedReference");
  });

  it("契約を持たない外部関数が、契約による担保を書くと、検査で失敗する", () => {
    const m = withExtern("verifyClientSecret", (e) => {
      const { contract: _contract, ...rest } = e;
      return rest;
    });
    expect(kinds(m)).toContain("invalidSource");
  });

  it("理由が空の契約による担保は、検査で失敗する", () => {
    const m = withExtern("verifyClientSecret", (e) => ({
      ...e,
      constraint: {
        ...e.constraint,
        basis: mapBasis(e.constraint.basis, (b) =>
          b.kind === "requirement" && b.treatment.kind === "contract" ? { ...b, treatment: { ...b.treatment, reason: " " } } : b),
      },
    }));
    expect(kinds(m)).toContain("missingReason");
  });

  it("外部関数ではない制約が、契約による担保を書くと、検査で失敗する", () => {
    const secret = externOf("verifyClientSecret").constraint.basis.find((b) => b.kind === "requirement" && b.treatment.kind === "contract");
    if (secret === undefined) throw new Error("契約による担保がありません");
    const m: Module = {
      ...sessionModule,
      consts: sessionModule.consts.map((c) =>
        c.name === "codeLifetime" && c.constraint !== undefined ? { ...c, constraint: { ...c.constraint, basis: [secret, ...c.constraint.basis] } } : c),
    };
    expect(kinds(m)).toContain("invalidSource");
  });
});
