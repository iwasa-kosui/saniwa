import { describe, expect, it } from "vitest";
import { AccountId, BrowserId, Prompt, PromptParam, RedirectUri } from "../models/session/types.ts";
import { defineDocument, int, namedAnchors, setLit } from "../src/dsl/core.ts";
import type { actorAction, expose, respond, withoutResponse } from "../src/dsl/core.ts";

type Rejects<Body, Accepted> = [Body] extends [Accepted] ? false : true;
type ActorBody = ReturnType<Parameters<typeof actorAction>[3]>;
type ExposedBody = ReturnType<Parameters<typeof expose>[4]>;

describe("DSL の型", () => {
  it("異なる種類の ID の比較を型検査で拒否する", () => {
    const wrong = () => AccountId.lit("a1").eq(
      // @ts-expect-error
      BrowserId.lit("b1"),
    );
    expect(typeof wrong).toBe("function");
  });

  it("整数と真偽の演算の取り違えを型検査で拒否する", () => {
    // @ts-expect-error
    const wrong = () => int(1).and(int(2));
    expect(typeof wrong).toBe("function");
  });

  it("集合の要素の型の取り違えを型検査で拒否する", () => {
    const wrong = () => setLit(Prompt, Prompt.of("Login")).contains(
      // @ts-expect-error
      AccountId.lit("a1"),
    );
    expect(typeof wrong).toBe("function");
  });

  it("列挙に無い値を型検査で拒否する", () => {
    const wrong = () => Prompt.of(
      // @ts-expect-error
      "Logout",
    );
    expect(typeof wrong).toBe("function");
  });

  it("登場人物のアクションと露出は、応答の宣言を型検査で拒否する", () => {
    const rejected: readonly [
      Rejects<ReturnType<typeof respond>, ActorBody>,
      Rejects<ReturnType<typeof withoutResponse>, ActorBody>,
      Rejects<ReturnType<typeof respond>, ExposedBody>,
      Rejects<ReturnType<typeof withoutResponse>, ExposedBody>,
    ] = [true, true, true, true];
    expect(rejected).toEqual([true, true, true, true]);
  });

  it("文字列型と URI 型は区別される", () => {
    const wrong = () => PromptParam.lit("login").eq(
      // @ts-expect-error
      RedirectUri.lit("https://client.example/callback"),
    );
    expect(typeof wrong).toBe("function");
  });

  it("URL の対応表に無い節を型検査で拒否する", () => {
    const spec = {
      id: "locator-doc",
      title: "節の URL の試験用の文書",
      version: "試験",
      url: "https://example.test/doc",
      sections: namedAnchors({ "1.1": "rnc" }),
    } as const;
    const doc = defineDocument({ ...spec, keywordNotice: { section: "1.1", quote: "試験用の宣言", verified: true } });
    const wrongSource = () => doc.section(
      // @ts-expect-error
      "9.9",
    );
    const wrongNotice = () => defineDocument({
      ...spec,
      keywordNotice: {
        // @ts-expect-error
        section: "9.9",
        quote: "試験用の宣言",
        verified: true,
      },
    });
    expect(wrongSource).toThrow("節 9.9 が URL の対応表にありません");
    expect(wrongNotice).toThrow("節 9.9 が URL の対応表にありません");
  });
});
