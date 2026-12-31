import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { sessionModule } from "../../models/session/index.ts";
import { mutants } from "../../models/session/mutants.ts";
import { check } from "../check/check.ts";
import type { ConeTarget } from "../cone/cone.ts";
import { planScope } from "../cone/plan.ts";
import { reduceModule } from "../cone/reduce.ts";
import type { Reduced, ReduceError } from "../cone/reduce.ts";
import { defineScope } from "../dsl/core.ts";
import { emitQuint } from "../emit/quint/emit.ts";
import type { KnownViolation, Module, ScopeDef } from "../ir/ir.ts";
import { Ident } from "../ir/name.ts";
import { describePipelineError } from "../pipeline.ts";
import { applyScope } from "../scope/apply.ts";
import { auditScopes } from "../scope/audit.ts";
import { knownViolatedIn } from "../scope/known.ts";
import { compareOutcomes, describeComparison } from "./compare.ts";
import { checkOutDir } from "./paths.ts";
import { Result } from "../result.ts";
import { runQuint } from "./quint.ts";
import { judgeKnownViolation } from "./reach.ts";
import type { ScopeReachRun } from "./reach.ts";
import { findTlcTmpLeftovers, runQuintTlc, stopLeftovers, waitUntilIdle, writeQuintTlcConfig } from "./tlc.ts";
import type { TlcOutcome, TlcProperty, TlcSettings } from "./tlc.ts";

export type ScopeCheckOptions = {
  readonly scope: string | undefined;
  readonly settings: TlcSettings;
  readonly mutants: boolean;
  readonly waitMs: number;
  readonly cone: ConeMode;
};

export const universeScope = (m: Module): ScopeDef => {
  const known = new Map(m.scopes.flatMap((s) => s.knownViolations ?? []).map((k) => [k.invariant, k]));
  return defineScope({
    name: "whole",
    summary: "値を絞らないモデル全体",
    values: [],
    actions: m.actions,
    invariants: m.invariants,
    reaches: m.reaches,
    mutants: [],
    excluded: [],
    ...(known.size === 0 ? {} : { knownViolations: [...known.values()].map((k) => ({ invariant: { name: k.invariant }, reason: k.reason })) }),
  });
};

