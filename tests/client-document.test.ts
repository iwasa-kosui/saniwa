import { describe, expect, it } from "vitest";
import { clientIdentifierTable, pathRepresentatives } from "../models/session/abstractions.ts";
import { clientDocumentNotApplied, clientDocumentUnaddressed } from "../models/session/client-document-coverage.ts";
import { clientDocumentRequirements } from "../models/session/client-document-requirements.ts";
import { sessionModule } from "../models/session/index.ts";
import { ServerUri } from "../models/session/types.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Module } from "../src/ir/ir.ts";
import { clientDocumentScenario, clientIdentifierVectors } from "./support/client-document-scenario.ts";

const run = (m: Module, fn: string, args: readonly Value[]): Value => {
  const r = evaluateFn(m, referenceExterns, fn, args);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};

const abstracted = (fn: string, args: readonly Value[]): Value => {
  const abstraction = sessionModule.fnAbstractions.find((a) => a.fn === fn);
  if (abstraction === undefined) throw new Error(`関数 ${fn} の抽象がありません`);
  const r = evaluateFn(sessionModule, referenceExterns, fn, args, abstraction.body);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};

describe("client_id の URL の判定と、文書の検証", () => {
  it.each(clientDocumentScenario)("$label", ({ fn, args, expected }) => {
    expect(key(run(sessionModule, fn, args))).toBe(expected);
  });

  it("テストの見出しが重複しない", () => {
    expect(new Set(clientDocumentScenario.map((s) => s.label)).size).toBe(clientDocumentScenario.length);
  });

  it("文書の URL として認める client_id は、redirect_uri と同じ契約で解釈できる", () => {
    const allowed = clientIdentifierVectors.filter((c) => c.fn === "isClientIdentifierUrl" && run(sessionModule, c.fn, c.args) === true);
    expect(allowed.length).toBeGreaterThan(5);
    for (const { args } of allowed) expect(key(run(sessionModule, "parseClientIdentifier", args))).toBe(key(run(sessionModule, "parseRedirectUri", args)));
  });
});

describe("発行者の識別子との比較", () => {
  const withIssuer = (issuer: string): Module => ({
    ...sessionModule, consts: sessionModule.consts.map((c) => (c.name === "issuer" ? { ...c, value: ServerUri.lit(issuer).expr } : c)),
  });

  it("発行者の識別子と等しい client_id だけを拒否し、正規化すると等しい値は区別する", () => {
    const m = withIssuer("https://op.example/tenant");
    expect(run(m, "isClientIdentifierUrl", ["https://op.example/tenant"])).toBe(false);
    for (const other of ["https://op.example:443/tenant", "https://op.example/tenant/", "https://op.example/%74enant", "https://op.example/Tenant"]) {
      expect(run(m, "isClientIdentifierUrl", [other]), other).toBe(true);
    }
    expect(run(sessionModule, "isClientIdentifierUrl", ["https://op.example/tenant"])).toBe(true);
  });
});

describe("検査に使う対応表", () => {
  it("client_id のラベルの部品が、ラベルの表す URL の解釈と一致する", () => {
    for (const [label, url] of clientIdentifierTable) {
      expect(key(abstracted("parseClientIdentifier", [label])), label).toBe(key(run(sessionModule, "parseClientIdentifier", [url])));
      expect(run(sessionModule, "isClientIdentifierUrl", [url]), url).toBe(true);
    }
  });

  it("パスのドットの要素の判定が、パスのすべての代表値で具体定義と一致する", () => {
    for (const [, value] of pathRepresentatives) expect(abstracted("hasDotSegment", [value]), value).toBe(run(sessionModule, "hasDotSegment", [value]));
  });
});

describe("草案の要求", () => {
  const draft = sessionModule.documents.find((d) => d.id === "oauth-cimd");

  it("草案の版を1つに決め、すべての要求がその版の節を指す", () => {
    expect(draft?.version).toBe("draft-ietf-oauth-client-id-metadata-document-03 (2026-11-02)");
    for (const { def } of clientDocumentRequirements.filter((r) => r.def.document === "oauth-cimd")) {
      expect(def.url, def.id).toBe(`https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-${def.section}`);
    }
  });

  it("引用は、強さの語を含み、省略記号を含まない", () => {
    for (const { def } of clientDocumentRequirements) {
      if (def.keyword !== "語なし") expect(def.quote, def.id).toContain(def.keyword);
      expect(def.quote, def.id).not.toMatch(/\.\.\.|…/u);
    }
  });

  it("未対応の要求と適用しない要求に、重複が無い", () => {
    const listed = [...clientDocumentUnaddressed, ...clientDocumentNotApplied].map((x) => x.requirement);
    expect(new Set(listed).size).toBe(listed.length);
    expect(clientDocumentRequirements.map((r) => r.def.id)).toEqual(expect.arrayContaining(listed));
  });
});
