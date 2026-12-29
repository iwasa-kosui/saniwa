import { describe, expect, it } from "vitest";
import { RedirectUri } from "../models/session/types.ts";
import { defineBytes, defineDuration, defineString, defineUri } from "../src/dsl/core.ts";
import { testConstraint } from "./fixtures/provenance.ts";

const spec = testConstraint("sample");
const expected = { id: "test/sample", title: "sample" };

describe("型の定義が制約の根拠を保持する", () => {
  it("URI 型は制約の根拠を保持する", () => {
    const t = defineUri("Endpoint", { schemes: ["https"], constraint: spec });
    expect(t.decl).toMatchObject({ kind: "uri", schemes: ["https"], constraint: expected });
  });

  it("文字列型、バイト列型、期間型は制約の根拠を保持する", () => {
    expect(defineString("Text", { charset: "ascii", constraint: spec }).decl).toMatchObject({ constraint: expected });
    expect(defineBytes("Raw", { length: 4, constraint: spec }).decl).toMatchObject({ constraint: expected });
    expect(defineDuration("Span", { max: 10, constraint: spec }).decl).toMatchObject({ constraint: expected });
  });

  it("バイト列型と期間型は、制約を持たなければ制約の根拠のキーを持たない", () => {
    expect(defineBytes("Plain", {}).decl).not.toHaveProperty("constraint");
    expect(defineDuration("PlainSpan", {}).decl).not.toHaveProperty("constraint");
  });

  it("RedirectUri の根拠は、要求を厳しくして適用する扱いと設計判断を区別する", () => {
    const basis = RedirectUri.decl.kind === "uri" ? (RedirectUri.decl.constraint?.basis ?? []) : [];
    const requirements = basis.flatMap((b) => (b.kind === "requirement" ? [b] : []));
    const noHttp = requirements.find((b) => b.id === "rfc9700/redirect-uri/no-http");
    expect(noHttp?.treatment.kind).toBe("stricter");
    expect(noHttp?.treatment.kind === "stricter" && noHttp.treatment.reason).toContain("クライアントの種別");
    expect(requirements.find((b) => b.id === "rfc6749/redirect-endpoint/no-fragment")?.treatment.kind).toBe("asRequired");
    expect(basis.filter((b) => b.kind === "decision").map((b) => b.id)).toEqual(["saniwa/redirect-uri/no-custom-scheme"]);
  });
});
