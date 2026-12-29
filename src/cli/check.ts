import fs from "node:fs";
import path from "node:path";
import { reachDepths, sessionModule } from "../../models/session/index.ts";
import { mutants } from "../../models/session/mutants.ts";
import type { Module } from "../ir/ir.ts";
import type { Mutation } from "../mutate/mutate.ts";
import { describePipelineError, generateQuint, generateScopeQuint } from "../pipeline.ts";
import { checkOutDir, generatedDir, scopeFileName } from "./paths.ts";
import { runQuint, verdictOf } from "./quint.ts";
import type { QuintRun, Verdict } from "./quint.ts";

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
};

const seconds = (r: QuintRun): string => `${(r.milliseconds / 1000).toFixed(1)} 秒`;

const writeModel = (dir: string, m: Module): Result<string> => {
  const g = generateQuint(m);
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

export const runChecks = (options: CheckOptions): number => {
  let failures = 0;
  const say = (line: string): void => console.log(line);
  const fail = (line: string): void => {
    failures += 1;
    console.log(`失敗: ${line}`);
  };

  const written = writeModel(path.join(checkOutDir, "session"), sessionModule);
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

  for (const scope of sessionModule.scopes) {
    const scoped = generateScopeQuint(sessionModule, scope);
    const file = path.join(generatedDir, scopeFileName(scope.name));
    if (!scoped.ok) fail(describePipelineError(scoped.error));
    else if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== scoped.value.source) {
      fail(`generated/quint/${scopeFileName(scope.name)} が DSL から再生成した内容と異なります。gen を実行してください`);
    } else {
      const typechecked = runQuint(["typecheck", file], { timeoutMs: options.timeoutMs });
      if (typechecked.status !== 0) fail(`quint typecheck ${scopeFileName(scope.name)}: ${typechecked.output}`);
    }
  }
  say(`生成物: 検査範囲 ${sessionModule.scopes.length} 個の Quint を検査した`);

  const typecheck = runQuint(["typecheck", written.file], { timeoutMs: options.timeoutMs });
  if (typecheck.status !== 0) {
    fail(`quint typecheck: ${typecheck.output}`);
    return 1;
  }
  say(`quint typecheck: 成功 (${seconds(typecheck)})`);

  const only = (name: string): boolean => options.only === undefined || options.only === name;
  const invariantNames = sessionModule.invariants.map((i) => i.name);
  const reachNames = sessionModule.reaches.map((r) => r.name);

  const randomRun = runQuint(
    ["run", written.file, "--invariant", "allInvariants", "--max-steps", String(options.runSteps), "--max-samples", String(options.samples), "--seed", "1"],
    { timeoutMs: options.timeoutMs },
  );
  const randomVerdict = verdictOf(randomRun);
  say(`quint run (不変条件 ${invariantNames.length} 個、最大 ${options.runSteps} ステップ、${options.samples} 試行): ${label[randomVerdict]} (${seconds(randomRun)})`);
  if (randomVerdict !== "holds") fail(`quint run で不変条件が成立しません\n${randomRun.output}`);

  for (const name of reachNames.filter(only)) {
    const r = runQuint(
      ["run", written.file, "--no-invariant", "--observation", name, "--max-steps", String(options.runSteps), "--max-samples", String(options.samples), "--seed", "1"],
      { timeoutMs: options.timeoutMs },
    );
    const reached = r.output.includes("[observed]");
    say(`到達確認 ${name} (quint run): ${reached ? "到達" : "到達せず"} (${seconds(r)})`);
    if (!reached) fail(`${name} に到達できません`);
  }

  if (options.verifyReach) {
    for (const name of reachNames.filter(only)) {
      const depth = reachDepths[name];
      if (depth === undefined) {
        say(`到達確認 ${name} (quint verify): 未実行。必要なステップ数が、1回の検査の時間の目安を超えるため`);
        continue;
      }
      const v = runQuint(
        ["verify", written.file, "--no-invariant", "--observation", name, "--max-steps", String(depth)],
        { timeoutMs: options.timeoutMs },
      );
      const reached = v.output.includes("[observed]");
      say(`到達確認 ${name} (quint verify、最大 ${depth} ステップ): ${v.timedOut ? "時間切れ" : reached ? "到達" : "到達せず"} (${seconds(v)})`);
      if (!reached) fail(`${name} を quint verify で確認できません`);
    }
  }

  if (options.verify) {
    const v = runQuint(["verify", written.file, "--invariant", "allInvariants", "--max-steps", String(options.steps)], { timeoutMs: options.timeoutMs });
    const verdict = verdictOf(v);
    say(`quint verify (不変条件すべて、最大 ${options.steps} ステップ): ${label[verdict]} (${seconds(v)})`);
    if (verdict !== "holds") fail(`quint verify で不変条件が成立しません\n${v.output}`);
  }

  if (options.mutants || options.mutantsByVerify) failures += runMutants(options, say);
  return failures === 0 ? 0 : 1;
};

const runMutants = (options: CheckOptions, say: (s: string) => void): number => {
  let undetected = 0;
  const selected: readonly Mutation[] = mutants.filter((m) => options.only === undefined || options.only === m.name);
  for (const mutant of selected) {
    const dir = path.join(checkOutDir, "mutants", mutant.name);
    const mutated = mutant.apply(sessionModule);
    const written = writeModel(dir, mutated);
    if (!written.ok) {
      say(`変異 ${mutant.name}: 生成に失敗 ${written.message}`);
      undetected += 1;
      continue;
    }
    const typecheck = runQuint(["typecheck", written.file], { timeoutMs: options.timeoutMs });
    if (typecheck.status !== 0) {
      say(`変異 ${mutant.name}: quint typecheck に失敗 ${typecheck.output}`);
      undetected += 1;
      continue;
    }
    const random = options.mutantsByVerify
      ? undefined
      : runQuint(
          ["run", written.file, "--invariant", mutant.target, "--max-steps", String(options.runSteps), "--max-samples", String(options.samples), "--seed", "1"],
          { timeoutMs: options.timeoutMs },
        );
    let verdict: Verdict = random === undefined ? "unreached" : verdictOf(random);
    let by = `quint run ${options.samples} 試行`;
    let spent = random?.milliseconds ?? 0;
    if (verdict !== "violated" && (options.verify || options.mutantsByVerify)) {
      const v = runQuint(["verify", written.file, "--invariant", mutant.target, "--max-steps", String(options.steps)], { timeoutMs: options.timeoutMs });
      verdict = verdictOf(v);
      by = `quint verify 最大 ${options.steps} ステップ`;
      spent += v.milliseconds;
    }
    if (verdict !== "violated") undetected += 1;
    say(`変異 ${mutant.name} (不変条件 ${mutant.target}): ${label[verdict]} [${by}] (${(spent / 1000).toFixed(1)} 秒) ${mutant.summary}`);
  }
  return undetected;
};
