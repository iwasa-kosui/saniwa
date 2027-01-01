import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import type * as Runtime from "../generated/typescript/runtime.ts";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { verifierRepresentatives } from "../models/session/abstractions.ts";
import { s256Challenge } from "../models/session/rules.ts";
import { AccountId, Authentication, BrowserId, CodeVerifier } from "../models/session/types.ts";
import { accountIds, browserIds, challengeOf, clock, codeValues, sessions, verifierChoices } from "../models/session/world.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { checkOutDir, typescriptRuntime } from "../src/cli/paths.ts";
import { codeIdOf } from "../models/session/confidential-values.ts";
import { action, arm, assign, bind, bool, boolT, guard, ifElse, int, err, intT, letIn, listFilter, listLit, mapLit, matchOption, pick, setLit, some, stepMatchOption, stepMatchResult, steps } from "../src/dsl/core.ts";
import type { ActionBody, BoolD, SetD, X } from "../src/dsl/core.ts";
import { emitGo } from "../src/emit/go/emit.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { emitJava } from "../src/emit/java/emit.ts";
import { emitRust } from "../src/emit/rust/emit.ts";
import { emitTypeScript } from "../src/emit/typescript/emit.ts";
import { evaluateExpr, evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { Ty } from "../src/ir/ir.ts";
import type { ActionDef, ActionStep, Expr, Module } from "../src/ir/ir.ts";
import { scenarioOf } from "./support/scenario.ts";
import { seedOf } from "./support/seed.ts";
import { adaptExterns, generatorOf, toTypeScript } from "./support/typescript.ts";

const lower = (m: Module, environment: readonly string[] = implementationOptions.environment) => lowerActions(m, { environment });
const must = (m: Module) => {
  const r = lower(m);
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.value;
};
const lowered = must(sessionModule);

const fieldsOf = (v: Value | undefined): Readonly<Record<string, Value>> => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "record") throw new Error("レコードではありません");
  return v.fields;
};

type Env = ReadonlyMap<string, Value>;

// アクションをそのまま実行する。変換とは独立に書き、変換の結果と比べる。
type Executed = { readonly tag: "Applied" | "AppliedWithError" | "Refused" | "NotApplicable"; readonly next: Env; readonly error?: Value };

const execute = (m: Module, a: ActionDef, state: Env, picks: Readonly<Record<string, Value>>): Executed => {
  const choices = m.consts.filter((c) => c.role === "choice").map((c) => c.name as string);
  const evaluate = (e: Expr, env: Env): Value | undefined => {
    const r = evaluateExpr(m, referenceExterns, e, env);
    return r.ok ? r.value : undefined;
  };
  const notApplicable: Executed = { tag: "NotApplicable", next: state };
  let env: Env = state;
  for (const b of a.binds) {
    if (b.kind === "let") {
      const v = evaluate(b.value, env);
      if (v === undefined) return notApplicable;
      env = new Map([...env, [b.name, v]]);
      continue;
    }
    const picked = picks[b.name];
    if (picked === undefined) throw new Error(`入力 ${b.name} がありません`);
    // 検査のために値を選ぶ集合は、選んだ値を必ず含むものとみなす
    if (b.from.kind !== "quantify") {
      const any: Value = { kind: "set", items: [picked] };
      const from = evaluate(b.from, new Map([...env, ...choices.map((c): [string, Value] => [c, any])]));
      if (from === undefined || typeof from !== "object" || !("kind" in from) || from.kind !== "set") return notApplicable;
      if (!from.items.some((x) => key(x) === key(picked))) return notApplicable;
    }
    env = new Map([...env, [b.name, picked]]);
  }
  const next = new Map(state);
  let error: Value | undefined;
  const run = (steps: readonly ActionStep[], scope: Env): boolean =>
    steps.every((s) => {
      if (s.kind === "require") return evaluate(s.cond, scope) === true;
      if (s.kind === "assign") {
        if (!lowered.stateVars.includes(s.variable)) return true;
        const v = evaluate(s.value, scope);
        if (v === undefined) return false;
        next.set(s.variable, v);
        return true;
      }
      const v = evaluate(s.scrutinee, scope);
      if (v === undefined || typeof v !== "object" || !("kind" in v) || v.kind !== "variant") return false;
      const branch = s.branches.find((b) => b.variant === v.tag);
      if (branch === undefined) throw new Error(`分岐 ${v.tag} がありません`);
      if (s.scrutineeTy.kind === "result" && v.tag === "Err") error = v.payload;
      return run(branch.steps, branch.binder === undefined || v.payload === undefined ? scope : new Map([...scope, [branch.binder, v.payload]]));
    });
  const applied = run(a.steps, env);
  if (error === undefined) return applied ? { tag: "Applied", next } : notApplicable;
  return applied ? { tag: "AppliedWithError", next, error } : { tag: "Refused", next: state, error };
};

