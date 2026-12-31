import fs from "node:fs";
import path from "node:path";
import { reachDepths, sessionModule } from "../../models/session/index.ts";
import { mutants } from "../../models/session/mutants.ts";
import { hasStepWithoutActors, stepWithoutActors } from "../emit/quint/emit.ts";
import type { Module } from "../ir/ir.ts";
import type { Mutation } from "../mutate/mutate.ts";
import { describePipelineError, generateQuint, generateScopeQuints } from "../pipeline.ts";
import { Result as Outcome } from "../result.ts";
import { actorOnlyReads } from "../scope/actor-only.ts";
import { isKnownViolated, knownViolatedIn } from "../scope/known.ts";
import { checkOutDir, generatedDir, scopeFileName } from "./paths.ts";
import { runQuint, verdictOf } from "./quint.ts";
import { judgeRandomReach, resolveDeferredReach } from "./reach.ts";
import type { QuintRun, Verdict } from "./quint.ts";
import { checkKnownViolations, describeOutcome, runScopeInvariant, runScopeReach } from "./scope-check.ts";
import type { ConeMode } from "./scope-check.ts";
import type { TlcSettings } from "./tlc.ts";

export type CheckOptions = {
  readonly verify: boolean;
  readonly verifyReach: boolean;
  readonly mutants: boolean;
  readonly mutantsByVerify: boolean;
  readonly steps: number;
  readonly samples: number;
  readonly runSteps: number;
  readonly timeoutMs: number;
  readonly only: string | undefined;
  readonly tlc: TlcSettings;
  readonly waitMs: number;
};

export type CheckSelection = {
  readonly reaches: readonly string[];
  readonly mutants: readonly string[];
};

export type SelectionFlags = {
  readonly verifyReach: boolean;
  readonly mutants: boolean;
};

export const selectChecks = (
  only: string | undefined,
  flags: SelectionFlags,
  reachNames: readonly string[],
  mutantNames: readonly string[],
): Outcome<CheckSelection, string> => {
  const enabledMutants = flags.mutants ? mutantNames : [];
  if (only === undefined) return Outcome.ok({ reaches: reachNames, mutants: enabledMutants });
  const known = [...reachNames, ...enabledMutants];
  if (!known.includes(only)) {
    return mutantNames.includes(only)
      ? Outcome.err(`--only ${only} は変異の名前です。変異は --mutants か --mutants-verify を付けたときだけ検査します`)
      : Outcome.err(`--only ${only} に一致する検査がありません。指定できる名前: ${known.join("、")}`);
  }
  const selection: CheckSelection = {
    reaches: reachNames.filter((n) => n === only),
    mutants: enabledMutants.filter((n) => n === only),
  };
  if (flags.mutants && selection.mutants.length === 0) {
    return Outcome.err(`--only ${only} は到達確認の名前で、--mutants か --mutants-verify を付けても変異を1つも実行しません`);
  }
  if (flags.verifyReach && selection.reaches.length === 0) {
    return Outcome.err(`--only ${only} は変異の名前で、--verify-reach を付けても到達確認を1つも実行しません`);
  }
  return Outcome.ok(selection);
};

export const tlcOnlyConflict = (args: readonly string[]): Outcome<void, string> =>
  args.includes("--tlc") && args.includes("--only")
    ? Outcome.err("--only は --tlc では使えません。検査範囲を絞るには --scope を指定してください")
    : Outcome.ok(undefined);

export const parseConeMode = (args: readonly string[]): Outcome<ConeMode, string> => {
  const compare = args.includes("--compare-cone");
  const full = args.includes("--no-cone");
  if (compare && full) return Outcome.err("--compare-cone と --no-cone は同時に指定できません");
  if ((compare || full) && !args.includes("--tlc")) return Outcome.err("--compare-cone と --no-cone は --tlc と一緒に指定してください");
  return Outcome.ok(compare ? "compare" : full ? "full" : "reduced");
};

