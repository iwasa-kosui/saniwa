import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { evaluateExpr, referenceExterns } from "../src/eval/eval.ts";
import type { BinaryOp, Expr } from "../src/ir/ir.ts";
import { Ident } from "../src/ir/name.ts";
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
