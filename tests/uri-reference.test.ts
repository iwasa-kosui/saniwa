import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { joinUri, splitUri } from "../src/eval/uri.ts";

type Expected =
  | { readonly ok: Readonly<Record<string, string | boolean | null>> }
  | { readonly error: string };

type Vector = { readonly id: string; readonly clause: string; readonly input: string } & Expected;

const root = path.resolve(import.meta.dirname, "..");
const externDecl = sessionModule.externs.find((x) => x.name === "interpretUri");

const loadVectors = (file: string): readonly Vector[] => {
  const parsed: unknown = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  if (typeof parsed !== "object" || parsed === null || !("vectors" in parsed) || !Array.isArray(parsed.vectors)) {
    throw new Error("テストベクターの形式が不正です");
  }
  return parsed.vectors;
};

const optionOf = (v: Value | undefined): string | null => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant") throw new Error("Option ではありません");
  return v.tag === "Some" && typeof v.payload === "string" ? v.payload : null;
};

const flatten = (v: Value): Expected => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant") throw new Error("結果ではありません");
  if (v.tag === "Err") return { error: typeof v.payload === "object" && "tag" in v.payload ? v.payload.tag : "?" };
  const fields = typeof v.payload === "object" && "fields" in v.payload ? v.payload.fields : undefined;
  if (fields === undefined) throw new Error("レコードではありません");
  return {
    ok: {
      scheme: String(fields.scheme),
      hasAuthority: fields.hasAuthority === true,
      userinfo: optionOf(fields.userinfo),
      host: String(fields.host),
      port: optionOf(fields.port),
      path: String(fields.path),
      query: optionOf(fields.query),
      fragment: optionOf(fields.fragment),
    },
  };
};

const interpret = (input: string): Expected => {
  const impl = referenceExterns["std.uri.parse"];
  if (impl === undefined) throw new Error("参照実装がありません");
  const r = impl([input]);
  if (r.ok) return flatten({ kind: "variant", tag: "Ok", payload: r.value });
  return flatten({ kind: "variant", tag: "Err", payload: r.error.failure ?? r.error.message });
};

describe("外部関数 interpretUri の契約", () => {
  it("契約を、条項とテストベクターの場所としてデータに持つ", () => {
    expect(externDecl?.contract).toBeDefined();
    expect(externDecl?.contract?.clauses.length).toBeGreaterThanOrEqual(10);
    expect(externDecl?.contract?.vectors).toBe("tests/vectors/uri-interpretation.json");
  });

  it("テストベクターが、契約のすべての条項を1件以上検査し、契約に無い条項を指さない", () => {
    const contract = externDecl?.contract;
    if (contract === undefined) throw new Error("契約がありません");
    const vectors = loadVectors(contract.vectors);
    const declared = contract.clauses.map((c) => c.id as string).sort();
    const used = [...new Set(vectors.map((v) => v.clause))].sort();
    expect(used).toEqual(declared);
    for (const clause of declared) expect(vectors.filter((v) => v.clause === clause).length, clause).toBeGreaterThanOrEqual(3);
  });

  it("テストベクターの識別子が重複せず、入力が重複しない", () => {
    const vectors = loadVectors("tests/vectors/uri-interpretation.json");
    expect(vectors.length).toBeGreaterThanOrEqual(150);
    expect(new Set(vectors.map((v) => v.id)).size).toBe(vectors.length);
    expect(new Set(vectors.map((v) => v.input)).size).toBe(vectors.length);
  });

  it("各条項の文は空でない", () => {
    for (const c of externDecl?.contract?.clauses ?? []) expect(c.text.trim().length, c.id).toBeGreaterThan(10);
  });
});

describe("参照実装が、テストベクターの期待結果を満たす", () => {
  const vectors = loadVectors("tests/vectors/uri-interpretation.json");
  for (const v of vectors) {
    it(`${v.clause}: ${v.id}`, () => {
      const expected: Expected = "ok" in v ? { ok: v.ok } : { error: v.error };
      expect(interpret(v.input)).toEqual(expected);
    });
  }

  it("成功した入力は、部品を組み立て直すと元の文字列に一致し、各部品は元の文字列の部分文字列である", () => {
    for (const v of vectors) {
      if (!("ok" in v)) continue;
      const r = splitUri(v.input);
      if (!r.ok) throw new Error(`${v.id}: 分けられません`);
      expect(joinUri(r.value), v.id).toBe(v.input);
      for (const part of [r.value.scheme, r.value.userinfo, r.value.host, r.value.port, r.value.path, r.value.query, r.value.fragment]) {
        if (part !== undefined) expect(v.input.includes(part), `${v.id}: ${part}`).toBe(true);
      }
    }
  });
});

