import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  actorAction, arm, assign, assignOwn, defineModule, defineScope, guard, ifElse, initial, int, invariant, mapLit, none, operation, optionOf, reply, send, setLit, setOf,
  some, stateVar, stepMatchOption, steps,
} from "../src/dsl/core.ts";
import { runQuint } from "../src/cli/quint.ts";
import { emitBlood } from "../src/emit/blood/emit.ts";
import { emitGo } from "../src/emit/go/emit.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { reachableOf } from "../src/emit/implementation/reachable.ts";
import { emitJava } from "../src/emit/java/emit.ts";
import { emitRust } from "../src/emit/rust/emit.ts";
import { emitTypeScript } from "../src/emit/typescript/emit.ts";
import { check } from "../src/check/check.ts";
import { rewriteModule } from "../src/ir/transform.ts";
import type { ActionStep, Module } from "../src/ir/ir.ts";
import { IdValue } from "../src/ir/name.ts";
import { generateQuint, generateScopeQuints } from "../src/pipeline.ts";
import { buildTrace, renderTraceMarkdown } from "../src/trace/trace.ts";
import {
  a1, AccountId, accountIds, browser, guessableIds, leakCookie, leakReason, moduleWith, probe, register, s1, s2, SessionId, sessionIds,
  sessions, spec, visit, whoami,
} from "./support/actors-model.ts";
import { testConstraint } from "./fixtures/provenance.ts";

const tiny = moduleWith();
const actionOf = (m: Module, name: string) => {
  const found = m.actions.find((a) => a.name === name);
  if (found === undefined) throw new Error(`アクション ${name} がありません`);
  return found;
};
const shape = (steps: readonly ActionStep[]) => steps.map((s) => (s.kind === "assign" ? `assign ${s.variable}` : s.kind));

const actorWords = [
  "browserCookie", "browserShown", "intruderStolen", "intruderLearned", "browser", "intruder", "visit", "probe", "leakCookie", "whoami",
];

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "saniwa-actors-"));
afterAll(() => fs.rmSync(directory, { recursive: true, force: true }));

const quintFile = (m: Module, name: string): string => {
  const generated = generateQuint(m);
  if (!generated.ok) throw new Error(JSON.stringify(generated.error));
  const file = path.join(directory, `${name}.qnt`);
  fs.writeFileSync(file, generated.value.source);
  return file;
};

const runner = (args: readonly string[], options: { readonly timeoutMs: number }) => runQuint([...args, "--backend=typescript"], options);

describe("登場人物の定義の展開", () => {
  it("要求と応答を let で束縛し、登場人物、操作、受信の順に並べる", () => {
    const visit = actionOf(tiny, "visit");
    expect(visit.actor).toBe("browser");
    expect(visit.binds.map((b) => `${b.kind} ${b.name}`)).toEqual(["pick sid", "let request", "let account"]);
    expect(shape(visit.steps)).toEqual(["require", "assign browserShown"]);
  });

  it("露出は、先の登場人物のアクションになる", () => {
    expect(actionOf(tiny, "leakCookie")).toMatchObject({ actor: "intruder", summary: "leakCookie" });
  });

  it("登場人物の状態変数をモジュールの状態変数に加える", () => {
    expect(tiny.vars.map((v) => v.name)).toEqual(["sessions", "browserCookie", "browserShown", "intruderStolen", "intruderLearned"]);
  });

  it("登場人物の無いモジュールには、項目を足さない", () => {
    const { actors: _actors, operations: _operations, actorActions: _actorActions, exposures: _exposures, ...plain } = spec;
    for (const key of ["actors", "operations", "actorActions", "exposures"]) expect(defineModule(plain)).not.toHaveProperty(key);
  });

  it("式の書き換えは、展開前の定義にも適用する", () => {
    const renamed = IdValue.parse("s9");
    if (!renamed.ok) throw new Error("ID の値が不正です");
    const rewritten = rewriteModule(tiny, (e) => (e.kind === "idLit" && e.value === "s1" ? { ...e, value: renamed.value } : e));
    expect(JSON.stringify(rewritten.operations)).toBe(JSON.stringify(tiny.operations));
    expect(JSON.stringify(rewriteModule(tiny, (e) => (e.kind === "ref" && e.name === "request" ? a1.expr : e)).operations)).not.toContain('"request"}');
  });
});