export const parseOnly = (args: readonly string[]): Outcome<string | undefined, string> => {
  const i = args.indexOf("--only");
  if (i < 0) return Outcome.ok(undefined);
  const value = args[i + 1];
  return value === undefined || value.startsWith("--")
    ? Outcome.err("--only には到達確認か変異の名前を指定してください")
    : Outcome.ok(value);
};

const secondsOf = (ms: number): string => `${(ms / 1000).toFixed(1)} 秒`;

const seconds = (r: QuintRun): string => secondsOf(r.milliseconds);

const writeModel = (dir: string, m: Module, coverage: boolean): Result<string> => {
  const g = generateQuint(m, { coverage });
  if (!g.ok) return { ok: false, message: describePipelineError(g.error) };
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${m.name}.qnt`);
  fs.writeFileSync(file, g.value.source);
  return { ok: true, file };
};

type Result<T> = { readonly ok: true; readonly file: T } | { readonly ok: false; readonly message: string };

const label: Readonly<Record<Verdict, string>> = {
  holds: "成立",
  violated: "違反を検出",
  unreached: "到達せず",
  error: "エラー",
  timeout: "時間切れ",
};

// 登場人物のアクションは専用の検査範囲の TLC で調べる。全体のランダム実行に混ぜると、評価が終わらない
const wholeStep = (m: Module): readonly string[] => (hasStepWithoutActors(m) ? ["--step", stepWithoutActors] : []);

export const runChecks = async (options: CheckOptions): Promise<number> => {
  let failures = 0;
  const say = (line: string): void => console.log(line);
  const fail = (line: string): void => {
    failures += 1;
    console.log(`失敗: ${line}`);
  };

  const selection = selectChecks(
    options.only,
    { verifyReach: options.verifyReach, mutants: options.mutants || options.mutantsByVerify },
    sessionModule.reaches.map((r) => r.name),
    mutants.map((m) => m.name),
  );
  if (!selection.ok) {
    fail(selection.error);
    return 2;
  }

  const written = writeModel(path.join(checkOutDir, "session"), sessionModule, true);
  if (!written.ok) {
    fail(written.message);
    return 1;
  }
  const committed = path.join(generatedDir, "session.qnt");
  if (!fs.existsSync(committed) || fs.readFileSync(committed, "utf8") !== fs.readFileSync(written.file, "utf8")) {
    fail("generated/quint/session.qnt が DSL から再生成した内容と異なります。gen を実行してください");
  } else {
    say("生成物: generated/quint/session.qnt は再生成した内容と一致");
  }

  const expectedFiles = new Set<string>(["session.qnt"]);
  for (const scope of sessionModule.scopes) {
    const scoped = generateScopeQuints(sessionModule, scope);
    if (!scoped.ok) {
      fail(describePipelineError(scoped.error));
      continue;
    }
    for (const generated of scoped.value) {
      const name = scopeFileName(scope.name, generated.suffix);
      const file = path.join(generatedDir, name);
      expectedFiles.add(name);
      if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== generated.output.source) {
        fail(`generated/quint/${name} が DSL から再生成した内容と異なります。gen を実行してください`);
      } else {
        const typechecked = await runQuint(["typecheck", file], { timeoutMs: options.timeoutMs });
        if (typechecked.status !== 0) fail(`quint typecheck ${name}: ${typechecked.output}`);
      }
    }
  }
  for (const name of fs.readdirSync(generatedDir)) {
    if (name.endsWith(".qnt") && !expectedFiles.has(name)) fail(`generated/quint/${name} は DSL から生成されない古いファイルです。gen を実行してください`);
  }
  say(`生成物: 検査範囲 ${sessionModule.scopes.length} 個の Quint ${expectedFiles.size - 1} ファイルを検査した`);

  const typecheck = await runQuint(["typecheck", written.file], { timeoutMs: options.timeoutMs });
  if (typecheck.status !== 0) {
    fail(`quint typecheck: ${typecheck.output}`);
    return 1;
  }
  say(`quint typecheck: 成功 (${seconds(typecheck)})`);

  const violated = knownViolatedIn(sessionModule.scopes);
  const invariantNames = sessionModule.invariants.map((i) => i.name).filter((name) => !violated.has(name));

  const randomRun = await runQuint(
    ["run", written.file, ...wholeStep(sessionModule), "--invariant", "allInvariants", "--max-steps", String(options.runSteps), "--max-samples", String(options.samples), "--seed", "1"],
    { timeoutMs: options.timeoutMs },
  );
  const randomVerdict = verdictOf(randomRun);
  say(`quint run (不変条件 ${invariantNames.length} 個、最大 ${options.runSteps} ステップ、${options.samples} 試行${hasStepWithoutActors(sessionModule) ? "、登場人物のアクションを除く" : ""}): ${label[randomVerdict]} (${seconds(randomRun)})`);
  if (randomVerdict !== "holds") fail(`quint run で不変条件が成立しません\n${randomRun.output}`);

  failures += await checkKnownViolations(
    sessionModule,
    (scope, invariant) => runScopeInvariant(sessionModule, scope, invariant, options.tlc, options.waitMs, say),
    say,
  );

  for (const name of selection.value.reaches) {
    const r = await runQuint(
      ["run", written.file, ...wholeStep(sessionModule), "--no-invariant", "--observation", name, "--max-steps", String(options.runSteps), "--max-samples", String(options.samples), "--seed", "1"],
      { timeoutMs: options.timeoutMs },
    );
    const judged = judgeRandomReach(name, r, sessionModule.scopes);
    if (judged.ok) {
      const j = judged.value;
      if (j.kind === "reached") {
        say(`到達確認 ${name} (quint run): 到達 (${seconds(r)})`);
      } else {
        say(`到達確認 ${name} (quint run): ランダム実行では未到達。TLC の検査範囲 ${j.scopes.join("、")} で1つずつ判定する (${seconds(r)})`);
        const reports = await resolveDeferredReach(j.scopes, (scope) => runScopeReach(scope, name, options.tlc, options.waitMs, say));
        for (const report of reports) {
          if (report.kind === "not-run") {
            say(`  到達確認 ${name} (TLC、検査範囲 ${report.scope}): 実行できず`);
            fail(`${name} を検査範囲 ${report.scope} の TLC で判定できません: ${report.message}`);
            continue;
          }
          say(`  到達確認 ${name} (TLC、検査範囲 ${report.scope}): ${describeOutcome(report.run.outcome)} (${secondsOf(report.run.milliseconds)})`);
          for (const problem of report.run.problems) fail(`${name} (検査範囲 ${report.scope}): ${problem}`);
          if (report.verdict === "unreached") fail(`${name} は検査範囲 ${report.scope} の TLC で到達しません`);
          if (report.verdict === "undetermined") fail(`${name} は検査範囲 ${report.scope} の TLC で到達を判定できていません`);
        }
      }
    } else if (judged.error.kind === "unassigned") {
      say(`到達確認 ${name} (quint run): 到達せず (${seconds(r)})`);
      fail(`${name} にランダム実行で到達できず、どの検査範囲にも割り当てられていません`);
    } else {
      say(`到達確認 ${name} (quint run): 実行に失敗 (${seconds(r)})`);
      fail(`${name} の quint run が失敗しました\n${r.output}`);
    }
  }

  if (options.verifyReach) {
    for (const name of selection.value.reaches) {
      const depth = reachDepths[name];
      if (depth === undefined) {
        say(`到達確認 ${name} (quint verify): 未実行。必要なステップ数が、1回の検査の時間の目安を超えるため`);
        continue;
      }
      const v = await runQuint(
        ["verify", written.file, ...wholeStep(sessionModule), "--no-invariant", "--observation", name, "--max-steps", String(depth)],
        { timeoutMs: options.timeoutMs },
      );
      const reached = v.output.includes("[observed]");
      say(`到達確認 ${name} (quint verify、最大 ${depth} ステップ): ${v.timedOut ? "時間切れ" : reached ? "到達" : "到達せず"} (${seconds(v)})`);
      if (!reached) fail(`${name} を quint verify で確認できません`);
    }
  }

  if (options.verify) {
    const v = await runQuint(["verify", written.file, ...wholeStep(sessionModule), "--invariant", "allInvariants", "--max-steps", String(options.steps)], { timeoutMs: options.timeoutMs });
    const verdict = verdictOf(v);
    say(`quint verify (不変条件すべて、最大 ${options.steps} ステップ): ${label[verdict]} (${seconds(v)})`);
    if (verdict !== "holds") fail(`quint verify で不変条件が成立しません\n${v.output}`);
  }

  if (options.mutants || options.mutantsByVerify) {
    const selected = mutants.filter((m) => selection.value.mutants.includes(m.name));
    failures += await runMutants(sessionModule, selected, options, say);
  }
  return failures === 0 ? 0 : 1;
};

export const runMutants = async (
  m: Module,
  selected: readonly Mutation[],
  options: CheckOptions,
  say: (s: string) => void,
): Promise<number> => {
  let undetected = 0;
  let unjudged = 0;
  for (const mutant of selected) {
    if (isKnownViolated(m.scopes, mutant.target)) {
      say(`変異 ${mutant.name} (不変条件 ${mutant.target}): 未判定。不変条件に既知の違反があるため、モジュール全体では検出したか判定できません`);
      unjudged += 1;
      continue;
    }
    const dir = path.join(checkOutDir, "mutants", mutant.name);
    const mutated = mutant.apply(m);
    const written = writeModel(dir, mutated, false);
    if (!written.ok) {
      say(`変異 ${mutant.name}: 生成に失敗 ${written.message}`);
      undetected += 1;
      continue;
    }
    const typecheck = await runQuint(["typecheck", written.file], { timeoutMs: options.timeoutMs });
    if (typecheck.status !== 0) {
      say(`変異 ${mutant.name}: quint typecheck に失敗 ${typecheck.output}`);
      undetected += 1;
      continue;
    }
    const random = options.mutantsByVerify
      ? undefined
      : await runQuint(
          ["run", written.file, ...wholeStep(mutated), "--invariant", mutant.target, "--max-steps", String(options.runSteps), "--max-samples", String(options.samples), "--seed", "1"],
          { timeoutMs: options.timeoutMs },
        );
    let verdict: Verdict = random === undefined ? "unreached" : verdictOf(random);
    let by = `quint run ${options.samples} 試行`;
    let spent = random?.milliseconds ?? 0;
    if (verdict !== "violated" && (options.verify || options.mutantsByVerify)) {
      const v = await runQuint(["verify", written.file, ...wholeStep(mutated), "--invariant", mutant.target, "--max-steps", String(options.steps)], { timeoutMs: options.timeoutMs });
      verdict = verdictOf(v);
      by = `quint verify 最大 ${options.steps} ステップ`;
      spent += v.milliseconds;
    }
    const unreachable = verdict === "holds" ? actorOnlyReads(mutated, mutant.target) : [];
    if (unreachable.length > 0) {
      say(`変異 ${mutant.name} (不変条件 ${mutant.target}): 未判定。不変条件が読む状態変数 ${unreachable.join("、")} は登場人物のアクションだけが変えるため、登場人物のアクションを除くモジュール全体の実行では、検出できないとは判定できません`);
      unjudged += 1;
      continue;
    }
    if (verdict !== "violated") undetected += 1;
    say(`変異 ${mutant.name} (不変条件 ${mutant.target}): ${label[verdict]} [${by}] (${(spent / 1000).toFixed(1)} 秒) ${mutant.summary}`);
  }
  if (unjudged > 0) say(`未判定の変異: ${unjudged} 件。check --tlc --mutants で、不変条件が成立する検査範囲を使って判定してください`);
  return undetected;
};