const scenario = scenarioOf(lowered.module);
const samples = 1500;
const operation = (name: string) => {
  const action = sessionModule.actions.find((a) => a.name === name);
  const fn = lowered.module.fns.find((f) => f.name === name);
  if (action === undefined || fn === undefined) throw new Error(name);
  return { action, fn };
};
const inputs = new Map(
  lowered.operations.map((name) => {
    const g = generatorOf(lowered.module, seedOf("operation", name));
    const { fn } = operation(name);
    const random = Array.from({ length: samples }, () => g.tuple(fn.params.map((p) => p.ty)));
    return [name as string, [...random, ...scenario.filter((s) => s.fn === name).map((s) => s.args)]] as const;
  }),
);

type Step = { readonly tag: string; readonly state: string; readonly error?: string; readonly response?: string };
const none = "変化なし";

const stepOf = (tag: string, state: string, error: Value | undefined, response: Value | undefined): Step => ({
  tag,
  state,
  ...(error === undefined ? {} : { error: key(error) }),
  ...(response === undefined ? {} : { response: key(response) }),
});

const viaFunction = (m: Module, name: string, args: readonly Value[]): Step => {
  const r = evaluateFn(m, referenceExterns, name, args);
  if (!r.ok) return { tag: "評価の失敗", state: none };
  const v = r.value;
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant") throw new Error("構成子ではありません");
  const { tag, payload = false } = v;
  const fields = typeof payload === "object" && "kind" in payload && payload.kind === "record" ? payload.fields : {};
  if (tag === "Applied") return stepOf(tag, key(fields["state"] ?? payload), undefined, fields["response"]);
  if (tag === "Refused") return stepOf(tag, none, fields["error"] ?? payload, fields["response"]);
  if (tag === "AppliedWithError") return stepOf(tag, key(fields["state"] ?? false), fields["error"], fields["response"]);
  return stepOf(tag, none, undefined, v.payload);
};

const viaAction = (m: Module, name: string, args: readonly Value[]): Step => {
  const action = m.actions.find((a) => a.name === name);
  if (action === undefined) throw new Error(name);
  const state: Env = new Map(Object.entries(fieldsOf(args[0])));
  const picks = args[1] === undefined ? {} : fieldsOf(args[1]);
  const { tag, next, error } = execute(m, action, state, picks);
  const applied = tag === "Applied" || tag === "AppliedWithError";
  const respond = (): Value | undefined => {
    if (action.response?.kind !== "respond") return undefined;
    const { refusal, applied: appliedName, body } = action.response;
    const reason: Value = error === undefined ? { kind: "variant", tag: "None" } : { kind: "variant", tag: "Some", payload: error };
    const r = evaluateExpr(m, referenceExterns, body, new Map([...next, ...Object.entries(picks), [refusal.name, reason], [appliedName, applied]]));
    if (!r.ok) throw new Error(r.error.message);
    return r.value;
  };
  return stepOf(tag, applied ? key({ kind: "record", fields: Object.fromEntries(next) }) : none, error, respond());
};

describe("アクションから関数への変換", () => {
  it("時刻の経過と攻撃者のアクションだけを除き、すべてのアクションを変換する", () => {
    expect(lowered.environment).toEqual(["tick"]);
    expect([...lowered.operations, ...lowered.environment].sort()).toEqual(sessionModule.actions.filter((a) => a.attacker !== true && a.actor === undefined).map((a) => a.name).sort());
    expect(lowered.stateVars).toEqual(["accounts", "sessions", "consents", "requests", "codes", "tokens", "clock", "settings"]);
  });

  it.each(lowered.operations)("%s は、アクションと同じ次の状態と応答になる", (name) => {
    const steps = (inputs.get(name) ?? []).map((args) => viaFunction(lowered.module, name, args));
    expect(steps).toEqual((inputs.get(name) ?? []).map((args) => viaAction(sessionModule, name, args)));
    expect(steps.filter((s) => s.tag === "評価の失敗")).toEqual([]);
    // 宣言したすべての結果が、少なくとも1回は起きる
    const type = lowered.module.types.find((t) => t.name === `${name.charAt(0).toUpperCase()}${name.slice(1)}Outcome`);
    expect([...new Set(steps.map((s) => s.tag))].sort()).toEqual(type?.kind === "sum" ? type.variants.map((v) => v.name as string).sort() : []);
  });

  it("コードの再提示では、エラーを返しながらトークンを失効させる", () => {
    const steps = (inputs.get("exchangeAction") ?? []).map((args) => viaFunction(lowered.module, "exchangeAction", args));
    const errorsOf = (tag: string) => [...new Set(steps.filter((s) => s.tag === tag).map((s) => s.error))].sort();
    expect(errorsOf("AppliedWithError")).toEqual([key({ kind: "variant", tag: "CodeReplayed" })]);
    expect(errorsOf("Refused")).toEqual([key({ kind: "variant", tag: "InvalidClient" }), key({ kind: "variant", tag: "InvalidGrant" })].sort());
  });

  it("ログインからコードの交換、再提示、ログアウトまで、想定した結果になる", () => {
    const tags = scenario.map((s) => [s.label, viaFunction(lowered.module, s.fn, s.args).tag]);
    expect(tags).toEqual(scenario.map((s) => [s.label, s.expected]));
    const last = scenario.at(-1);
    if (last === undefined) throw new Error("手順がありません");
    const tokens = fieldsOf(last.args[0])["tokens"];
    expect(JSON.stringify(tokens)).toContain("Revoked");
    expect(JSON.stringify(tokens)).not.toContain("Active");
  });

  it("アクションだけを変える変異が、変換の結果にも現れる", () => {
    const mutant = mutants.find((x) => x.name === "keepTokensOnReplay");
    if (mutant === undefined) throw new Error("変異がありません");
    const changed = must(mutant.apply(sessionModule)).module;
    const all = inputs.get("exchangeAction") ?? [];
    expect(all.some((args) => viaFunction(changed, "exchangeAction", args).state !== viaFunction(lowered.module, "exchangeAction", args).state)).toBe(true);
  });
});