describe("登場人物を持つモジュールの Quint", () => {
  it("型検査が通り、違反を宣言していない不変条件は成り立つ", { timeout: 120_000 }, async () => {
    const file = quintFile(tiny, "holds");
    const source = fs.readFileSync(file, "utf8");
    expect(source).toContain("var intruderStolen: Set[SessionId]");
    expect(source.slice(source.indexOf("val allInvariants"))).not.toContain("intruderLearnsNothing");
    expect((await runQuint(["typecheck", file], { timeoutMs: 60_000 })).status).toBe(0);
    const run = await runner(["run", file, "--invariant", "allInvariants", "--max-steps", "6", "--max-samples", "200", "--seed", "1"], { timeoutMs: 60_000 });
    expect(run.output).toContain("[ok]");
  });
});

describe("全体のランダム実行のためのステップ", () => {
  const blockOf = (m: Module, name: string): string | undefined => {
    const r = generateQuint(m);
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    return new RegExp(`action ${name} = any \\{([^}]*)\\}`, "u").exec(r.value.source)?.[1];
  };

  it("登場人物のアクションを、専用のステップだけから除く", () => {
    const { step, reduced } = { step: blockOf(tiny, "step"), reduced: blockOf(tiny, "stepWithoutActors") };
    for (const name of ["visit", "probe", "leakCookie"]) {
      expect(step).toContain(`${name},`);
      expect(reduced).not.toContain(`${name},`);
    }
    expect(reduced).toContain("register,");
  });

  it("登場人物のアクションだけなら、専用のステップを出力しない", () => {
    const m = moduleWith({ actions: [], scopes: [], invariants: [spec.invariants[0]].flatMap((i) => (i === undefined ? [] : [i])) });
    expect(blockOf(m, "step")).toContain("visit,");
    expect(blockOf(m, "stepWithoutActors")).toBeUndefined();
  });

  it("登場人物が無ければ、専用のステップを出力しない", () => {
    const anySession = invariant("anySession", testConstraint("anySession"), sessions.keys().size().ge(int(0)));
    const m = moduleWith({ actors: [], operations: [], actorActions: [], exposures: [], init: steps(initial(sessions, mapLit(SessionId, AccountId, []))), invariants: [anySession], reaches: [], scopes: [] });
    expect(blockOf(m, "step")).toContain("register,");
    expect(blockOf(m, "stepWithoutActors")).toBeUndefined();
  });
});

describe("match で終わるステップの展開", () => {
  const lookup = operation("lookup", SessionId, optionOf(AccountId), (request) =>
    reply(
      ifElse(sessions.has(request), some(sessions.at(request)), none(AccountId)),
      stepMatchOption(ifElse(sessions.has(request), some(request), none(SessionId)), {
        Some: arm("known", (known) => [guard(sessions.has(known))]),
        None: () => [],
      }),
    ), { modelOnly: "試験用の操作" });
  const check = actorAction(browser, "check", "OP にアカウントを問い合わせる", (own) =>
    send(lookup, s1, "found", (found) => [
      stepMatchOption(found, {
        Some: arm("account", (account) => [assignOwn(own.shown, own.shown.union(setLit(AccountId, account)))]),
        None: () => [],
      }),
    ], stepMatchOption(some(s1), {
      Some: arm("mine", (mine) => [assignOwn(own.cookie, own.cookie.union(setLit(SessionId, mine)))]),
      None: () => [],
    })));
  const branching = moduleWith({ operations: [whoami, lookup], actorActions: [visit, probe, check] });

  it("後に続くステップを、登場人物、操作、受信の順に match の各腕へ移す", () => {
    const [first, ...rest] = actionOf(branching, "check").steps;
    expect(rest).toEqual([]);
    if (first?.kind !== "match") throw new Error("match ではありません");
    const [mine] = first.branches;
    expect(shape(mine?.steps ?? [])).toEqual(["assign browserCookie", "match"]);
    const known = mine?.steps[1];
    if (known?.kind !== "match") throw new Error("match ではありません");
    expect(shape(known.branches[0]?.steps ?? [])).toEqual(["require", "match"]);
  });

  it("検査と Quint の型検査が通る", { timeout: 120_000 }, async () => {
    const file = quintFile(branching, "branching");
    expect((await runQuint(["typecheck", file], { timeoutMs: 60_000 })).status).toBe(0);
  });
});

