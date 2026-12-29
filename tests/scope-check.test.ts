import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { check } from "../src/check/check.ts";
import { Result } from "../src/result.ts";
import { checkGroups } from "../src/cli/scope-check.ts";
import type { CheckGroup, ConeMode } from "../src/cli/scope-check.ts";
import type { ReduceError } from "../src/cone/reduce.ts";
import { applyScope } from "../src/scope/apply.ts";

const must = <T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown }): T => {
  if (!r.ok) throw new Error(`失敗しました: ${JSON.stringify(r.error)}`);
  return r.value;
};

const failing = (calls: { count: number }) => (): Result<readonly CheckGroup[], ReduceError> => {
  calls.count += 1;
  return Result.err({ kind: "notConverged" });
};

describe("検査範囲ごとの検査のまとめ方", () => {
  const checked = must(check(sessionModule));
  const scope = sessionModule.scopes.find((s) => s.name === "invalidRequest");
  if (scope === undefined) throw new Error("検査範囲 invalidRequest がありません");
  const scoped = applyScope(checked, scope);

  it("縮約なしでは、縮約の処理を呼ばず、縮約が失敗する状況でも検査の計画を返す", () => {
    const calls = { count: 0 };
    const groups = must(checkGroups("full", scoped, scope, failing(calls)));
    expect(calls.count).toBe(0);
    expect(groups).toHaveLength(1);
  });

  it("縮約なしでは、検査範囲の不変条件と到達確認のすべてを 1 つのグループにまとめる", () => {
    const [group] = must(checkGroups("full", scoped, scope, failing({ count: 0 })));
    expect(group?.invariants).toEqual(scope.invariants);
    expect(group?.reaches).toEqual(scope.reaches);
    expect(group?.reduction).toBeUndefined();
  });

  it("縮約ありと比較では、縮約の処理を呼び、失敗をそのまま返す", () => {
    const modes: readonly ConeMode[] = ["reduced", "compare"];
    for (const mode of modes) {
      const calls = { count: 0 };
      expect(checkGroups(mode, scoped, scope, failing(calls)), mode).toEqual({ ok: false, error: { kind: "notConverged" } });
      expect(calls.count, mode).toBe(1);
    }
  });

  it("縮約ありでは、既定の縮約でグループを作り、縮約の結果を持つ", () => {
    const groups = must(checkGroups("reduced", scoped, scope));
    expect(groups.length).toBeGreaterThan(0);
    for (const g of groups) expect(g.reduction).toBeDefined();
  });
});
