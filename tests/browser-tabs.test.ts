import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { browser, tabIds, TabState } from "../models/session/browser.ts";
import { multipleTabs } from "../models/session/decisions.ts";
import { sessionModule } from "../models/session/index.ts";
import { Refusal } from "../models/session/types.ts";
import { runQuint, verdictOf } from "../src/cli/quint.ts";
import type { Verdict } from "../src/cli/quint.ts";
import { byDecision, invariant } from "../src/dsl/core.ts";
import type { InvariantDef, ScopeDef } from "../src/ir/ir.ts";
import { generateScopeQuints } from "../src/pipeline.ts";

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "saniwa-browser-tabs-"));
afterAll(() => fs.rmSync(directory, { recursive: true, force: true }));

const neverStuckBy = (reason: "WrongBrowser" | "NotNextOperation"): InvariantDef =>
  invariant(
    `neverStuckBy${reason}`,
    { id: `test/never-stuck-by/${reason === "WrongBrowser" ? "wrong-browser" : "not-next-operation"}`, title: reason, basis: [byDecision(multipleTabs)] },
    tabIds.forall("tab", (tab) => browser.own.tabs.at(tab).neq(TabState.of("Stuck", Refusal.of(reason)))),
  );

const probes = [neverStuckBy("WrongBrowser"), neverStuckBy("NotNextOperation")];

const scopeOf = (name: string): ScopeDef => {
  const scope = sessionModule.scopes.find((s) => s.name === name);
  if (scope === undefined) throw new Error(`検査範囲 ${name} がありません`);
  return { ...scope, invariants: [...scope.invariants, ...probes.map((p) => p.name)] };
};

const verdict = async (scopeName: string, invariantName: string): Promise<Verdict> => {
  const scope = scopeOf(scopeName);
  const generated = generateScopeQuints({ ...sessionModule, invariants: [...sessionModule.invariants, ...probes] }, scope);
  if (!generated.ok) throw new Error(JSON.stringify(generated.error));
  const source = generated.value.map((g) => g.output.source).find((s) => s.includes(`val ${invariantName} =`));
  if (source === undefined) throw new Error(`不変条件 ${invariantName} を含む生成物がありません`);
  const file = path.join(directory, `${scopeName}-${invariantName}.qnt`);
  fs.writeFileSync(file, source);
  const run = await runQuint(
    ["run", file, "--backend=typescript", "--invariant", invariantName, "--max-steps", "14", "--max-samples", "2000", "--seed", "1"],
    { timeoutMs: 60_000 },
  );
  return verdictOf(run);
};

describe("2つのタブを使うブラウザ", () => {
  it.each([
    ["tabsSharingCookie", "noStuckTab", "violated"],
    ["tabsSharingCookie", "neverStuckByNotNextOperation", "violated"],
    ["tabsSharingCookie", "neverStuckByWrongBrowser", "holds"],
    ["tabsWithoutCookie", "noStuckTab", "violated"],
    ["tabsWithoutCookie", "neverStuckByWrongBrowser", "violated"],
    ["tabsWithoutCookie", "neverStuckByNotNextOperation", "holds"],
    ["tabsControl", "noStuckTab", "holds"],
  ] as const)("検査範囲 %s の %s は %s", { timeout: 120_000 }, async (scope, name, expected) => {
    expect(await verdict(scope, name)).toBe(expected);
  });
});