describe("応答の式が操作の前提条件に守られている場合", () => {
  const visits = stateVar("visits", setOf(SessionId));
  const afterAssignment = operation("strict", SessionId, AccountId, (request) =>
    reply(sessions.at(request), assign(visits, visits.union(setLit(SessionId, request))), guard(sessions.has(request))),
    { modelOnly: "試験用の操作" });
  const insideMatch = operation("strict", SessionId, AccountId, (request) =>
    reply(
      sessions.at(request),
      stepMatchOption(some(request), { Some: arm("known", (known) => [guard(sessions.has(known))]), None: () => [] }),
    ),
    { modelOnly: "試験用の操作" });
  const untouched = invariant("untouched", testConstraint("untouched"), browser.own.shown.size().eq(int(0)));

  it.each([["代入の後の require", afterAssignment], ["match の腕の中の require", insideMatch]] as const)(
    "%s でも、未登録の識別子を送るアクションは無効になる",
    { timeout: 120_000 },
    async (label, strict) => {
      const call = actorAction(browser, "call", "未登録の識別子を送る", (own) =>
        send(strict, s2, "found", (found) => [assignOwn(own.shown, own.shown.union(setLit(AccountId, found)))]));
      const m = moduleWith({
        vars: [sessions, visits],
        operations: [strict],
        actorActions: [call],
        exposures: [],
        actions: [],
        invariants: [untouched],
        reaches: [],
        scopes: [],
        init: steps(...spec.init.steps, initial(visits, setLit(SessionId))),
      });
      const file = quintFile(m, label === "代入の後の require" ? "guardAfter" : "guardInside");
      const run = await runner(["run", file, "--invariant", "allInvariants", "--max-steps", "3", "--max-samples", "20", "--seed", "1"], { timeoutMs: 60_000 });
      expect(run.output).not.toContain("QNT507");
      expect(run.output).toContain("[ok]");
    },
  );
});

describe("登場人物を持つモジュールの検査範囲", () => {
  it("登場人物のアクションと露出を含む検査範囲の Quint を生成し、型検査が通る", { timeout: 120_000 }, async () => {
    const scope = defineScope({
      name: "tiny",
      summary: "全体",
      values: [accountIds, sessionIds, guessableIds].map((c) => ({ name: c.def.name, value: c.def.value })),
      actions: [register, visit, probe, leakCookie],
      invariants: spec.invariants,
      reaches: spec.reaches,
      mutants: [],
      excluded: [],
    });
    const generated = generateScopeQuints(moduleWith({ scopes: [scope] }), scope);
    if (!generated.ok) throw new Error(JSON.stringify(generated.error));
    for (const [index, output] of generated.value.entries()) {
      const file = path.join(directory, `scope${index}.qnt`);
      fs.writeFileSync(file, output.output.source);
      expect((await runQuint(["typecheck", file], { timeoutMs: 60_000 })).status).toBe(0);
    }
  });
});

