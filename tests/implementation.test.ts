import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { evaluateExpr, evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { ActionDef, ActionStep, Expr, Module } from "../src/ir/ir.ts";
import { scenarioOf } from "./support/scenario.ts";
import { generatorOf } from "./support/typescript.ts";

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
// 前提条件を満たさないか、評価が失敗すれば undefined を返す
const execute = (m: Module, a: ActionDef, state: Env, picks: Readonly<Record<string, Value>>): Env | undefined => {
  const choices = m.consts.filter((c) => c.role === "choice").map((c) => c.name as string);
  const evaluate = (e: Expr, env: Env): Value | undefined => {
    const r = evaluateExpr(m, referenceExterns, e, env);
    return r.ok ? r.value : undefined;
  };
  let env: Env = state;
  for (const b of a.binds) {
    if (b.kind === "let") {
      const v = evaluate(b.value, env);
      if (v === undefined) return undefined;
      env = new Map([...env, [b.name, v]]);
      continue;
    }
    const picked = picks[b.name];
    if (picked === undefined) throw new Error(`入力 ${b.name} がありません`);
    // 検査のために値を選ぶ集合は、選んだ値を必ず含むものとみなす
    if (b.from.kind !== "quantify") {
      const any: Value = { kind: "set", items: [picked] };
      const from = evaluate(b.from, new Map([...env, ...choices.map((c): [string, Value] => [c, any])]));
      if (from === undefined || typeof from !== "object" || !("kind" in from) || from.kind !== "set") return undefined;
      if (!from.items.some((x) => key(x) === key(picked))) return undefined;
    }
    env = new Map([...env, [b.name, picked]]);
  }
  const next = new Map(state);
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
      return run(branch.steps, branch.binder === undefined || v.payload === undefined ? scope : new Map([...scope, [branch.binder, v.payload]]));
    });
  return run(a.steps, env) ? next : undefined;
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
  lowered.operations.map((name, i) => {
    const g = generatorOf(lowered.module, 5000 + i);
    const { fn } = operation(name);
    const random = Array.from({ length: samples }, () => g.tuple(fn.params.map((p) => p.ty)));
    return [name as string, [...random, ...scenario.filter((s) => s.fn === name).map((s) => s.args)]] as const;
  }),
);

type Step = { readonly tag: string; readonly state: string; readonly error?: string };
const none = "変化なし";

const viaFunction = (m: Module, name: string, args: readonly Value[]): Step => {
  const r = evaluateFn(m, referenceExterns, name, args);
  if (!r.ok) return { tag: "評価の失敗", state: none };
  const v = r.value;
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant") throw new Error("構成子ではありません");
  const payload = v.payload ?? false;
  if (v.tag === "Applied") return { tag: v.tag, state: key(payload) };
  if (v.tag === "Refused") return { tag: v.tag, state: none, error: key(payload) };
  if (v.tag === "AppliedWithError") return { tag: v.tag, state: key(fieldsOf(payload)["state"] ?? false), error: key(fieldsOf(payload)["error"] ?? false) };
  return { tag: v.tag, state: none };
};

const viaAction = (m: Module, name: string, args: readonly Value[]): string => {
  const action = m.actions.find((a) => a.name === name);
  if (action === undefined) throw new Error(name);
  const next = execute(m, action, new Map(Object.entries(fieldsOf(args[0]))), args[1] === undefined ? {} : fieldsOf(args[1]));
  return next === undefined ? none : key({ kind: "record", fields: Object.fromEntries(next) });
};

describe("アクションから関数への変換", () => {
  it("時刻の経過と攻撃者のアクションだけを除き、すべてのアクションを変換する", () => {
    expect(lowered.environment).toEqual(["tick"]);
    expect([...lowered.operations, ...lowered.environment].sort()).toEqual(sessionModule.actions.filter((a) => a.attacker !== true).map((a) => a.name).sort());
    expect(lowered.stateVars).toEqual(["accounts", "sessions", "consents", "requests", "codes", "tokens", "clock", "settings"]);
  });

  it.each(lowered.operations)("%s は、アクションと同じ次の状態になる", (name) => {
    const steps = (inputs.get(name) ?? []).map((args) => viaFunction(lowered.module, name, args));
    expect(steps.map((s) => s.state)).toEqual((inputs.get(name) ?? []).map((args) => viaAction(sessionModule, name, args)));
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
