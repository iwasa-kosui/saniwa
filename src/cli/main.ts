import fs from "node:fs";
import path from "node:path";
import { sessionModule } from "../../models/session/index.ts";
import { mutants } from "../../models/session/mutants.ts";
import { check as checkModule } from "../check/check.ts";
import { Result } from "../result.ts";
import { describePipelineError, generateQuint, generateReport, generateScopeQuints } from "../pipeline.ts";
import { parseConeMode, parseOnly, runChecks, tlcOnlyConflict } from "./check.ts";
import { runScopeChecks } from "./scope-check.ts";
import type { ConeMode } from "./scope-check.ts";
import { defaultTlcSettings, mergeTlcSettings, parseTlcConfig, TimeLimitMs } from "./tlc.ts";
import type { TlcSettings } from "./tlc.ts";
import { buildTrace, renderTraceJson, renderTraceMarkdown } from "../trace/trace.ts";
import { genImplementation, implementations } from "./implementations.ts";
import type { Implementation } from "./implementations.ts";
import { generatedDir, scopeFileName, traceDir } from "./paths.ts";

const args = process.argv.slice(2);
const command = args[0];

const genQuint = (): number => {
  const result = generateQuint(sessionModule);
  if (!result.ok) {
    console.error(describePipelineError(result.error));
    return 1;
  }
  const report = generateReport(sessionModule);
  if (!report.ok) {
    console.error(describePipelineError(report.error));
    return 1;
  }
  fs.mkdirSync(generatedDir, { recursive: true });
  fs.writeFileSync(path.join(generatedDir, "session.qnt"), result.value.source);
  fs.writeFileSync(path.join(generatedDir, "session.unchecked.md"), report.value);
  console.log(`生成しました: ${path.join(generatedDir, "session.qnt")}`);
  const expected = new Set<string>(["session.qnt"]);
  for (const scope of sessionModule.scopes) {
    const scoped = generateScopeQuints(sessionModule, scope);
    if (!scoped.ok) {
      console.error(describePipelineError(scoped.error));
      return 1;
    }
    for (const generated of scoped.value) {
      const name = scopeFileName(scope.name, generated.suffix);
      const file = path.join(generatedDir, name);
      expected.add(name);
      fs.writeFileSync(file, generated.output.source);
      console.log(`生成しました: ${file}`);
    }
  }
  for (const name of fs.readdirSync(generatedDir)) {
    if (name.endsWith(".qnt") && !expected.has(name)) {
      fs.rmSync(path.join(generatedDir, name));
      console.log(`削除しました: ${path.join(generatedDir, name)}`);
    }
  }
  const checked = checkModule(sessionModule);
  if (!checked.ok) {
    console.error(describePipelineError({ stage: "check", errors: checked.error }));
    return 1;
  }
  const trace = buildTrace(checked.value, mutants);
  fs.mkdirSync(traceDir, { recursive: true });
  fs.writeFileSync(path.join(traceDir, "session.json"), renderTraceJson(trace));
  fs.writeFileSync(path.join(traceDir, "session.md"), renderTraceMarkdown(trace));
  console.log(`生成しました: ${path.join(traceDir, "session.json")}`);
  console.log(`生成しました: ${path.join(traceDir, "session.md")}`);
  return 0;
};

const genOne = (x: Implementation) => (): number => {
  const written = genImplementation(sessionModule, x);
  if (!written.ok) {
    console.error(written.error);
    return 1;
  }
  for (const file of written.value) console.log(`生成しました: ${file}`);
  return 0;
};

const generators: ReadonlyMap<string, () => number> = new Map([
  ["quint", genQuint],
  ...Object.values(implementations).map((x): [string, () => number] => [x.target, genOne(x)]),
]);

const gen = (): number => {
  const index = args.indexOf("--target");
  const targets = index < 0 ? [...generators.keys()] : [args[index + 1] ?? ""];
  for (const target of targets) {
    const generator = generators.get(target);
    if (generator === undefined) {
      console.error(`対応している生成先は ${[...generators.keys()].join("、")} です。例: gen --target typescript。--target を省くと、すべてを生成します`);
      return 2;
    }
    const code = generator();
    if (code !== 0) return code;
  }
  return 0;
};

const numberOption = (name: string, fallback: number): number => {
  const i = args.indexOf(name);
  const n = i < 0 ? Number.NaN : Number.parseInt(args[i + 1] ?? "", 10);
  return Number.isInteger(n) ? n : fallback;
};

const stringOption = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
};

const tlcSettings = (): Result<TlcSettings, string> => {
  const base = defaultTlcSettings();
  if (!base.ok) return base;
  const configPath = stringOption("--tlc-config");
  const file = configPath === undefined ? undefined : parseTlcConfig(fs.readFileSync(configPath, "utf8"));
  if (file !== undefined && !file.ok) return file;
  const withFile = file === undefined || !file.ok ? base.value : mergeTlcSettings(base.value, file.value);
  const limit = TimeLimitMs.parse(numberOption("--tlc-timeout", 60) * 1000);
  return limit.ok ? Result.ok({ ...withFile, timeLimit: limit.value }) : limit;
};

const checkWithTlc = async (settings: TlcSettings, cone: ConeMode): Promise<number> =>
  runScopeChecks({
    cone,
    scope: stringOption("--scope"),
    settings,
    mutants: args.includes("--mutants"),
    waitMs: numberOption("--wait", 600) * 1000,
  });

const check = async (): Promise<number> => {
  const conflict = tlcOnlyConflict(args);
  if (!conflict.ok) {
    console.error(conflict.error);
    return 2;
  }
  const settings = tlcSettings();
  if (!settings.ok) {
    console.error(settings.error);
    return 2;
  }
  const cone = parseConeMode(args);
  if (!cone.ok) {
    console.error(cone.error);
    return 2;
  }
  if (args.includes("--tlc")) return checkWithTlc(settings.value, cone.value);
  const only = parseOnly(args);
  if (!only.ok) {
    console.error(only.error);
    return 2;
  }
  return runChecks({
    verify: args.includes("--verify"),
    verifyReach: args.includes("--verify-reach"),
    mutants: args.includes("--mutants"),
    mutantsByVerify: args.includes("--mutants-verify"),
    steps: numberOption("--steps", 2),
    samples: numberOption("--samples", 3000),
    runSteps: numberOption("--run-steps", 15),
    timeoutMs: numberOption("--timeout", 280) * 1000,
    only: only.value,
    tlc: settings.value,
    waitMs: numberOption("--wait", 600) * 1000,
  });
};

switch (command) {
  case "check":
    process.exitCode = await check();
    break;
  case "gen":
    process.exitCode = gen();
    break;
  default:
    console.error("使い方: gen [--target quint | typescript | go | java | rust | blood] | check");
    process.exitCode = 2;
}
