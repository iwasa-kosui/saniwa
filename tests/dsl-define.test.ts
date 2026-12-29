import { describe, expect, it } from "vitest";
import { RedirectUri } from "../models/session/types.ts";
import { defineBytes, defineDuration, defineString, defineUri, spec } from "../src/dsl/core.ts";

const source = spec("RFC 6749", "3.1.2", "MUST", "出典の例");

describe("型の定義が出典を保持する", () => {
  it("URI 型は出典を保持する", () => {
    const t = defineUri("Endpoint", { schemes: ["https"], sources: [source] });
    expect(t.decl).toMatchObject({ kind: "uri", schemes: ["https"], sources: [source] });
  });

  it("文字列型、バイト列型、期間型は出典を保持する", () => {
    expect(defineString("Text", { charset: "ascii", sources: [source] }).decl).toMatchObject({ sources: [source] });
    expect(defineBytes("Raw", { sources: [source] }).decl).toMatchObject({ sources: [source] });
    expect(defineDuration("Span", { sources: [source] }).decl).toMatchObject({ sources: [source] });
  });

  it("出典を渡さなければ、URI 型は出典のキーを持たない", () => {
    expect(defineUri("Plain", { schemes: ["https"] }).decl).not.toHaveProperty("sources");
  });

  it("RedirectUri は RFC 6749 の出典と、https だけを許す設計判断の出典を持つ", () => {
    const sources = RedirectUri.decl.kind === "uri" ? (RedirectUri.decl.sources ?? []) : [];
    expect(sources.filter((s) => s.document === "RFC 6749")).toHaveLength(2);
    expect(sources.filter((s) => s.document === "saniwa 設計判断")).toHaveLength(1);
    expect(sources.every((s) => s.document === "RFC 6749" || s.document === "saniwa 設計判断")).toBe(true);
  });
});
