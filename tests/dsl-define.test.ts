import { describe, expect, it } from "vitest";
import { RedirectUri } from "../models/session/types.ts";
import {
  defineBytes,
  defineDocument,
  defineDuration,
  defineRequirement,
  defineString,
  defineUri,
  listedUrls,
  ModelDefinitionError,
  namedAnchors,
  numberedAnchors,
} from "../src/dsl/core.ts";
import type { Keyword } from "../src/ir/provenance.ts";
import { testConstraint, testDocument } from "./fixtures/provenance.ts";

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

const documentSpec = { id: "locator-doc", title: "節の URL の試験用の文書", version: "試験", url: "https://example.test/doc" } as const;
const undeclared = { undeclared: { url: "https://example.test/doc", note: "試験用" } } as const;
const declared = <S extends string>(section: S) => ({ section, quote: "試験用の宣言", verified: true });

describe("文書の定義が節の URL を求める", () => {
  it("番号の規則は、文書の URL に節番号のアンカーを付ける", () => {
    const doc = defineDocument({ ...documentSpec, sections: numberedAnchors, keywordNotice: undeclared });
    expect(doc.section("4.1.2")).toEqual({ document: "locator-doc", section: "4.1.2", url: "https://example.test/doc#section-4.1.2" });
  });

  it("アンカー名の対応表は、文書の URL に節のアンカー名を付ける", () => {
    const doc = defineDocument({ ...documentSpec, sections: namedAnchors({ "3.1": "AuthRequest" }), keywordNotice: undeclared });
    expect(doc.section("3.1").url).toBe("https://example.test/doc#AuthRequest");
  });

  it("URL 全体の対応表は、節の URL をそのまま返す", () => {
    const sections = listedUrls({ "7.2": "https://example.test/chapters/session.md" });
    const doc = defineDocument({ ...documentSpec, sections, keywordNotice: undeclared });
    expect(doc.section("7.2").url).toBe("https://example.test/chapters/session.md");
  });

  it("強さの語の解釈を宣言した節の URL も、同じ指定から求める", () => {
    const doc = defineDocument({ ...documentSpec, sections: namedAnchors({ "1.1": "rnc" }), keywordNotice: declared("1.1") });
    expect(doc.def.keywordNotice).toEqual({
      kind: "declared",
      section: "1.1",
      url: "https://example.test/doc#rnc",
      quote: "試験用の宣言",
      verified: true,
    });
  });

  it.each([
    ["アンカー名の対応表", namedAnchors<string>({ "1": "notation" })],
    ["URL 全体の対応表", listedUrls<string>({ "1": "https://example.test/doc#notation" })],
  ])("%sに無い節は、定義の時点で失敗する", (_, sections) => {
    const doc = defineDocument({ ...documentSpec, sections, keywordNotice: undeclared });
    expect(() => doc.section("9.9")).toThrow(ModelDefinitionError);
    expect(() => doc.section("toString")).toThrow("節 toString が URL の対応表にありません");
    expect(() => defineDocument({ ...documentSpec, sections, keywordNotice: declared("9.9") })).toThrow("節 9.9 が URL の対応表にありません");
  });
});

describe("要求の引用は、強さの語を含む", () => {
  const defining = (level: Keyword, quote: string) => () =>
    defineRequirement({
      id: "test-doc/level/sample",
      title: "試験用の要求",
      source: testDocument.section("2"),
      statement: { level, quote, verified: true },
      applicability: { subject: "OP", condition: "なし" },
    });

  it.each<[Keyword, string]>([
    ["MUST", "the server MUST deny"],
    ["MUST", "the server (MUST) deny"],
    ["MUST", "the server MUST deny and MUST NOT retry"],
    ["MUST NOT", "the server MUST NOT retry"],
    ["MUST NOT", "the server MUST\nNOT retry"],
    ["RECOMMENDED", "RECOMMENDED. A list of names"],
    ["NOT RECOMMENDED", "the use is NOT RECOMMENDED"],
    ["語なし", "a list item without a keyword"],
  ])("強さ %s と引用 %j の組を受け付ける", (level, quote) => {
    expect(defining(level, quote)).not.toThrow();
  });

  it.each<[Keyword, string]>([
    ["MUST", "the server MUST NOT retry"],
    ["MUST", "the server MUST\nNOT retry"],
    ["SHOULD", "the server SHOULD NOT retry"],
    ["SHALL", "the server SHALL NOT retry"],
    ["RECOMMENDED", "the use is NOT RECOMMENDED"],
    ["MUST NOT", "the server MUST deny"],
    ["NOT RECOMMENDED", "the use is RECOMMENDED"],
    ["MUST", "the server must deny"],
    ["MUST", "MUSTARD"],
    ["RECOMMENDED", "the OpenID Provider MAY supply values"],
  ])("強さ %s と引用 %j の組を拒否する", (level, quote) => {
    expect(defining(level, quote)).toThrow(`要求 test-doc/level/sample の引用に、強さの語 ${level} がありません`);
  });
});
