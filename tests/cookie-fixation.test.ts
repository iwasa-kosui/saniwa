import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cookieAttacker } from "../models/session/cookie-attacker.ts";
import { cookiePlanting } from "../models/session/decisions.ts";
import { sessionModule } from "../models/session/index.ts";
import { runQuint, verdictOf } from "../src/cli/quint.ts";
import type { Verdict } from "../src/cli/quint.ts";
import { byDecision, int, invariant } from "../src/dsl/core.ts";
import type { ScopeDef } from "../src/ir/ir.ts";
import { generateScopeQuints } from "../src/pipeline.ts";

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "saniwa-cookie-fixation-"));
afterAll(() => fs.rmSync(directory, { recursive: true, force: true }));

const neverCompletes = invariant(
  "attackerNeverCompletes",
  { id: "test/attacker-never-completes", title: "attackerNeverCompletes", basis: [byDecision(cookiePlanting)] },
  cookieAttacker.own.completedCookies.size().eq(int(0)),
);

const scopeOf = (name: string): ScopeDef => {
  const scope = sessionModule.scopes.find((s) => s.name === name);
  if (scope === undefined) throw new Error(`検査範囲 ${name} がありません`);
  return { ...scope, invariants: [...scope.invariants, neverCompletes.name] };
};

const verdict = async (scopeName: string, invariantName: string): Promise<Verdict> => {
  const generated = generateScopeQuints({ ...sessionModule, invariants: [...sessionModule.invariants, neverCompletes] }, scopeOf(scopeName));
  if (!generated.ok) throw new Error(JSON.stringify(generated.error));
  const source = generated.value.map((g) => g.output.source).find((s) => s.includes(`val ${invariantName} =`));
  if (source === undefined) throw new Error(`不変条件 ${invariantName} を含む生成物がありません`);
  const file = path.join(directory, `${scopeName}-${invariantName}.qnt`);
  fs.writeFileSync(file, source);
  const run = await runQuint(
    // 違反に到達するトレースは少なく、2000本では見つからない
    ["run", file, "--backend=typescript", "--invariant", invariantName, "--max-steps", "14", "--max-samples", "10000", "--seed", "1"],
    { timeoutMs: 60_000 },
  );
  return verdictOf(run);
};

describe("攻撃者が Cookie を植え付けたブラウザ", () => {
  it.each([
    ["plantedCookie", "attackerCookieNeverSignsInVictim", "violated"],
    ["plantedCookie", "attackerNeverCompletes", "violated"],
    ["cookieWithoutPlanting", "attackerCookieNeverSignsInVictim", "holds"],
    ["cookieWithoutPlanting", "attackerNeverCompletes", "holds"],
  ] as const)("検査範囲 %s の %s は %s", { timeout: 120_000 }, async (scope, name, expected) => {
    expect(await verdict(scope, name)).toBe(expected);
  });
});
