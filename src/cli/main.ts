import fs from "node:fs";
import path from "node:path";
import { sessionModule } from "../../models/session/index.ts";
import { Result } from "../result.ts";
import { describePipelineError, generateQuint, generateScopeQuint } from "../pipeline.ts";
import { parseOnly, runChecks, tlcOnlyConflict } from "./check.ts";
import { runScopeChecks } from "./scope-check.ts";
import { defaultTlcSettings, mergeTlcSettings, parseTlcConfig, TimeLimitMs } from "./tlc.ts";
import type { TlcSettings } from "./tlc.ts";
import { generatedDir, scopeFileName } from "./paths.ts";

const args = process.argv.slice(2);
const command = args[0];

const gen = (): number => {
  const target = args[args.indexOf("--target") + 1];
  if (target !== "quint") {
    console.error("対応している生成先は quint だけです。例: gen --target quint");
    return 2;
  }
  const result = generateQuint(sessionModule);
  if (!result.ok) {
    console.error(describePipelineError(result.error));
    return 1;
  }
  fs.mkdirSync(generatedDir, { recursive: true });
  fs.writeFileSync(path.join(generatedDir, "session.qnt"), result.value.source);
  fs.writeFileSync(path.join(generatedDir, "session.unchecked.md"), result.value.uncheckedReport);
  console.log(`生成しました: ${path.join(generatedDir, "session.qnt")}`);
  for (const scope of sessionModule.scopes) {
    const scoped = generateScopeQuint(sessionModule, scope);
    if (!scoped.ok) {
      console.error(describePipelineError(scoped.error));
      return 1;
    }
    const file = path.join(generatedDir, scopeFileName(scope.name));
    fs.writeFileSync(file, scoped.value.source);
    console.log(`生成しました: ${file}`);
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

const checkWithTlc = async (settings: TlcSettings): Promise<number> =>
  runScopeChecks({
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
  if (args.includes("--tlc")) return checkWithTlc(settings.value);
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
    console.error("使い方: gen --target quint | check");
    process.exitCode = 2;
}