describe("生成からの除外", () => {
  const options = { configurable: [], environment: [] };
  const unsupported = operation("direct", SessionId, AccountId, (request) => reply(sessions.at(request), guard(sessions.has(request))));

  it.each([["TypeScript", emitTypeScript], ["Go", emitGo], ["Java", emitJava], ["Rust", emitRust], ["Blood", emitBlood]] as const)(
    "%s の生成は、modelOnly の無い操作があると失敗する",
    (_language, emit) => {
      const r = emit(moduleWith({ operations: [whoami, unsupported] }), options);
      expect(r.ok ? [] : r.error).toEqual([
        { target: "操作 direct", reason: "操作の実装への変換は、まだ対応していません。実装へ生成しない操作には、modelOnly に理由を指定してください" },
      ]);
    },
  );

  it("登場人物のアクションと状態変数を、関数へ変換しない", () => {
    const lowered = lowerActions(tiny, options);
    if (!lowered.ok) throw new Error(JSON.stringify(lowered.error));
    expect(lowered.value.operations).toEqual(["register"]);
    expect(lowered.value.stateVars).toEqual(["sessions"]);
    expect(reachableOf(tiny).historyVars).toEqual(["browserCookie", "browserShown", "intruderStolen", "intruderLearned"]);
  });

  it.each([["TypeScript", emitTypeScript], ["Go", emitGo], ["Java", emitJava], ["Rust", emitRust], ["Blood", emitBlood]] as const)(
    "%s の生成物に、登場人物が現れない",
    (_language, emit) => {
      const r = emit(tiny, options);
      if (!r.ok) throw new Error(JSON.stringify(r.error));
      const output = JSON.stringify(r.value);
      for (const word of actorWords) expect(output.toLowerCase()).not.toContain(word.toLowerCase());
    },
  );
});

const sourceOf = (m: Module): string => fs.readFileSync(quintFile(m, "source"), "utf8");
const combined = (source: string): string => source.slice(source.indexOf("val allInvariants"), source.indexOf("\n}", source.indexOf("val allInvariants")));
const scopeSources = (name: string): string => {
  const scope = tiny.scopes.find((x) => x.name === name);
  if (scope === undefined) throw new Error(`検査範囲 ${name} がありません`);
  const generated = generateScopeQuints(tiny, scope);
  if (!generated.ok) throw new Error(JSON.stringify(generated.error));
  return generated.value.map((g) => g.output.source).find((source) => source.includes("intruderLearnsNothing")) ?? "";
};

describe("既知の違反の出力", () => {
  it("どれかの検査範囲で既知の違反とした不変条件は、モジュール全体の allInvariants から除く", () => {
    const source = sourceOf(tiny);
    expect(combined(source)).toContain("shownIsKnown");
    expect(combined(source)).not.toContain("intruderLearnsNothing");
    expect(source).toContain("val intruderLearnsNothing");
  });

  it("検査範囲の Quint では、その検査範囲で既知の違反としたものだけを除く", () => {
    expect(combined(scopeSources("leaking"))).not.toContain("intruderLearnsNothing");
    expect(combined(scopeSources("sealed"))).toContain("intruderLearnsNothing");
  });

  it("要求と制約の対応の出力に、検査範囲と理由と露出を示す", () => {
    const checked = check(tiny);
    if (!checked.ok) throw new Error(JSON.stringify(checked.error));
    const markdown = renderTraceMarkdown(buildTrace(checked.value, []));
    expect(markdown).toContain(`既知の違反: 検査範囲 leaking: ${leakReason}`);
    expect(markdown).toContain("脅威");
  });

  it("モデル検査から外れた内容の報告に、既知の違反と実装へ生成しない操作を載せる", () => {
    const generated = generateQuint(tiny);
    if (!generated.ok) throw new Error(JSON.stringify(generated.error));
    expect(generated.value.uncheckedReport).toContain(`- 違反を期待する不変条件: intruderLearnsNothing。理由: ${leakReason}`);
    expect(generated.value.uncheckedReport).toContain("## 実装へ生成しない操作");
    expect(generated.value.uncheckedReport).toContain("- whoami: 試験用の操作");
    const plain = generateQuint(moduleWith({ operations: [], actorActions: [], scopes: [] }));
    if (!plain.ok) throw new Error(JSON.stringify(plain.error));
    expect(plain.value.uncheckedReport).not.toContain("実装へ生成しない操作");
    expect(plain.value.uncheckedReport).not.toContain("違反を期待する");
  });
});
