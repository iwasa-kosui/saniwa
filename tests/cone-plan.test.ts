import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { check } from "../src/check/check.ts";
import { groupByCone } from "../src/cone/cone.ts";
import { planScope } from "../src/cone/plan.ts";
import { Ident } from "../src/ir/name.ts";
import { applyScope } from "../src/scope/apply.ts";
import { compareOutcomes, decisionOf, describeComparison } from "../src/cli/compare.ts";
import type { TlcOutcome } from "../src/cli/tlc.ts";

const must = <T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown }): T => {
  if (!r.ok) throw new Error(`失敗しました: ${JSON.stringify(r.error)}`);
  return r.value;
};

const cone = (name: string, ...vars: readonly string[]) => ({ name, vars: new Set(vars.map((v) => must(Ident.parse(v)))) });

describe("影響錐が近い対象のまとめ方", () => {
  it("錐が同じ対象をまとめる", () => {
    expect(groupByCone([cone("p", "a", "b"), cone("q", "a", "b")], 0)).toEqual([["p", "q"]]);
  });

  it("状態変数 1 個だけ異なる対象をまとめ、2 個以上異なる対象を分ける", () => {
    expect(groupByCone([cone("p", "a", "b", "c"), cone("q", "a", "b"), cone("r", "a", "x", "y")], 1)).toEqual([["p", "q"], ["r"]]);
  });

  it("入力の順序を保って返し、すべての対象を 1 回ずつ含める", () => {
    const groups = groupByCone([cone("s", "a"), cone("p", "a", "b", "c"), cone("q", "x", "y", "z")], 1);
    expect(groups.flat().sort()).toEqual(["p", "q", "s"]);
  });
});

describe("検査範囲ごとの対象の分割", () => {
  const checked = must(check(sessionModule));

  it("すべての不変条件と到達確認が、ちょうど 1 つのグループに入る", () => {
    for (const scope of sessionModule.scopes) {
      const groups = must(planScope(applyScope(checked, scope), scope));
      expect(groups.flatMap((g) => g.invariants).sort(), scope.name).toEqual([...scope.invariants].sort());
      expect(groups.flatMap((g) => g.reaches).sort(), scope.name).toEqual([...scope.reaches].sort());
    }
  });

  it("グループの縮約は、グループの対象だけを残す", () => {
    for (const scope of sessionModule.scopes) {
      for (const g of must(planScope(applyScope(checked, scope), scope))) {
        expect(g.reduction.module.invariants.map((i) => i.name).sort(), scope.name).toEqual([...g.invariants].sort());
        expect(g.reduction.module.reaches.map((r) => r.name).sort(), scope.name).toEqual([...g.reaches].sort());
      }
    }
  });

  it("検査範囲 1 つあたりのグループは 3 個以下", () => {
    for (const scope of sessionModule.scopes) {
      expect(must(planScope(applyScope(checked, scope), scope)).length, scope.name).toBeLessThanOrEqual(3);
    }
  });
});

describe("縮約の前後の判定の比較", () => {
  const exhausted: TlcOutcome = { kind: "exhausted", generated: 10, distinct: 5, depth: 3 };
  const partial: TlcOutcome = { kind: "partial", generated: 10, distinct: 5, depth: 3 };
  const unobserved: TlcOutcome = { kind: "unobserved", generated: 10, distinct: 5, depth: 3 };

  it("判定の種類を分類する", () => {
    expect(decisionOf(exhausted)).toBe("holds");
    expect(decisionOf({ kind: "violated", invariant: undefined })).toBe("violated");
    expect(decisionOf({ kind: "observed" })).toBe("observed");
    expect(decisionOf(unobserved)).toBe("unobserved");
    expect(decisionOf(partial)).toBe("undetermined");
    expect(decisionOf({ kind: "error", message: "x" })).toBe("undetermined");
  });

  it("同じ判定を一致とし、状態数の違いは問わない", () => {
    expect(compareOutcomes(exhausted, { kind: "exhausted", generated: 99, distinct: 50, depth: 3 })).toEqual({ kind: "match", decision: "holds" });
    expect(compareOutcomes({ kind: "observed" }, { kind: "observed" })).toEqual({ kind: "match", decision: "observed" });
  });

  it("異なる判定を不一致とする", () => {
    const c = compareOutcomes(exhausted, { kind: "violated", invariant: "q_inv" });
    expect(c).toEqual({ kind: "mismatch", reduced: "holds", full: "violated" });
    expect(describeComparison(c)).toContain("不一致");
    expect(compareOutcomes({ kind: "observed" }, unobserved).kind).toBe("mismatch");
  });

  it("どちらかが時間切れなら、一致とも不一致ともせず、比較できないとする", () => {
    expect(compareOutcomes(exhausted, partial).kind).toBe("undetermined");
    expect(compareOutcomes(partial, exhausted).kind).toBe("undetermined");
    expect(describeComparison(compareOutcomes(partial, partial))).toContain("比較できず");
  });
});