describe("変換できないアクション", () => {
  const reasons = (m: Module, environment?: readonly string[]): string => {
    const r = lower(m, environment);
    return r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n");
  };

  it("検査のための定数で動きを決めるアクションは、環境のアクションと宣言しなければ失敗する", () => {
    expect(reasons(sessionModule, [])).toContain("アクション tick: 検査のために値を選ぶ定数 maxTime");
  });

  it("宣言した環境のアクションがモデルに無ければ失敗する", () => {
    expect(reasons(sessionModule, ["tick", "missing"])).toContain("環境のアクション missing: モデルにありません");
  });

  it("生成物の型と同じ名前の型があれば失敗する", () => {
    const [first, ...rest] = sessionModule.types;
    if (first === undefined) throw new Error("型がありません");
    expect(reasons({ ...sessionModule, types: [{ ...first, name: lowered.stateType }, ...rest] })).toContain("型 SessionState");
  });
});

const reasonsOf = (m: Module): string => {
  const r = lower(m);
  return r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n");
};
const probed = (probe: ActionDef): Module => ({
  ...sessionModule,
  actions: [...sessionModule.actions, { ...probe, response: { kind: "withoutResponse", reason: "確認用の操作のため" } }],
});

type Condition = (has: X<BoolD>, listed: X<BoolD>) => X<BoolD>;
const guardedBy = (condition: Condition, before: "none" | "has" = "none"): Module =>
  probed(action("probeAction", "確認用の操作", pick("browser", browserIds, (browser) => pick("account", accountIds, (account) =>
    steps(
      ...(before === "has" ? [guard(sessions.has(browser))] : []),
      guard(condition(sessions.has(browser), sessions.at(browser).has(account))),
      assign(clock, clock.add(int(1))),
    )))));

describe("短絡する条件の中で状態の Map を引くアクション", () => {
  it.each<readonly [string, Condition]>([
    ["or の右辺", (has, listed) => has.or(listed)],
    ["implies の右辺", (has, listed) => has.not().implies(listed)],
    ["not の中の and の右辺", (has, listed) => has.not().and(listed).not()],
    ["or の中の and の右辺", (has, listed) => has.not().and(listed).or(has)],
  ])("左辺でキーの存在が確かめられない %s で引けば失敗する", (_label, condition) => {
    expect(reasonsOf(guardedBy(condition))).toContain("アクション probeAction: 評価されるとは限らない位置で sessions.at(browser) を引いています");
  });

  it("条件ではない値の and の右辺で引けば失敗する", () => {
    const probe = action("probeAction", "確認用の操作", pick("browser", browserIds, (browser) => pick("account", accountIds, (account) =>
      bind("listed", sessions.has(browser).not().and(sessions.at(browser).has(account)), (listed) =>
        steps(assign(clock, ifElse(listed, clock.add(int(1)), clock)))))));
    expect(reasonsOf(probed(probe))).toContain("アクション probeAction: 評価されるとは限らない位置で sessions.at(browser) を引いています");
  });

  it.each<readonly [string, Condition, "none" | "has"]>([
    ["条件の最上位の and の右辺", (has, listed) => has.and(listed), "none"],
    ["条件の最上位の and を重ねた右辺", (has, listed) => bool(true).and(has.and(listed)), "none"],
    ["偽になる必要がある or の右辺", (has, listed) => has.not().or(listed.not()).not(), "none"],
    ["偽になる必要がある implies の右辺", (has, listed) => has.implies(listed.not()).not(), "none"],
    ["先にキーの存在を確かめた or の右辺", (has, listed) => has.not().or(listed), "has"],
    ["必ず評価される位置でも引いている or の右辺", (has, listed) => listed.or(has.and(listed)), "none"],
    ["条件式の枝", (has, listed) => ifElse(has, listed, bool(true)), "none"],
    ["左辺で確かめた or の右辺", (has, listed) => has.not().or(listed), "none"],
    ["左辺で確かめた implies の右辺", (has, listed) => has.implies(listed), "none"],
    ["左辺で確かめた not の中の and の右辺", (has, listed) => has.and(listed).not(), "none"],
    ["左辺で確かめた or の中の and の右辺", (has, listed) => has.and(listed).or(has.not()), "none"],
  ])("%s は、アクションと同じ次の状態になる", (_label, condition, before) => {
    const m = guardedBy(condition, before);
    const converted = must(m).module;
    const [first] = scenario;
    if (first === undefined) throw new Error("手順がありません");
    const maps: readonly Value[] = [
      { kind: "map", entries: [] },
      { kind: "map", entries: [["b1", { kind: "map", entries: [] }]] },
      { kind: "map", entries: [["b1", { kind: "map", entries: [["a1", 0]] }]] },
    ];
    const args = maps.map((map): readonly Value[] => [
      { kind: "record", fields: { ...fieldsOf(first.args[0]), sessions: map } },
      { kind: "record", fields: { browser: "b1", account: "a1" } },
    ]);
    expect(args.map((x) => viaFunction(converted, "probeAction", x).state)).toEqual(args.map((x) => viaAction(m, "probeAction", x).state));
  });
});

