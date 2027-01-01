import { describe, expect, it } from "vitest";
import * as session from "../generated/typescript/session.ts";
import { clientIdentifierTable, hostRepresentatives, pathRepresentatives } from "../models/session/abstractions.ts";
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

  it("発行者の識別子と等しい client_id には、文書が正しくても登録内容を返さない", () => {
    const client = "https://op.example/tenant";
    const none: Value = { kind: "variant", tag: "None" };
    const some = (payload: Value): Value => ({ kind: "variant", tag: "Some", payload });
    const set = (...items: readonly Value[]): Value => ({ kind: "set", items });
    const document: Value = {
      kind: "record",
      fields: {
        clientId: some(client), redirectUris: set("https://client.example/callback"), applicationType: none, authMethods: none, authMethod: none, grantTypes: none, responseTypes: none, credentials: set(),
      },
    };
    const args: readonly Value[] = [client, { kind: "record", fields: { status: 200, document: some(document) } }];
    expect(key(run(withIssuer(client), "documentRegistration", args))).toBe("Err(InvalidClientIdentifier)");
    expect(key(run(sessionModule, "documentRegistration", args))).toMatch(/^Ok\(/u);
  });
});

describe("文書から読む値の型", () => {
  const parsers: Readonly<Record<string, unknown>> = session;
  const accepts = (type: string, value: string): boolean => {
    const parser = parsers[type];
    if (typeof parser !== "object" || parser === null || !("parse" in parser) || typeof parser.parse !== "function") throw new Error(`${type} に parse がありません`);
    return parser.parse(value).kind === "Ok";
  };
  const typeOf = (field: string): string => {
    const document = sessionModule.types.find((t) => t.name === "ClientDocument");
    const ty = document?.kind === "record" ? document.fields.find((f) => f.name === field)?.ty : undefined;
    const inner = ty?.kind === "option" ? ty.inner : ty;
    const elem = inner?.kind === "set" ? inner.elem : inner;
    if (elem?.kind !== "named") throw new Error(`項目 ${field} の型がありません`);
    return elem.name;
  };

  it.each(["authMethods", "authMethod", "grantTypes", "responseTypes"])("%s は、文書の上限に収まる長さの値と、ASCII でない値を受け取れる", (field) => {
    for (const value of ["none", `https://names.example/${"a".repeat(64)}`, "a".repeat(5120), "https://例え.example/方式"]) {
      expect(accepts(typeOf(field), value), `${typeOf(field)} ${value.length}文字`).toBe(true);
    }
  });

  it("文書で対応する値は、リクエストで対応する値と同じである", () => {
    const literals = (name: string): readonly string[] => {
      const value = sessionModule.consts.find((c) => c.name === name)?.value;
      if (value?.kind !== "setLit") throw new Error(`定数 ${name} が集合ではありません`);
      return value.items.map((x) => (x.kind === "strLit" || x.kind === "idLit" ? x.value : ""));
    };
    expect(literals("documentGrantTypes")).toEqual(literals("supportedGrantTypes"));
    expect(literals("documentResponseTypes")).toEqual(literals("supportedResponseTypes"));
  });

  it("リクエストとメタデータの値の上限は、変えない", () => {
    for (const [type, limit] of [["MetadataValue", 64], ["GrantTypeParam", 256], ["ResponseTypeParam", 64]] as const) {
      expect([accepts(type, "a".repeat(limit)), accepts(type, "a".repeat(limit + 1))], type).toEqual([true, false]);
    }
  });
});

describe("検査に使う対応表", () => {
  it("client_id のラベルの部品が、ラベルの表す URL の解釈と一致する", () => {
    for (const [label, url] of clientIdentifierTable) {
      expect(key(abstracted("parseClientIdentifier", [label])), label).toBe(key(run(sessionModule, "parseClientIdentifier", [url])));
      expect(run(sessionModule, "isClientIdentifierUrl", [url]), url).toBe(true);
    }
  });

  it("IP アドレスのホストの判定が、ホストのすべての代表値で具体定義と一致する", () => {
    for (const [, value] of hostRepresentatives) expect(abstracted("isAddressHost", [value]), value).toBe(run(sessionModule, "isAddressHost", [value]));
  });

  it("パスのドットの要素の判定が、パスのすべての代表値で具体定義と一致する", () => {
    for (const [, value] of pathRepresentatives) expect(abstracted("hasDotSegment", [value]), value).toBe(run(sessionModule, "hasDotSegment", [value]));
  });
});

describe("草案の要求", () => {
  const draft = sessionModule.documents.find((d) => d.id === "oauth-cimd");

  it("草案の版を1つに決め、すべての要求がその版の節を指す", () => {
    expect(draft?.version).toBe("draft-ietf-oauth-client-id-metadata-document-03 (2026-11-02)");
    for (const { def } of clientDocumentRequirements.filter((r) => r.def.source.document === "oauth-cimd")) {
      expect(def.source.url, def.id).toBe(`https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-${def.source.section}`);
    }
  });

  it("引用は、強さの語を含み、省略記号を含まない", () => {
    for (const { def } of clientDocumentRequirements) {
      if (def.statement.level !== "語なし") expect(def.statement.quote, def.id).toContain(def.statement.level);
      expect(def.statement.quote, def.id).not.toMatch(/\.\.\.|…/u);
    }
  });

  it("未対応の要求と適用しない要求に、重複が無い", () => {
    const listed = [...clientDocumentUnaddressed, ...clientDocumentNotApplied].map((x) => x.requirement);
    expect(new Set(listed).size).toBe(listed.length);
    expect(clientDocumentRequirements.map((r) => r.def.id)).toEqual(expect.arrayContaining(listed));
  });
});
