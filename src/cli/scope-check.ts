import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { sessionModule } from "../../models/session/index.ts";
import { mutants } from "../../models/session/mutants.ts";
import { check } from "../check/check.ts";
import { defineScope } from "../dsl/core.ts";
import { emitQuint } from "../emit/quint/emit.ts";
import type { Module, ScopeDef } from "../ir/ir.ts";
import { describePipelineError } from "../pipeline.ts";
import { applyScope } from "../scope/apply.ts";
import { auditScopes } from "../scope/audit.ts";
import { checkOutDir } from "./paths.ts";
import { Result } from "../result.ts";
import { runQuint } from "./quint.ts";
import { findTlcTmpLeftovers, runQuintTlc, stopLeftovers, waitUntilIdle, writeQuintTlcConfig } from "./tlc.ts";
import type { TlcOutcome, TlcProperty, TlcSettings } from "./tlc.ts";

export type ScopeCheckOptions = {
  readonly scope: string | undefined;
  readonly settings: TlcSettings;
  readonly mutants: boolean;
  readonly waitMs: number;
};

const universeScope = (m: Module): ScopeDef =>
  defineScope({
    name: "whole",
    summary: "値を絞らないモデル全体",
    values: [],
    actions: m.actions,
    invariants: m.invariants,
    reaches: m.reaches,
    mutants: [],
    excluded: [],
  });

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

const build = async (
  m: Module,
  scope: ScopeDef,
  dir: string,
  invariants: readonly string[],
  reaches: readonly string[],
): Promise<Build> => {
  const checked = check(m);
  if (!checked.ok) return { error: describePipelineError({ stage: "check", errors: checked.error }) };
  const scoped = applyScope(checked.value, scope);
  const target = {
    ...scoped,
    invariants: scoped.invariants.filter((i) => invariants.includes(i.name)),
    reaches: scoped.reaches.filter((r) => reaches.includes(r.name)),
  };
  const emitted = emitQuint(target, [`検査範囲 ${scope.name}: ${scope.summary}`]);
  if (!emitted.ok) return { error: describePipelineError({ stage: "emit", errors: emitted.error }) };
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "session.qnt");
  fs.writeFileSync(file, emitted.value.source);
  const typecheck = await runQuint(["typecheck", file], { timeoutMs: 120_000 });
  return typecheck.status === 0 ? { file } : { error: `quint typecheck: ${typecheck.output}` };
};

type Measured = {
  readonly outcome: TlcOutcome;
  readonly milliseconds: number;
  readonly group: number | undefined;
  readonly cleanup: Result<void, string>;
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

  const idle = await waitUntilIdle(options.waitMs, say);
  if (!idle.ok) {
    say(idle.error);
    return 2;
  }
  const configFile = writeQuintTlcConfig(options.settings);
  say(`TLC の設定: ワーカー ${options.settings.workers}、ヒープ ${options.settings.maxHeap}、1 回あたりの時間の上限 ${seconds(options.settings.timeLimit)}`);

  for (const left of findTlcTmpLeftovers(os.tmpdir())) {
    say(`一時フォルダに TLC の作業フォルダが残っています。削除しません: ${left.path} (${mebibytes(left.bytes)})`);
  }

  const all = options.scope === "whole" ? [universeScope(sessionModule)] : sessionModule.scopes;
  const selected = all.filter((s) => options.scope === undefined || s.name === options.scope);
  if (selected.length === 0) {
    say(`検査範囲 ${options.scope ?? ""} がありません`);
    return 2;
  }

  const report = async (
    label: string,
    module: Module,
    scope: ScopeDef,
    id: string,
    invariants: readonly string[],
    reaches: readonly string[],
    property: TlcProperty,
    expect: "holds" | "observed" | "violated",
  ): Promise<void> => {
    const built = await build(module, scope, path.join(checkOutDir, "tlc", scope.name, id), invariants, reaches);
    if ("error" in built) {
      fail(`${scope.name} ${label}: ${built.error}`);
      return;
    }
    const run: Measured = await runQuintTlc(built.file, property, options.settings, configFile);
    await stopLeftovers(run.group === undefined ? [] : [run.group]);
    if (!run.cleanup.ok) fail(`${scope.name} ${label}: ${run.cleanup.error}`);
    const o = run.outcome;
    say(`  ${label}: ${describeOutcome(o)} (${seconds(run.milliseconds)})`);
    const good =
      expect === "holds" ? o.kind === "exhausted" || o.kind === "partial"
      : expect === "observed" ? o.kind === "observed"
      : o.kind === "violated";
    if (!good) fail(`${scope.name} ${label}: 期待した結果ではありません`);
  };

  for (const scope of selected) {
    say("");
    say(`検査範囲 ${scope.name}: ${scope.summary}`);
    await report(
      `不変条件 ${scope.invariants.join("、")}`,
      sessionModule,
      scope,
      "invariants",
      scope.invariants,
      [],
      { kind: "invariant", name: "allInvariants" },
      "holds",
    );
    for (const r of scope.reaches) {
      await report(`到達確認 ${r}`, sessionModule, scope, `reach-${r}`, [], [r], { kind: "observation", name: r }, "observed");
    }
    if (options.mutants) {
      for (const name of scope.mutants) {
        const mutant = mutants.find((x) => x.name === name);
        if (mutant === undefined) continue;
        await report(
          `変異 ${name} (不変条件 ${mutant.target})`,
          mutant.apply(sessionModule),
          scope,
          `mutant-${name}`,
          [mutant.target],
          [],
          { kind: "invariant", name: "allInvariants" },
          "violated",
        );
      }
    }
  }
  await stopLeftovers([]);
  return failures === 0 ? 0 : 1;
};