describe("確認済みのキーで状態の Map を引くアクション", () => {
  type Terms = { readonly has: X<BoolD>; readonly listed: X<BoolD>; readonly own: X<BoolD>; readonly other: X<BoolD> };
  type Picked = "browserIds" | "keys().exclude" | "keys().union";
  const guardedInTurn = (conditions: (terms: Terms) => readonly X<BoolD>[], picked: Picked = "browserIds"): Module => {
    const browsers = {
      browserIds,
      "keys().exclude": sessions.keys().exclude(setLit(BrowserId, BrowserId.lit("b2"))),
      "keys().union": sessions.keys().union(browserIds),
    }[picked];
    return probed(action("probeAction", "確認用の操作", pick("browser", browsers, (browser) => pick("account", accountIds, (account) =>
      steps(
        ...conditions({
          has: sessions.has(browser),
          listed: sessions.at(browser).has(account),
          own: account.eq(AccountId.lit("a1")),
          other: account.eq(AccountId.lit("a2")),
        }).map(guard),
        assign(clock, clock.add(int(1))),
      )))));
  };

  it.each<readonly [string, (terms: Terms) => readonly X<BoolD>[], Picked]>([
    ["同じ条件の左の項で確かめた", ({ has, listed, other }) => [has.and(other.or(listed))], "browserIds"],
    ["先の前提条件の and の左の項で確かめた", ({ has, listed, own, other }) => [has.and(own), other.or(listed)], "browserIds"],
    ["先の前提条件の and の右の項で確かめた", ({ has, listed, own, other }) => [own.and(has), other.or(listed)], "browserIds"],
    ["keys().exclude から選んだ", ({ listed, other }) => [other.or(listed)], "keys().exclude"],
    ["絞り込む一覧の中で引いた", ({ listed }) => [listFilter(listLit(boolT, listed), "held", (held) => held).eq(listLit(boolT, bool(true)))], "browserIds"],
  ])("%s キーは、引けて、アクションと同じ次の状態になる", (_label, conditions, picked) => {
    const m = guardedInTurn(conditions, picked);
    const converted = must(m).module;
    const [first] = scenario;
    if (first === undefined) throw new Error("手順がありません");
    const maps: readonly Value[] = [
      { kind: "map", entries: [] },
      { kind: "map", entries: [["b1", { kind: "map", entries: [] }]] },
      { kind: "map", entries: [["b1", { kind: "map", entries: [["a1", 0]] }]] },
    ];
    const args = maps.flatMap((map) => ["a1", "a2"].map((account): readonly Value[] => [
      { kind: "record", fields: { ...fieldsOf(first.args[0]), sessions: map } },
      { kind: "record", fields: { browser: "b1", account } },
    ]));
    const results = args.map((x) => viaFunction(converted, "probeAction", x));
    expect(results.map((r) => r.state)).toEqual(args.map((x) => viaAction(m, "probeAction", x).state));
    expect(results.filter((r) => r.tag === "評価の失敗")).toEqual([]);
    expect(new Set(results.map((r) => r.tag))).toEqual(new Set(["Applied", "NotApplicable"]));
  });

  it.each<readonly [string, (terms: Terms) => readonly X<BoolD>[], Picked]>([
    ["右側の項でだけ確かめた", ({ has, listed, other }) => [other.or(listed).and(has)], "browserIds"],
    ["先の前提条件の or の項でだけ確かめた", ({ has, listed, other }) => [has.or(other), other.or(listed)], "browserIds"],
    ["keys().union から選んだ", ({ listed, other }) => [other.or(listed)], "keys().union"],
  ])("%s キーを引けば失敗する", (_label, conditions, picked) => {
    expect(reasonsOf(guardedInTurn(conditions, picked))).toContain("アクション probeAction: 評価されるとは限らない位置で sessions.at(browser) を引いています");
  });
});

