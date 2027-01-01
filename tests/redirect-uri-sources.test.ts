import { describe, expect, it } from "vitest";
import { mutants } from "../models/session/mutants.ts";
import { sessionModule } from "../models/session/index.ts";
import { buildTrace } from "../src/trace/trace.ts";

const trace = buildTrace(sessionModule, mutants);
const document = (id: string) => sessionModule.documents.find((d) => d.id === id);
const requirement = (id: string) => sessionModule.requirements.find((r) => r.id === id);
const decision = (id: string) => sessionModule.decisions.find((d) => d.id === id);
const constraint = (id: string) => trace.constraints.find((c) => c.id === id);

describe("強さの語の解釈の宣言", () => {
  it("RFC 8252 は、節 2 の宣言を、照合済みの引用で持つ", () => {
    expect(document("rfc8252")?.keywordNotice).toEqual({
      kind: "declared",
      section: "2",
      url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-2",
      quote: "BCP 14 [RFC2119] [RFC8174] when, and only when, they appear in all capitals, as shown here.",
      quoteVerified: true,
    });
  });

  it("OpenID Connect Dynamic Client Registration 1.0 は、節 1.1 の宣言を、照合済みの引用で持つ", () => {
    expect(document("oidc-dcr")?.keywordNotice).toEqual({
      kind: "declared",
      section: "1.1",
      url: "https://openid.net/specs/openid-connect-registration-1_0.html#rnc",
      quote: "in this document are to be interpreted as described in RFC 2119",
      quoteVerified: true,
    });
  });

  it("RFC 9110 は、節 2.2 の宣言を持つ", () => {
    expect(document("rfc9110")?.keywordNotice).toEqual({
      kind: "declared",
      section: "2.2",
      url: "https://www.rfc-editor.org/rfc/rfc9110.html#section-2.2",
      quote: "when, and only when, they appear in all capitals, as shown here.",
      quoteVerified: true,
    });
  });

  it("RFC 3986 は、宣言なしと、未確認を区別して記録する", () => {
    const notice = document("rfc3986")?.keywordNotice;
    expect(notice?.kind).toBe("none");
    expect(JSON.stringify(notice)).not.toContain("未確認");
  });

  it("どの文書の宣言も、未確認とは記録しない", () => {
    for (const d of sessionModule.documents) {
      expect(JSON.stringify(d.keywordNotice), d.id).not.toContain("未確認");
      if (d.keywordNotice.kind === "declared") expect(d.keywordNotice.quoteVerified, d.id).toBe(true);
    }
    expect(trace.documents.map((d) => d.id)).toContain("rfc3986");
  });

  it("宣言の無い文書の要求は、強さの語を持たない", () => {
    for (const r of sessionModule.requirements.filter((x) => x.source.document === "rfc3986")) expect(r.statement.level, r.id).toBe("語なし");
  });
});

describe("redirect_uri の要求", () => {
  it("RFC 6749 の 3.1.2 の絶対 URI の要求を、引用つきで持つ", () => {
    expect(requirement("rfc6749/redirect-endpoint/absolute-uri")).toMatchObject({
      source: { section: "3.1.2" },
      statement: {
        level: "MUST",
        quote: "The redirection endpoint URI MUST be an absolute URI as defined by [RFC3986] Section 4.3.",
        verified: true,
      },
      applicability: { subject: "明示なし" },
    });
  });

  it("RFC 3986 と RFC 9110 の要求を、データの強さと主体で持つ", () => {
    expect(requirement("rfc3986/scheme/lowercase-canonical")).toMatchObject({ source: { section: "3.1" }, statement: { level: "語なし", verified: true } });
    expect(requirement("rfc3986/host/case-insensitive")).toMatchObject({ source: { section: "3.2.2" }, statement: { level: "語なし" } });
    expect(requirement("rfc3986/host/lowercase-producers")).toMatchObject({ source: { section: "3.2.2" }, statement: { level: "語なし" } });
    expect(requirement("rfc3986/comparison/simple-string-identical")).toMatchObject({ source: { section: "6.2.1" }, statement: { level: "語なし" } });
    expect(requirement("rfc3986/comparison/simple-string-codepoint")).toMatchObject({ source: { section: "6.2.1" }, statement: { level: "語なし" } });
    expect(requirement("rfc3986/userinfo/user-password-deprecated")).toMatchObject({ source: { section: "3.2.1" }, statement: { level: "語なし" } });
    expect(requirement("rfc9110/userinfo/sender-must-not-generate")).toMatchObject({ source: { section: "4.2.4" }, statement: { level: "MUST NOT" }, applicability: { subject: "その他" } });
    expect(requirement("rfc9110/userinfo/recipient-treat-as-error")).toMatchObject({ source: { section: "4.2.4" }, statement: { level: "SHOULD" }, applicability: { subject: "その他" } });
  });

  it("絶対 URI に限る規則の根拠は、設計判断ではなく RFC 6749 の要求である", () => {
    expect(decision("saniwa/redirect-uri/absolute-only")).toBeUndefined();
    for (const id of ["session/redirect-uri/absolute", "session/redirect-uri/interpretation", "session/registration/uri-interpretable"]) {
      const basis = constraint(id)?.basis ?? [];
      expect(basis.some((b) => b.kind === "requirement" && b.id === "rfc6749/redirect-endpoint/absolute-uri"), id).toBe(true);
      expect(basis.some((b) => b.kind === "decision" && b.id === "saniwa/redirect-uri/absolute-only"), id).toBe(false);
    }
  });
});