const seconds = (ms: number): string => `${(ms / 1000).toFixed(1)} 秒`;
const count = (n: number): string => n.toLocaleString("en-US");
const mebibytes = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1)} MiB`;

export const describeOutcome = (o: TlcOutcome): string => {
  switch (o.kind) {
    case "exhausted":
      return `全状態を探索済み (状態数 ${count(o.distinct)}、生成 ${count(o.generated)}、深さ ${o.depth})`;
    case "partial":
      return `探索途中で時間切れ。調べ終えた深さ ${o.depth} (状態数 ${count(o.distinct)}、生成 ${count(o.generated)})`;
    case "violated":
      return `違反を検出${o.invariant === undefined ? "" : ` (${o.invariant})`}`;
    case "observed":
      return "到達";
    case "unobserved":
      return `到達せず。全状態を探索済み (状態数 ${count(o.distinct)})`;
    case "error":
      return `エラー: ${o.message}`;
  }
};

type Build = { readonly file: string } | { readonly error: string };

export type ConeMode = "reduced" | "full" | "compare";

const build = async (
  m: Module,
  scope: ScopeDef,
  dir: string,
  target: ConeTarget,
  reduce: boolean,
): Promise<Build> => {
  const checked = check(m, { coverage: false });
  if (!checked.ok) return { error: describePipelineError({ stage: "check", errors: checked.error }) };
  const scoped = applyScope(checked.value, scope);
  const filtered: Module = {
    ...scoped,
    invariants: scoped.invariants.filter((i) => target.invariants.includes(i.name)),
    reaches: scoped.reaches.filter((r) => target.reaches.includes(r.name)),
  };
  const reduction = reduce ? reduceModule(scoped, target) : Result.ok({ module: filtered, vars: filtered.vars.map((v) => v.name) });
  if (!reduction.ok) return { error: describePipelineError({ stage: "cone", error: reduction.error }) };
  const emitted = emitQuint(reduction.value.module, [`検査範囲 ${scope.name}: ${scope.summary}`], knownViolatedIn([scope]));
  if (!emitted.ok) return { error: describePipelineError({ stage: "emit", errors: emitted.error }) };
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "session.qnt");
  fs.writeFileSync(file, emitted.value.source);
  const typecheck = await runQuint(["typecheck", file], { timeoutMs: 120_000 });
  return typecheck.status === 0 ? { file } : { error: `quint typecheck: ${typecheck.output}` };
};

export const measureScope = async (
  m: Module,
  scope: ScopeDef,
  id: string,
  target: ConeTarget,
  reduce: boolean,
  property: TlcProperty,
  settings: TlcSettings,
  configFile: string,
): Promise<Result<ScopeReachRun, string>> => {
  const built = await build(m, scope, path.join(checkOutDir, "tlc", scope.name, reduce ? id : `full-${id}`), target, reduce);
  if ("error" in built) return Result.err(built.error);
  const run = await runQuintTlc(built.file, property, settings, configFile);
  const leftovers = await stopLeftovers(run.group === undefined ? [] : [run.group]);
  const problems = [run.cleanup, leftovers].flatMap((r) => (r.ok ? [] : [r.error]));
  return Result.ok({ outcome: run.outcome, milliseconds: run.milliseconds, problems });
};

const measureWhenIdle = async (
  m: Module,
  scope: ScopeDef,
  id: string,
  target: ConeTarget,
  property: TlcProperty,
  settings: TlcSettings,
  waitMs: number,
  say: (line: string) => void,
): Promise<Result<ScopeReachRun, string>> => {
  const idle = await waitUntilIdle(waitMs, say);
  if (!idle.ok) return Result.err(idle.error);
  const configFile = writeQuintTlcConfig(settings);
  return measureScope(m, scope, id, target, true, property, settings, configFile);
};

export const runScopeReach = async (
  scopeName: string,
  reach: string,
  settings: TlcSettings,
  waitMs: number,
  say: (line: string) => void,
): Promise<Result<ScopeReachRun, string>> => {
  const scope = sessionModule.scopes.find((s) => s.name === scopeName);
  if (scope === undefined) return Result.err(`検査範囲 ${scopeName} がありません`);
  const reachName = Ident.parse(reach);
  if (!reachName.ok) return Result.err(reachName.error.text);
  const target: ConeTarget = { invariants: [], reaches: [reachName.value] };
  return measureWhenIdle(sessionModule, scope, `reach-${reach}`, target, { kind: "observation", name: reach }, settings, waitMs, say);
};

export const runScopeInvariant = (
  m: Module,
  scope: ScopeDef,
  invariant: Ident,
  settings: TlcSettings,
  waitMs: number,
  say: (line: string) => void,
): Promise<Result<ScopeReachRun, string>> =>
  measureWhenIdle(m, scope, `known-${invariant}`, { invariants: [invariant], reaches: [] }, { kind: "invariant", name: invariant }, settings, waitMs, say);

export const checkKnownViolations = async (
  m: Module,
  run: (scope: ScopeDef, invariant: Ident) => Promise<Result<ScopeReachRun, string>>,
  say: (line: string) => void,
): Promise<number> => {
  let failures = 0;
  const fail = (line: string): void => {
    failures += 1;
    say(`失敗: ${line}`);
  };
  for (const scope of m.scopes) {
    for (const known of scope.knownViolations ?? []) {
      const head = `既知の違反 ${known.invariant} (TLC、検査範囲 ${scope.name})`;
      const r = await run(scope, known.invariant);
      if (!r.ok) {
        say(`${head}: 実行できず`);
        fail(`${known.invariant} を検査範囲 ${scope.name} の TLC で判定できません: ${r.error}`);
        continue;
      }
      say(`${head}: ${describeOutcome(r.value.outcome)} (${seconds(r.value.milliseconds)}) 理由: ${known.reason}`);
      for (const problem of r.value.problems) fail(`${known.invariant} (検査範囲 ${scope.name}): ${problem}`);
      const verdict = judgeKnownViolation(r.value.outcome);
      if (verdict === "resolved") {
        fail(`不変条件 ${known.invariant} は検査範囲 ${scope.name} で既知の違反としていますが、違反はありません。解消した場合は knownViolations から外してください`);
      }
      if (verdict === "undetermined") fail(`不変条件 ${known.invariant} は検査範囲 ${scope.name} の TLC で違反を判定できていません`);
    }
  }
  return failures;
};

export const scopeProperties = (
  scope: ScopeDef,
  invariants: readonly Ident[],
): { readonly holding: readonly Ident[]; readonly violated: readonly KnownViolation[] } => {
  const violated = (scope.knownViolations ?? []).filter((k) => invariants.includes(k.invariant));
  return { holding: invariants.filter((name) => !violated.some((k) => k.invariant === name)), violated };
};

export type CheckGroup = {
  readonly invariants: readonly Ident[];
  readonly reaches: readonly Ident[];
  readonly reduction: Reduced | undefined;
};

type ScopePlanner = (scoped: Module, scope: ScopeDef) => Result<readonly CheckGroup[], ReduceError>;

export const checkGroups = (
  mode: ConeMode,
  scoped: Module,
  scope: ScopeDef,
  plan: ScopePlanner = planScope,
): Result<readonly CheckGroup[], ReduceError> =>
  mode === "full" ? Result.ok([{ invariants: scope.invariants, reaches: scope.reaches, reduction: undefined }]) : plan(scoped, scope);

type Subject = {
  readonly label: string;
  readonly module: Module;
  readonly scope: ScopeDef;
  readonly id: string;
  readonly target: ConeTarget;
  readonly property: TlcProperty;
  readonly expect: Expectation;
};

export type Expectation = "holds" | "proved" | "observed" | "violated";

export const meets = (expect: Expectation, o: TlcOutcome): boolean => {
  switch (expect) {
    case "holds":
      return o.kind === "exhausted" || o.kind === "partial";
    case "proved":
      return o.kind === "exhausted";
    case "observed":
      return o.kind === "observed";
    case "violated":
      return o.kind === "violated";
  }
};

export const expectationOf = (scopes: readonly ScopeDef[], holding: readonly Ident[]): "holds" | "proved" => {
  const violated = knownViolatedIn(scopes);
  return holding.some((name) => violated.has(name)) ? "proved" : "holds";
};

export const runScopeChecks = async (options: ScopeCheckOptions): Promise<number> => {
  const say = (line: string): void => console.log(line);
  let failures = 0;
  const fail = (line: string): void => {
    failures += 1;
    say(`失敗: ${line}`);
  };

  const problems = auditScopes(sessionModule, mutants);
  for (const p of problems) fail(p);

  const checked = check(sessionModule);
  if (!checked.ok) {
    say(describePipelineError({ stage: "check", errors: checked.error }));
    return 2;
  }

  const idle = await waitUntilIdle(options.waitMs, say);
  if (!idle.ok) {
    say(idle.error);
    return 2;
  }
  const configFile = writeQuintTlcConfig(options.settings);
  say(`TLC の設定: ワーカー ${options.settings.workers}、ヒープ ${options.settings.maxHeap}、1 回あたりの時間の上限 ${seconds(options.settings.timeLimit)}`);
  say(`縮約: ${options.cone === "reduced" ? "影響錐で縮約したモデルを検査する" : options.cone === "full" ? "縮約しないモデルを検査する" : "縮約ありと縮約なしの両方を検査し、判定を比較する"}`);

  for (const left of findTlcTmpLeftovers(os.tmpdir())) {
    say(`一時フォルダに TLC の作業フォルダが残っています。削除しません: ${left.path} (${mebibytes(left.bytes)})`);
  }

  const all = options.scope === "whole" ? [universeScope(sessionModule)] : sessionModule.scopes;
  const selected = all.filter((s) => options.scope === undefined || s.name === options.scope);
  if (selected.length === 0) {
    say(`検査範囲 ${options.scope ?? ""} がありません`);
    return 2;
  }

  const modes: readonly boolean[] = options.cone === "reduced" ? [true] : options.cone === "full" ? [false] : [true, false];

  const report = async (subject: Subject): Promise<void> => {
    const runs: { readonly reduce: boolean; readonly run: ScopeReachRun }[] = [];
    for (const reduce of modes) {
      const measured = await measureScope(subject.module, subject.scope, subject.id, subject.target, reduce, subject.property, options.settings, configFile);
      if (!measured.ok) {
        fail(`${subject.scope.name} ${subject.label}: ${measured.error}`);
        return;
      }
      for (const problem of measured.value.problems) fail(`${subject.scope.name} ${subject.label}: ${problem}`);
      runs.push({ reduce, run: measured.value });
    }
    const [first, second] = runs;
    if (first === undefined) return;
    if (second === undefined) {
      say(`  ${subject.label}: ${describeOutcome(first.run.outcome)} (${seconds(first.run.milliseconds)})`);
    } else {
      say(`  ${subject.label}`);
      for (const r of runs) say(`    ${r.reduce ? "縮約あり" : "縮約なし"}: ${describeOutcome(r.run.outcome)} (${seconds(r.run.milliseconds)})`);
      const reducedRun = runs.find((r) => r.reduce);
      const fullRun = runs.find((r) => !r.reduce);
      if (reducedRun !== undefined && fullRun !== undefined) {
        const compared = compareOutcomes(reducedRun.run.outcome, fullRun.run.outcome);
        say(`    比較: ${describeComparison(compared)}`);
        if (compared.kind !== "match") fail(`${subject.scope.name} ${subject.label}: 縮約の前後の判定を比較できません。${describeComparison(compared)}`);
      }
    }
    for (const r of runs) {
      if (meets(subject.expect, r.run.outcome)) continue;
      const why = subject.expect === "proved" && r.run.outcome.kind === "partial" ? "。既知の違反の対照のため、時間切れでは成立と判定できません" : "";
      fail(`${subject.scope.name} ${subject.label}: 期待した結果ではありません (${r.reduce ? "縮約あり" : "縮約なし"})${why}`);
    }
  };

  for (const scope of selected) {
    say("");
    say(`検査範囲 ${scope.name}: ${scope.summary}`);
    const groups = checkGroups(options.cone, applyScope(checked.value, scope), scope);
    if (!groups.ok) {
      fail(`${scope.name}: ${describePipelineError({ stage: "cone", error: groups.error })}`);
      continue;
    }
    for (const [index, group] of groups.value.entries()) {
      const { reduction } = group;
      if (reduction !== undefined) {
        say(`  ${groups.value.length === 1 ? "" : `グループ ${index + 1}、`}縮約: 状態変数 ${reduction.vars.length + reduction.removed.vars.length} 個のうち ${reduction.vars.length} 個を残す。除く状態変数: ${reduction.removed.vars.length === 0 ? "なし" : reduction.removed.vars.join("、")}`);
      }
      const target: ConeTarget = { invariants: group.invariants, reaches: group.reaches };
      const invariants = scopeProperties(scope, group.invariants);
      if (invariants.holding.length > 0) {
        await report({
          label: `不変条件 ${invariants.holding.join("、")}`,
          module: sessionModule,
          scope,
          id: `group${index + 1}-invariants`,
          target,
          property: { kind: "invariant", name: "allInvariants" },
          expect: expectationOf(sessionModule.scopes, invariants.holding),
        });
      }
      for (const known of invariants.violated) {
        await report({
          label: `既知の違反 ${known.invariant} (理由: ${known.reason})`,
          module: sessionModule,
          scope,
          id: `group${index + 1}-known-${known.invariant}`,
          target,
          property: { kind: "invariant", name: known.invariant },
          expect: "violated",
        });
      }
      for (const r of group.reaches) {
        await report({
          label: `到達確認 ${r}`,
          module: sessionModule,
          scope,
          id: `group${index + 1}-reach-${r}`,
          target,
          property: { kind: "observation", name: r },
          expect: "observed",
        });
      }
    }
    if (options.mutants) {
      for (const name of scope.mutants) {
        const mutant = mutants.find((x) => x.name === name);
        if (mutant === undefined) continue;
        const targetName = Ident.parse(mutant.target);
        if (!targetName.ok) {
          fail(`${scope.name} 変異 ${name}: ${targetName.error.text}`);
          continue;
        }
        await report({
          label: `変異 ${name} (不変条件 ${mutant.target})`,
          module: mutant.apply(sessionModule),
          scope,
          id: `mutant-${name}`,
          target: { invariants: [targetName.value], reaches: [] },
          property: { kind: "invariant", name: "allInvariants" },
          expect: "violated",
        });
      }
    }
  }
  const remaining = await stopLeftovers([]);
  if (!remaining.ok) fail(remaining.error);
  return failures === 0 ? 0 : 1;
};
