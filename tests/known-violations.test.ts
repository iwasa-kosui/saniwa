import { describe, expect, it } from "vitest";
import { checkKnownViolations, scopeProperties, universeScope } from "../src/cli/scope-check.ts";
import type { ScopeReachRun } from "../src/cli/reach.ts";
import type { TlcOutcome } from "../src/cli/tlc.ts";
import type { ScopeDef } from "../src/ir/ir.ts";
import type { Ident } from "../src/ir/name.ts";
import { Result } from "../src/result.ts";
import { isKnownViolated } from "../src/scope/known.ts";
import { leakingScope, leakReason, moduleWith, sealedScope } from "./support/actors-model.ts";

const tiny = moduleWith();

const judged = async (answer: Result<ScopeReachRun, string>) => {
  const calls: (readonly [string, string])[] = [];
  const said: string[] = [];
  const run = async (scope: ScopeDef, invariant: Ident): Promise<Result<ScopeReachRun, string>> => {
    calls.push([scope.name, invariant]);
    return answer;
  };
  const failures = await checkKnownViolations(tiny, run, (line) => said.push(line));
  return { failures, calls, said: said.join("\n") };
};
const found = (outcome: TlcOutcome, problems: readonly string[] = []) => judged(Result.ok({ outcome, milliseconds: 1000, problems }));

describe("check コマンドの既知の違反", () => {
  it("宣言した検査範囲の TLC で違反が見つかれば成功し、理由を表示する", async () => {
    const r = await found({ kind: "violated", invariant: "intruderLearnsNothing" });
    expect(r.failures).toBe(0);
    expect(r.calls).toEqual([["leaking", "intruderLearnsNothing"]]);
    expect(r.said).toContain("既知の違反 intruderLearnsNothing (TLC、検査範囲 leaking): 違反を検出");
    expect(r.said).toContain(leakReason);
  });

  it("違反が無いことを確認したら、宣言が残っているとして失敗にする", async () => {
    const r = await found({ kind: "exhausted", generated: 2, distinct: 2, depth: 2 });
    expect(r.failures).toBe(1);
    expect(r.said).toContain("失敗: 不変条件 intruderLearnsNothing は検査範囲 leaking で既知の違反としていますが、違反はありません");
  });

  it("時間切れは、判定できないとして失敗にする", async () => {
    const r = await found({ kind: "partial", generated: 2, distinct: 2, depth: 2 });
    expect(r.failures).toBe(1);
    expect(r.said).toContain("判定できていません");
  });

  it("実行できなければ失敗にする", async () => {
    const r = await judged(Result.err("他の検査が終わらない"));
    expect(r.failures).toBe(1);
    expect(r.said).toContain("他の検査が終わらない");
  });

  it("後片付けの問題は失敗にする", async () => {
    const r = await found({ kind: "violated", invariant: undefined }, ["プロセスが残っています"]);
    expect(r.failures).toBe(1);
    expect(r.said).toContain("プロセスが残っています");
  });
});

describe("検査範囲の不変条件の分け方", () => {
  const names = tiny.invariants.map((i) => i.name);

  it("既知の違反を宣言した検査範囲では、違反を期待する", () => {
    expect(scopeProperties(leakingScope, names)).toEqual({ holding: ["shownIsKnown"], violated: [{ invariant: "intruderLearnsNothing", reason: leakReason }] });
  });

  it("他の検査範囲では、成立を期待する", () => {
    expect(scopeProperties(sealedScope, names)).toEqual({ holding: ["shownIsKnown", "intruderLearnsNothing"], violated: [] });
  });

  it("値を絞らない検査範囲は、すべての既知の違反を引き継ぐ", () => {
    expect(universeScope(tiny).knownViolations).toEqual([{ invariant: "intruderLearnsNothing", reason: leakReason }]);
  });
});

describe("変異の対象と既知の違反", () => {
  it("どれかの検査範囲で既知の違反がある不変条件を判別する", () => {
    expect(isKnownViolated([sealedScope, leakingScope], "intruderLearnsNothing")).toBe(true);
  });

  it("対照の検査範囲だけなら、既知の違反として扱わない", () => {
    expect(isKnownViolated([sealedScope], "intruderLearnsNothing")).toBe(false);
  });

  it("既知の違反の無い不変条件は対象にしない", () => {
    expect(isKnownViolated([sealedScope, leakingScope], "shownIsKnown")).toBe(false);
  });
});