describe("本体を持つ式の対象と、状態変数ではない Map を引くアクション", () => {
  type Element<S> = S extends X<SetD<infer E>> ? X<E> : never;
  type Browser = Element<typeof browserIds>;
  type Account = Element<typeof accountIds>;
  type Body = (browser: Browser, account: Account) => ActionBody;

  const probing = (body: Body): Module =>
    probed(action("probeAction", "確認用の操作", pick("browser", browserIds, (browser) => pick("account", accountIds, (account) => body(browser, account)))));
  const advance = assign(clock, clock.add(int(1)));
  const requiring = (condition: (browser: Browser, account: Account) => X<BoolD>): Body =>
    (browser, account) => steps(guard(condition(browser, account)), advance);

  type Map2 = Readonly<Record<string, Readonly<Record<string, number>>>>;
  const mapValue = (entries: readonly (readonly [string, Value])[]): Value => ({ kind: "map", entries });
  const sessionsValue = (sessionsOf: Map2): Value =>
    mapValue(Object.entries(sessionsOf).map(([browser, accounts]) => [browser, mapValue(Object.entries(accounts))]));
  const [firstStep] = scenario;
  if (firstStep === undefined) throw new Error("手順がありません");
  const stateWith = (sessionsOf: Map2): Value => ({ kind: "record", fields: { ...fieldsOf(firstStep.args[0]), sessions: sessionsValue(sessionsOf) } });
  const input: Value = { kind: "record", fields: { browser: "b1", account: "a1" } };
  const present: Map2 = { b1: { a1: 0 } };
  const contents: readonly Map2[] = [{}, { b1: {} }, present];

  const dir = path.join(checkOutDir, `typescript-lookups-${process.pid}`);
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
  let emittedCount = 0;

  const generatedProbe = async (m: Module, converted: Module) => {
    // 全アクションを生成すると時間がかかるため、確認用の操作に絞る
    const kept: readonly string[] = ["probeAction", ...implementationOptions.environment];
    const r = emitTypeScript({ ...m, actions: m.actions.filter((a) => kept.includes(a.name)) }, { ...implementationOptions, configurable: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    emittedCount += 1;
    const target = path.join(dir, String(emittedCount));
    fs.mkdirSync(target, { recursive: true });
    fs.copyFileSync(typescriptRuntime, path.join(target, "runtime.ts"));
    fs.writeFileSync(path.join(target, "session.ts"), r.value.source);
    const rt: typeof Runtime = await import(pathToFileURL(path.join(target, "runtime.ts")).href);
    const module = await import(pathToFileURL(path.join(target, "session.ts")).href);
    const probe = module.create(adaptExterns(converted, rt, referenceExterns), module.modelConfig).probeAction;
    const converting = (ty: string, v: Value): object => toTypeScript(converted, rt, Ty.named(ty as Parameters<typeof Ty.named>[0]), v) as object;
    const run = (state: object, params: Value = input): string => probe(state, converting("ProbeActionInput", params)).kind;
    const state = (v: Value): object => converting(must(m).stateType, v);
    return { rt, run, state };
  };

  const expectSameAsAction = async (m: Module, args: readonly (readonly Value[])[]): Promise<readonly string[]> => {
    const converted = must(m).module;
    const results = args.map((x) => viaFunction(converted, "probeAction", x));
    expect(results).toEqual(args.map((x) => viaAction(m, "probeAction", x)));
    const { run, state } = await generatedProbe(m, converted);
    const tags = results.map((r) => r.tag);
    expect(args.map(([s = false, params]) => run(state(s), params))).toEqual(tags);
    return tags;
  };
  const both = new Set(["Applied", "NotApplicable"]);

  const yesBody = () => bool(true);
  const accountsOf = (browser: Browser) => sessions.at(browser).keys();
  const onState: readonly (readonly [string, Body])[] = [
    ["exists の対象", requiring((browser) => accountsOf(browser).exists("x", yesBody))],
    ["forall の対象", requiring((browser) => accountsOf(browser).forall("x", () => bool(false)))],
    ["filter の対象", requiring((browser) => accountsOf(browser).filter("x", yesBody).size().ge(int(0)))],
    ["map の対象", requiring((browser) => accountsOf(browser).map("x", (x) => x).size().ge(int(0)))],
    ["mapBy の対象", requiring((browser) => accountsOf(browser).mapBy("x", () => int(0)).keys().size().ge(int(0)))],
    ["fold の対象", requiring((browser) => accountsOf(browser).fold(int(0), "acc", "x", (acc) => acc).ge(int(0)))],
    ["fold の初期値", requiring((browser) => setLit(intT, int(1)).fold(accountsOf(browser).size(), "acc", "x", (acc) => acc).ge(int(0)))],
    ["listFold の対象", requiring((browser) => listLit(intT, accountsOf(browser).size()).listFold(int(0), "acc", "x", (acc, x) => acc.add(x)).ge(int(0)))],
    ["listFold の初期値", requiring((browser) => listLit(intT, int(1)).listFold(accountsOf(browser).size(), "acc", "x", (acc) => acc).ge(int(0)))],
    ["if の条件", requiring((browser, account) => ifElse(sessions.at(browser).has(account), bool(true), bool(true)))],
    ["match の対象", requiring((browser, account) =>
      matchOption(some(sessions.at(browser).has(account)), { Some: arm("held", yesBody), None: () => bool(false) }))],
    ["let の値", requiring((browser) => letIn("held", accountsOf(browser), (held) => held.size().ge(int(0))))],
    ["代入の値の中の fold の対象", (browser) => steps(assign(clock, accountsOf(browser).fold(clock.add(int(1)), "acc", "x", (acc) => acc)))],
    ["入れ子の Map", requiring((browser, account) => sessions.at(browser).at(account).ge(int(0)))],
    ["mapPut の結果の Map", requiring((browser) => sessions.put(BrowserId.lit("b2"), mapLit(AccountId, intT, [])).at(browser).keys().size().ge(int(0)))],
    ["bind した Map", (browser) => bind("table", sessions, (table) => steps(guard(table.at(browser).keys().size().ge(int(0))), advance))],
    ["pick の選択元", (browser) => pick("chosen", accountsOf(browser), () => steps(advance))],
  ];
  const argsFor = (label: string): Value => (label === "pick の選択元" ? { kind: "record", fields: { browser: "b1", account: "a1", chosen: "a1" } } : input);

  it.each(onState)("%s でキーが無ければ、評価器と同じく適用せず、キーがあれば同じ次の状態になる", async (label, body) => {
    expect(new Set(await expectSameAsAction(probing(body), contents.map((x) => [stateWith(x), argsFor(label)])))).toEqual(both);
  });

  it("定数の Map に無いキーを引いても、評価器と同じく適用しない", async () => {
    const m = probing(requiring((browser) => mapLit(BrowserId, intT, [[BrowserId.lit("b1"), int(0)]]).at(browser).ge(int(0))));
    const args = ["b1", "b2"].map((browser): readonly Value[] => [stateWith(present), { kind: "record", fields: { browser, account: "a1" } }]);
    expect(new Set(await expectSameAsAction(m, args))).toEqual(both);
  });

  it.each(onState)("%s は、読み込んでいないキーを無いとは答えない", async (label, body) => {
    const m = probing(body);
    const { rt, run, state } = await generatedProbe(m, must(m).module);
    const full = state(stateWith(present));
    const loaded = (sessionsOf: object): string => run({ ...full, sessions: sessionsOf }, argsFor(label));
    expect(() => loaded(rt.ValueMap.partial("sessions", [], []))).toThrow(rt.NotLoaded);
    expect(loaded(rt.ValueMap.partial("sessions", [], ["b1"]))).toBe("NotApplicable");
    const inner = (absent: readonly string[]) => rt.ValueMap.of(["b1", rt.ValueMap.partial("accounts", [], absent)]);
    if (label === "入れ子の Map") {
      expect(() => loaded(inner([]))).toThrow(rt.NotLoaded);
      expect(loaded(inner(["a1"]))).toBe("NotApplicable");
    }
  });

  const [A, N] = ["Applied", "NotApplicable"];
  const listedIn = (browser: Browser, account: Account) => sessions.at(browser).has(account);
  const emptySessions = mapLit(AccountId, intT, []);
  it.each<readonly [string, (browser: Browser, account: Account) => X<BoolD>, readonly (string | undefined)[]]>([
    ["if の条件の and の右辺", (browser, account) => ifElse(sessions.has(browser).and(listedIn(browser, account)), bool(true), bool(false)), [N, N, A]],
    ["左辺が偽のときだけ引かない or の右辺", (browser, account) => sessions.has(browser).not().or(listedIn(browser, account)), [A, N, A]],
    ["implies の右辺", (browser, account) => sessions.has(browser).implies(listedIn(browser, account)), [A, N, A]],
    ["exists の対象の中の and の右辺", (browser, account) =>
      setLit(boolT, sessions.has(browser).and(listedIn(browser, account))).exists("held", (held) => held), [N, N, A]],
    ["or の右辺の put した Map", (browser, account) =>
      account.eq(AccountId.lit("a2")).or(sessions.put(browser, emptySessions).at(browser).keys().size().ge(int(0))), [A, A, A]],
    ["or の右辺の定数の Map", (_browser, account) =>
      account.eq(AccountId.lit("a2")).or(mapLit(BrowserId, intT, [[BrowserId.lit("b1"), int(0)]]).at(BrowserId.lit("b1")).ge(int(0))), [A, A, A]],
    ["or の右辺の mapBy した Map", (browser, account) => sessions.has(browser).and(listedIn(browser, account)).not().or(
      sessions.at(browser).keys().mapBy("x", () => int(0)).at(account).ge(int(0))), [A, A, A]],
    ["put した入れ子の Map", (browser, account) => sessions.at(browser).put(account, int(0)).at(account).ge(int(0)), [N, A, A]],
    ["条件の and の右辺の入れ子の Map", (browser, account) => sessions.has(browser).and(sessions.at(browser).at(account).ge(int(0))), [N, N, A]],
  ])("%s は生成でき、キーの有無によらず評価器と同じ結果になる", async (_label, condition, expected) => {
    expect(await expectSameAsAction(probing(requiring(condition)), contents.map((x) => [stateWith(x), input]))).toEqual(expected);
  });

  it("腕の束縛が外側と同じ名前でも、内側のキーを確かめる", async () => {
    const m = probing((browser) => steps(stepMatchOption(some(AccountId.lit("a1")), {
      Some: arm("held", (held) => [guard(listedIn(browser, held)), stepMatchOption(some(AccountId.lit("a2")), {
        Some: arm("held", (held) => [guard(sessions.at(browser).at(held).ge(int(0))), advance]),
        None: () => [],
      })]),
      None: () => [],
    })));
    const args = [present, { b1: { a1: 0, a2: 0 } }].map((x): readonly Value[] => [stateWith(x), input]);
    expect(await expectSameAsAction(m, args)).toEqual([N, A]);
  });

  it("match の Err の腕の中でキーが無ければ、直前の失敗理由で拒否する", () => {
    const m = probing((browser) => steps(stepMatchResult(err(intT, int(7)), {
      Ok: arm("value", () => []),
      Err: arm("reason", () => [guard(accountsOf(browser).exists("x", yesBody)), advance]),
    })));
    const converted = must(m).module;
    const args = contents.map((x): readonly Value[] => [stateWith(x), input]);
    const results = args.map((x) => viaFunction(converted, "probeAction", x));
    expect(results).toEqual(args.map((x) => viaAction(m, "probeAction", x)));
    expect(results.map((r) => r.tag)).toEqual(["Refused", "Refused", "AppliedWithError"]);
  });

  it.each<readonly [string, Body, string, string]>([
    ["or の右辺の exists の対象", requiring((browser) => sessions.has(browser).or(accountsOf(browser).exists("x", yesBody))),
      "sessions.at(browser)", "手順 1 の require の条件"],
    ["implies の右辺の if の条件", (browser, account) => steps(advance, assign(clock, ifElse(
      ifElse(sessions.has(browser).not().implies(sessions.at(browser).has(account)), bool(true), bool(false)), clock, clock))),
      "sessions.at(browser)", "手順 2 の clock への代入の値"],
    ["and の右辺の入れ子の Map", (browser, account) => bind("listed", sessions.has(browser).and(sessions.at(browser).at(account).ge(int(0))),
      (listed) => steps(assign(clock, ifElse(listed, clock, clock)))),
      "sessions.at(browser).at(account)", "bind listed の値"],
    ["pick の選択元の and の右辺", (browser, account) => pick("chosen", ifElse(sessions.has(browser).not().and(sessions.at(browser).has(account)), accountIds, accountIds),
      () => steps(advance)),
      "sessions.at(browser)", "入力 chosen の選択元"],
    ["match の対象の or の右辺", requiring((browser, account) => matchOption(some(sessions.has(browser).or(sessions.at(browser).has(account))),
      { Some: arm("held", (held) => held), None: () => bool(false) })),
      "sessions.at(browser)", "手順 1 の require の条件"],
    ["別のキーを確かめた and の右辺", requiring((browser, account) =>
      ifElse(sessions.has(BrowserId.lit("b2")).and(sessions.at(browser).has(account)), bool(true), bool(false))),
      "sessions.at(browser)", "手順 1 の require の条件"],
    ["外側のキーだけを確かめた implies の右辺の入れ子の Map", requiring((browser, account) =>
      sessions.has(browser).implies(sessions.at(browser).at(account).ge(int(0)))),
      "sessions.at(browser).at(account)", "手順 1 の require の条件"],
    ["条件の前で引くキーの式の中の or の右辺", requiring((browser, account) => sessions.has(browser).not().or(
      mapLit(boolT, intT, [[bool(true), int(0)], [bool(false), int(0)]]).at(bool(false).or(sessions.at(browser).has(account))).ge(int(0))).not()),
      "sessions.at(browser)", "手順 1 の require の条件"],
  ])("%s は、式と参照を示して失敗する", (_label, body, reference, where) => {
    expect(reasonsOf(probing(body))).toContain(`アクション probeAction: 評価されるとは限らない位置で ${reference} を引いています。式は${where}です`);
  });
});

describe("検査のための定数を写像した集合から選ぶ入力", () => {
  const picking = <E>(from: X<SetD<E>>): string =>
    reasonsOf(probed(action("probeAction", "確認用の操作", pick("chosen", from, () => steps(assign(clock, clock.add(int(1))))))));
  const refused = "アクション probeAction: 入力 chosen の集合は、検査のための定数を写像しています";

  it("写像が値を制約すれば失敗する", () => {
    expect(picking(accountIds.map("v", (v) => Authentication.make({ account: v, at: int(0) })))).toContain(refused);
    expect(picking(accountIds.map("v", () => AccountId.lit("a1")))).toContain(refused);
    expect(picking(accountIds.map("v", () => AccountId.lit("a1")).union(accountIds))).toContain(refused);
  });

  it("None の入力を Some に写すと失敗する", () => {
    const [verifier] = verifierRepresentatives;
    const filled = verifierChoices.map("verifier", (x) =>
      matchOption(x, { Some: arm("value", (value) => some(s256Challenge.call(value))), None: () => some(s256Challenge.call(CodeVerifier.lit(verifier[1]))) }));
    expect(picking(filled)).toContain(refused);
  });

  it("S256 ではない計算を写像すれば失敗する", () => {
    expect(picking(codeValues.map("v", (v) => codeIdOf.call(v)))).toContain(refused);
  });

  it("S256 に決まった値を渡せば失敗する", () => {
    const [verifier] = verifierRepresentatives;
    expect(picking(accountIds.map("v", () => s256Challenge.call(CodeVerifier.lit(verifier[1]))))).toContain(refused);
  });

  it.each<readonly [string, Readonly<Record<string, string>>]>([
    ["base64url(ascii(base64url(v)))", { sha256: "std.ascii", asciiBytes: "std.base64url" }],
    ["内側が std.ascii ではない計算", { asciiBytes: "std.base64url" }],
    ["中央が std.sha256 ではない計算", { sha256: "std.ascii" }],
    ["外側が std.base64url ではない計算", { base64url: "std.digest" }],
  ])("型だけが S256 と合う %s を写像すれば失敗する", (_label, runtimes) => {
    const externs = sessionModule.externs.map((x) => ({ ...x, runtime: (runtimes[x.name] ?? x.runtime) as typeof x.runtime }));
    expect(reasonsOf({ ...sessionModule, externs })).toContain("アクション startRequestAction: 入力 challenge の集合は、検査のための定数を写像しています");
  });

  it.each([["TypeScript", emitTypeScript], ["Go", emitGo], ["Java", emitJava], ["Rust", emitRust]] as const)("%s の生成は、確認できない写像で失敗する", (_language, emit) => {
    const probe = action("probeAction", "確認用の操作", pick("chosen", accountIds.map("v", () => AccountId.lit("a1")), () => steps(assign(clock, clock.add(int(1))))));
    const r = emit(probed(probe), implementationOptions);
    expect(r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n")).toContain(refused);
  });

  it("恒等写像と、code_verifier の有無を保って S256 を計算する写像は生成できる", () => {
    expect(reasonsOf(sessionModule)).toBe("");
    expect(picking(accountIds.map("v", (v) => v))).toBe("");
    expect(picking(verifierChoices.map("verifier", (verifier) => challengeOf(verifier)))).toBe("");
  });
});

describe("std.sha256 の結果の型の長さ", () => {
  const sized = (length: number | undefined): Module => ({
    ...sessionModule,
    types: sessionModule.types.map((t) => (t.name !== "Digest" || t.kind !== "bytes" ? t : { kind: t.kind, name: t.name, ...(length === undefined ? {} : { length }) })),
  });
  const refusal = "外部関数 sha256: std.sha256 の結果は32バイトですが、型 Digest の長さは 16 バイトです";
  const emitters = [["TypeScript", emitTypeScript], ["Go", emitGo], ["Java", emitJava], ["Rust", emitRust]] as const;

  it.each(emitters)("32バイトではない型を宣言すると、%s の生成が失敗する", (_language, emit) => {
    const r = emit(sized(16), implementationOptions);
    expect(r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n")).toContain(refusal);
  });

  it("写像した入力が無いモデルでも失敗する", () => {
    const m = sized(16);
    expect(reasonsOf({ ...m, actions: m.actions.filter((a) => a.name !== "startRequestAction") })).toContain(refusal);
  });

  it.each(emitters)("長さを指定しない型は、%s の生成に成功する", (_language, emit) => {
    expect(emit(sized(undefined), implementationOptions).ok).toBe(true);
  });
});
