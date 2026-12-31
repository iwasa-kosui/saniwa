import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cookieAttacker } from "../models/session/cookie-attacker.ts";
import { cookiePlanting } from "../models/session/decisions.ts";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { AccountId } from "../models/session/types.ts";
import { sessions } from "../models/session/world.ts";
import { runQuint, verdictOf } from "../src/cli/quint.ts";
import type { Verdict } from "../src/cli/quint.ts";
import { byDecision, invariant } from "../src/dsl/core.ts";
import type { Module, ScopeDef } from "../src/ir/ir.ts";
import { generateScopeQuints } from "../src/pipeline.ts";

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "saniwa-cookie-fixation-"));
afterAll(() => fs.rmSync(directory, { recursive: true, force: true }));

const neverCompletesAsVictim = invariant(
  "attackerNeverCompletesAsVictim",
  { id: "test/attacker-never-completes-as-victim", title: "attackerNeverCompletesAsVictim", basis: [byDecision(cookiePlanting)] },
  cookieAttacker.own.completedCookies.forall("cookie", (cookie) => sessions.at(cookie).has(AccountId.lit("a1")).not()),
);

const keepingCookie = (m: Module): Module => {
  const mutant = mutants.find((x) => x.name === "keepCookieOnLogin");
  if (mutant === undefined) throw new Error("変異がありません");
  return mutant.apply(m);
};

const scopeOf = (name: string): ScopeDef => {
  const scope = sessionModule.scopes.find((s) => s.name === name);
  if (scope === undefined) throw new Error(`検査範囲 ${name} がありません`);
  return { ...scope, invariants: [...scope.invariants, neverCompletesAsVictim.name] };
};

const verdict = async (scopeName: string, invariantName: string, mutate: (m: Module) => Module): Promise<Verdict> => {
  const generated = generateScopeQuints(mutate({ ...sessionModule, invariants: [...sessionModule.invariants, neverCompletesAsVictim] }), scopeOf(scopeName));
  if (!generated.ok) throw new Error(JSON.stringify(generated.error));
  const source = generated.value.map((g) => g.output.source).find((s) => s.includes(`val ${invariantName} =`));
  if (source === undefined) throw new Error(`不変条件 ${invariantName} を含む生成物がありません`);
  const file = path.join(directory, `${scopeName}-${invariantName}-${mutate.name}.qnt`);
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
    ["plantedCookie", "attackerCookieNeverSignsInVictim", "holds"],
    ["plantedCookie", "attackerNeverCompletesAsVictim", "holds"],
    ["cookieWithoutPlanting", "attackerCookieNeverSignsInVictim", "holds"],
    ["cookieWithoutPlanting", "attackerNeverCompletesAsVictim", "holds"],
  ] as const)("検査範囲 %s の %s は %s", { timeout: 120_000 }, async (scope, name, expected) => {
    expect(await verdict(scope, name, (m) => m)).toBe(expected);
  });

  it.each(["attackerCookieNeverSignsInVictim", "attackerNeverCompletesAsVictim"])(
    "ログインで Cookie の値を替えないと、検査範囲 plantedCookie の %s は violated",
    { timeout: 120_000 },
    async (name) => {
      expect(await verdict("plantedCookie", name, keepingCookie)).toBe("violated");
    },
  );
});