describe("参照実装の性質", () => {
  const pieces = [
    "http", "https", "HTTP", "com.example.app", "1x", "", ":", "://", "//", "/", "?", "#", "@", "[", "]", "%", "%2F", "%zz", ".", "localhost.", "%6C",
    "a", "A", "client.example", "127.0.0.1", "127.1", "::1", "[::1]", "[::]", "[1::2::3]", ":80", ":", ":65536", ":0",
    "user", "user:pw", "x y", "\\", "'", "é", "\n", "cb", "callback", "=", "&", "!", "~", "<", ">", "{", "}", "|", "^", "`", "\"",
  ];
  const corpus: string[] = [];
  let seed = 12345;
  const next = (n: number): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % n;
  };
  for (let i = 0; i < 20000; i++) {
    const len = 1 + next(9);
    const base = next(3) === 0 ? "" : `${["http", "https", "myapp.x"][next(3)] ?? "http"}://`;
    corpus.push(base + Array.from({ length: len }, () => pieces[next(pieces.length)] ?? "").join(""));
  }

  it("成功したら、組み立て直すと元に戻り、部品を分け直しても同じになる", () => {
    let interpreted = 0;
    for (const text of corpus) {
      const r = splitUri(text);
      if (!r.ok) continue;
      interpreted += 1;
      expect(joinUri(r.value), text).toBe(text);
      expect(splitUri(joinUri(r.value)), text).toEqual(r);
    }
    expect(interpreted).toBeGreaterThan(500);
  });

  it("成功したスキームとホストは、大文字を含まない", () => {
    for (const text of corpus) {
      const r = splitUri(text);
      if (!r.ok) continue;
      expect(r.value.scheme).not.toMatch(/[A-Z]/u);
      expect(r.value.host).not.toMatch(/[A-Z]/u);
    }
  });

  it("成功したホストは、パーセントエンコードを含まず、ドットで終わらない", () => {
    for (const text of corpus) {
      const r = splitUri(text);
      if (!r.ok) continue;
      expect(r.value.host, text).not.toContain("%");
      expect(r.value.host.endsWith("."), text).toBe(false);
    }
  });

  it("ホストにパーセントエンコードを含む入力は、すべてのスキームで専用の失敗を返す", () => {
    for (const scheme of ["http", "https", "com.example.app", "myapp"]) {
      for (const host of ["%6Cocalhost", "%6clocalhost", "a%2Eb", "%31%32%37.0.0.1", "client.example%2e"]) {
        expect(splitUri(`${scheme}://${host}/cb`), `${scheme} ${host}`).toEqual({ ok: false, error: "PercentEncodedHost" });
      }
    }
  });

  it("http と https の成功した結果は、権限部とホストを持つ", () => {
    for (const text of corpus) {
      const r = splitUri(text);
      if (!r.ok) continue;
      if (r.value.scheme === "http" || r.value.scheme === "https") {
        expect(r.value.hasAuthority, text).toBe(true);
        expect(r.value.host, text).not.toBe("");
      }
    }
  });

  it("成功したポートは、数字だけで、範囲内である", () => {
    for (const text of corpus) {
      const r = splitUri(text);
      if (!r.ok || r.value.port === undefined) continue;
      expect(r.value.port, text).toMatch(/^[0-9]+$/u);
      expect(Number(r.value.port), text).toBeLessThanOrEqual(65535);
    }
  });

  it("URL 標準の直列化に一致しない正しい URI も、成功する", () => {
    for (const text of ["https://client.example", "https://client.example:443/cb", "http://127.0.0.1:80/callback", "https://client.example/cb?a='b'"]) {
      expect(splitUri(text).ok, text).toBe(true);
    }
  });
});
