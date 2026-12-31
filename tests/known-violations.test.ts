import { describe, expect, it } from "vitest";
import { runMutants } from "../src/cli/check.ts";
import type { CheckOptions } from "../src/cli/check.ts";
import { checkKnownViolations, expectationOf, meets, scopeProperties, universeScope } from "../src/cli/scope-check.ts";
import { defaultTlcSettings } from "../src/cli/tlc.ts";
import type { ScopeReachRun } from "../src/cli/reach.ts";
import type { TlcOutcome } from "../src/cli/tlc.ts";
import type { Module, ScopeDef } from "../src/ir/ir.ts";
import type { Ident } from "../src/ir/name.ts";
import type { Mutation } from "../src/mutate/mutate.ts";
import { Result } from "../src/result.ts";
import { isKnownViolated } from "../src/scope/known.ts";
import { int, invariant } from "../src/dsl/core.ts";
import { testConstraint } from "./fixtures/provenance.ts";
import { attacker, leakingScope, leakReason, moduleWith, sealedScope, sessions, spec } from "./support/actors-model.ts";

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

describe("対照の検査範囲の判定", () => {
  const exhausted: TlcOutcome = { kind: "exhausted", generated: 2, distinct: 2, depth: 2 };
  const partial: TlcOutcome = { kind: "partial", generated: 2, distinct: 2, depth: 2 };
  const names = tiny.invariants.map((i) => i.name);

  it("既知の違反がある不変条件を確かめる検査は、全状態の探索を求める", () => {
    expect(expectationOf(tiny.scopes, scopeProperties(sealedScope, names).holding)).toBe("proved");
  });

  it("既知の違反と関係の無い検査は、途中までの探索を成立とする", () => {
    expect(expectationOf(tiny.scopes, scopeProperties(leakingScope, names).holding)).toBe("holds");
  });

  it("時間切れは、全状態の探索を求める検査では成立にしない", () => {
    expect([meets("proved", exhausted), meets("proved", partial)]).toEqual([true, false]);
    expect([meets("holds", exhausted), meets("holds", partial)]).toEqual([true, true]);
  });
});

describe("TLC を使わない変異の検査", () => {
  const settings = defaultTlcSettings();
  if (!settings.ok) throw new Error(settings.error);
  const options: CheckOptions = {
    verify: false, verifyReach: false, mutants: true, mutantsByVerify: false, steps: 2, samples: 10, runSteps: 3,
    timeoutMs: 60_000, only: undefined, tlc: settings.value, waitMs: 1000,
  };
  const onKnown = { name: "forgetGuard", target: "intruderLearnsNothing", summary: "前提を外す", apply: (m: Module) => m };
  const broken = { name: "dropState", target: "shownIsKnown", summary: "状態を消す", apply: (m: Module) => ({ ...m, vars: [] }) };
  const judge = async (selected: readonly Mutation[]) => {
    const said: string[] = [];
    const undetected = await runMutants(tiny, selected, options, (line) => said.push(line));
    return { undetected, said: said.join("\n") };
  };

  it("既知の違反がある不変条件の変異は、未判定として件数と案内を表示し、失敗に数えない", async () => {
    const r = await judge([onKnown]);
    expect(r.undetected).toBe(0);
    expect(r.said).toContain("変異 forgetGuard (不変条件 intruderLearnsNothing): 未判定");
    expect(r.said).toContain("未判定の変異: 1 件。check --tlc --mutants で、不変条件が成立する検査範囲を使って判定してください");
  });

  it("検出できなかった変異は、未判定とは別に数える", async () => {
    const r = await judge([onKnown, broken]);
    expect(r.undetected).toBe(1);
    expect(r.said).toContain("未判定の変異: 1 件");
  });

  it("未判定が無ければ、件数を表示しない", async () => {
    expect((await judge([broken])).said).not.toContain("未判定");
  });
});

describe("登場人物のアクションを除くと判定できない変異の検査", () => {
  const settings = defaultTlcSettings();
  if (!settings.ok) throw new Error(settings.error);
  const options: CheckOptions = {
    verify: false, verifyReach: false, mutants: true, mutantsByVerify: false, steps: 2, samples: 10, runSteps: 3,
    timeoutMs: 60_000, only: undefined, tlc: settings.value, waitMs: 1000,
  };
  const sessionsCounted = invariant("sessionsCounted", testConstraint("sessionsCounted"), sessions.keys().size().ge(int(0)));
  const unviolated = moduleWith({ scopes: [sealedScope], invariants: [...spec.invariants, sessionsCounted] });
  const unchanged = (name: string, target: string) => ({ name, target, summary: "何も変えない", apply: (m: Module) => m });
  const violatedAtStart = {
    name: "violatedAtStart",
    target: "intruderLearnsNothing",
    summary: "攻撃者が最初の状態で何かを知っていることを求める",
    apply: (m: Module): Module => ({
      ...m,
      invariants: m.invariants.map((i) =>
        i.name === "intruderLearnsNothing" ? { ...i, formula: attacker.own.learned.size().gt(int(0)).expr } : i),
    }),
  };
  const judge = async (selected: readonly Mutation[]) => {
    const said: string[] = [];
    const undetected = await runMutants(unviolated, selected, options, (line) => said.push(line));
    return { undetected, said: said.join("\n") };
  };

  it("登場人物のアクションだけが変える状態変数を読む不変条件の変異は、未判定として理由を表示し、失敗に数えない", async () => {
    const r = await judge([unchanged("keepRules", "intruderLearnsNothing")]);
    expect(r.undetected).toBe(0);
    expect(r.said).toContain("変異 keepRules (不変条件 intruderLearnsNothing): 未判定。不変条件が読む状態変数 intruderLearned は登場人物のアクションだけが変える");
    expect(r.said).toContain("未判定の変異: 1 件");
  });

  it("違反を検出できた変異は、未判定にしない", async () => {
    const r = await judge([violatedAtStart]);
    expect(r.undetected).toBe(0);
    expect(r.said).toContain("変異 violatedAtStart (不変条件 intruderLearnsNothing): 違反を検出");
    expect(r.said).not.toContain("未判定");
  });

  it("登場人物以外のアクションが変える状態変数だけを読む不変条件は、検出できなければ失敗に数える", async () => {
    const r = await judge([unchanged("keepSessions", "sessionsCounted")]);
    expect(r.undetected).toBe(1);
    expect(r.said).not.toContain("未判定");
  });
});
