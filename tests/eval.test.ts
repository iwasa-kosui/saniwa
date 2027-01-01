import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { evaluateExpr, referenceExterns } from "../src/eval/eval.ts";
import type { BinaryOp, Expr } from "../src/ir/ir.ts";
import { Ident, TypeName } from "../src/ir/name.ts";
import type { Value } from "../src/eval/eval.ts";

const unwrapIdent = (s: string) => {
  const r = Ident.parse(s);
  if (!r.ok) throw new Error(s);
  return r.value;
};

const boolean = (value: boolean): Expr => ({ kind: "bool", value });
const missingKey: Expr = {
  kind: "mapGet",
  map: { kind: "ref", name: unwrapIdent("table") },
  key: { kind: "int", value: 3 },
};
const guarded = (op: BinaryOp, left: boolean): Expr => ({ kind: "binary", op, left: boolean(left), right: missingKey });

const evaluate = (e: Expr) =>
  evaluateExpr(
    sessionModule,
    referenceExterns,
    e,
    new Map<string, Value>([["table", { kind: "map", entries: [[1, 2]] }]]),
  );

describe("論理演算の評価の順序", () => {
  it("and は左辺が偽なら右辺を評価しない", () => {
    expect(evaluate(guarded("and", false))).toEqual({ ok: true, value: false });
  });

  it("or は左辺が真なら右辺を評価しない", () => {
    expect(evaluate(guarded("or", true))).toEqual({ ok: true, value: true });
  });

  it("implies は左辺が偽なら右辺を評価しない", () => {
    expect(evaluate(guarded("implies", false))).toEqual({ ok: true, value: true });
  });

  it("左辺で決まらないときは右辺を評価し、失敗をそのまま返す", () => {
    expect(evaluate(guarded("and", true)).ok).toBe(false);
    expect(evaluate(guarded("or", false)).ok).toBe(false);
    expect(evaluate(guarded("implies", true)).ok).toBe(false);
  });

  it("左辺が失敗すれば、その失敗を返す", () => {
    const failing: Expr = { kind: "binary", op: "and", left: missingKey, right: boolean(true) };
    expect(evaluate(failing).ok).toBe(false);
  });

  it("右辺が評価されたときの値は、論理演算の真理値表のとおりになる", () => {
    const table: readonly (readonly [BinaryOp, boolean, boolean, boolean])[] = [
      ["and", true, true, true],
      ["and", true, false, false],
      ["and", false, true, false],
      ["or", true, false, true],
      ["or", false, true, true],
      ["or", false, false, false],
      ["implies", true, true, true],
      ["implies", true, false, false],
      ["implies", false, false, true],
    ];
    for (const [op, l, r, expected] of table) {
      const e: Expr = { kind: "binary", op, left: boolean(l), right: boolean(r) };
      expect(evaluate(e), `${l} ${op} ${r}`).toEqual({ ok: true, value: expected });
    }
  });
});

describe("列の値", () => {
  it("要素を順に評価し、重複を残す", () => {
    const int = (value: number): Expr => ({ kind: "int", value });
    expect(evaluate({ kind: "listLit", elem: { kind: "int" }, items: [int(2), int(1), int(2)] })).toEqual({ ok: true, value: { kind: "list", items: [2, 1, 2] } });
  });
});

describe("列の絞り込みと連結", () => {
  const into = TypeName.parse("Joined");
  if (!into.ok) throw new Error("Joined");
  const ref = (name: string): Expr => ({ kind: "ref", name: unwrapIdent(name) });
  const filtered: Expr = { kind: "listFilter", list: ref("words"), param: unwrapIdent("word"), body: { kind: "contains", set: ref("allowed"), item: ref("word") } };
  const joined = (list: Expr): Expr => ({ kind: "join", list, separator: " ", into: into.value });
  const run = (e: Expr, words: readonly string[], allowed: readonly string[] = []) =>
    evaluateExpr(sessionModule, referenceExterns, e, new Map<string, Value>([["words", { kind: "list", items: words }], ["allowed", { kind: "set", items: allowed }]]));
  const list = (...items: readonly string[]) => ({ ok: true, value: { kind: "list", items } });
  const text = (value: string) => ({ ok: true, value });

  it("絞り込みは、空の列を空の列にする", () => {
    expect(run(filtered, [], ["a"])).toEqual(list());
  });

  it("絞り込みは、要素が1つの列の要素を、残すか除く", () => {
    expect(run(filtered, ["a"], ["a"])).toEqual(list("a"));
    expect(run(filtered, ["a"], ["b"])).toEqual(list());
  });

  it("絞り込みは、順序を保って、すべての要素を残す", () => {
    expect(run(filtered, ["c", "a", "b"], ["a", "b", "c"])).toEqual(list("c", "a", "b"));
  });

  it("絞り込みは、すべての要素を除く", () => {
    expect(run(filtered, ["a", "b", "c"], [])).toEqual(list());
  });

  it("絞り込みは、複数の要素から一部を残し、重複した要素を保つ", () => {
    expect(run(filtered, ["a", "b", "c", "a"], ["a", "c"])).toEqual(list("a", "c", "a"));
  });

  it("連結は、空の列を空の文字列にする", () => {
    expect(run(joined(ref("words")), [])).toEqual(text(""));
  });

  it("連結は、要素が1つなら区切りを加えない", () => {
    expect(run(joined(ref("words")), ["a"])).toEqual(text("a"));
  });

  it("連結は、順序と重複を保って区切りを挟む", () => {
    expect(run(joined(ref("words")), ["c", "a", "c"])).toEqual(text("c a c"));
  });

  it("固定の列から集合に含まれる要素だけを残して連結する", () => {
    const fixed: Expr = { kind: "listLit", elem: { kind: "named", name: into.value }, items: ["openid", "profile", "email"].map((value): Expr => ({ kind: "strLit", type: into.value, value })) };
    const granted = joined({ kind: "listFilter", list: fixed, param: unwrapIdent("word"), body: { kind: "contains", set: ref("allowed"), item: ref("word") } });
    expect(run(granted, [], ["email", "openid"])).toEqual(text("openid email"));
    expect(run(granted, [], [])).toEqual(text(""));
  });

  it("区切りを含む要素はそのまま連結し、split で元の列に戻らない", () => {
    const joinedText = joined(ref("words"));
    expect(run(joinedText, ["a b", "c"])).toEqual(text("a b c"));
    expect(run({ kind: "split", value: joinedText, separator: " ", into: into.value }, ["a b", "c"])).toEqual(list("a", "b", "c"));
  });
});
