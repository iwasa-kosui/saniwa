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

  it("RedirectUri の型は、スキームを制限せず、根拠を RFC 6749 の絶対 URI の要求にする", () => {
    expect(RedirectUri.decl).toMatchObject({ kind: "uri" });
    expect(RedirectUri.decl).not.toHaveProperty("schemes");
    const basis = RedirectUri.decl.kind === "uri" ? (RedirectUri.decl.constraint?.basis ?? []) : [];
    expect(basis.map((b) => [b.kind, b.id])).toEqual([["requirement", "rfc6749/redirect-endpoint/absolute-uri"]]);
  });
});