describe("設計判断が、関係する要求を参照する", () => {
  it("userinfo を拒否する判断は、RFC 3986 と RFC 9110 の userinfo の要求を参照する", () => {
    expect(decision("saniwa/redirect-uri/no-userinfo")?.relates).toEqual(
      expect.arrayContaining([
        "rfc3986/userinfo/user-password-deprecated",
        "rfc9110/userinfo/sender-must-not-generate",
        "rfc9110/userinfo/recipient-treat-as-error",
      ]),
    );
    expect(decision("saniwa/redirect-uri/no-userinfo")?.reason).toContain("OP に課す要求ではない");
  });

  it("大文字を含むスキームとホストを拒否する判断は、理由と、スキームとホストの大文字小文字の要求を持つ", () => {
    const d = decision("saniwa/redirect-uri/lowercase-scheme-and-host");
    expect(d?.relates).toEqual(
      expect.arrayContaining(["rfc3986/scheme/lowercase-canonical", "rfc3986/host/case-insensitive", "rfc3986/host/lowercase-producers"]),
    );
    expect(d?.reason).toContain("文字列");
    expect(d?.reason).toContain("正規化");
  });

  it("元の文字列のまま部品に分ける判断は、文字列の比較の要求を参照する", () => {
    const d = decision("saniwa/redirect-uri/verbatim-text");
    expect(d?.relates).toEqual(
      expect.arrayContaining(["rfc3986/comparison/simple-string-identical", "rfc3986/comparison/simple-string-codepoint"]),
    );
    expect(decision("saniwa/redirect-uri/canonical-text")).toBeUndefined();
  });

  it("ホストのパーセントエンコードと末尾のドットを拒否する判断と、localhost の下位の名前を警告する判断を持つ", () => {
    const percent = decision("saniwa/redirect-uri/no-percent-encoded-host");
    expect(percent?.reason).toContain("xn--");
    expect(percent?.reason).toContain("復号");
    expect(percent?.relates).toEqual(expect.arrayContaining(["rfc3986/comparison/simple-string-identical"]));
    const dot = decision("saniwa/redirect-uri/no-trailing-dot-host");
    expect(dot?.reason).toContain("localhost.");
    expect(dot?.reason).toContain("127.0.0.1.");
    const sub = decision("saniwa/redirect-uri/localhost-names-warned");
    expect(sub?.reason).toContain("*.localhost");
    expect(sub?.relates).toEqual(expect.arrayContaining(["rfc8252/loopback/localhost-discouraged"]));
  });

  it("ポートの例外を http のループバックに限る判断と、ループバックの別表記を扱わない判断を持つ", () => {
    const http = decision("saniwa/redirect-uri/loopback-exception-http-only");
    expect(http?.relates).toEqual(expect.arrayContaining(["rfc8252/loopback/any-port"]));
    expect(http?.reason).toContain("独自スキーム");
    expect(http?.reason).toContain("https");
    const literal = decision("saniwa/redirect-uri/loopback-literal-hosts");
    expect(literal?.reason).toContain("127.1");
    expect(literal?.reason).toContain("ブラウザ");
    expect(decision("saniwa/redirect-uri/http-requires-host")).toBeDefined();
  });
});
