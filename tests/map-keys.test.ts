import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { AccountId, ClientId, Consent, LoginTarget, Refusal, RegistrationSource, ScopeToken } from "../models/session/types.ts";
import { accounts } from "../models/session/world.ts";
import { check } from "../src/check/check.ts";
import {
  action, bind, bool, constant, fn1, guard, ifElse, int, intT, invariant, mapLit, none, optionOf, pick, reach, respond, setLit, some, steps,
  withoutResponse,
} from "../src/dsl/core.ts";
import type { T, X } from "../src/dsl/core.ts";
import type { ActionStep, Expr, Module } from "../src/ir/ir.ts";
import { testConstraint } from "./fixtures/provenance.ts";

const prefix = "Map のリテラルのキーが重複するおそれがあります";
const reported = (m: Module): readonly { readonly location: string; readonly message: string }[] => {
  const r = check(m);
  return r.ok ? [] : r.error.filter((e) => e.message.startsWith(prefix));
};

type AccountX = ReturnType<typeof AccountId.lit>;
const a1 = AccountId.lit("a1");
const a2 = AccountId.lit("a2");
const optionalAccount = optionOf(AccountId);
const dup = (key: AccountX) => mapLit(AccountId, intT, [[key, int(1)], [a1, int(2)]]);
const twice = mapLit(AccountId, intT, [[a1, int(1)], [a1, int(2)]]);
const picked = setLit(AccountId, a1, a2);

const probeFn = <R>(body: (k: AccountX) => X<R>, ret: T<R>): Module => ({
  ...sessionModule,
  fns: [...sessionModule.fns, fn1({ name: "probeLookup", summary: "確認用" }, ["k", AccountId], ret, body).def],
});
const probeAction = (body: Parameters<typeof action>[2]): Module => ({
  ...sessionModule,
  actions: [...sessionModule.actions, action("probeAction", "確認用の操作", body)],
});

const required: ActionStep = { kind: "require", cond: twice.at(a1).gt(int(0)).expr };
const appended = <S extends { readonly steps: readonly ActionStep[] }>(items: readonly S[] | undefined): readonly S[] =>
  (items ?? []).map((x, i) => (i === 0 ? { ...x, steps: [required, ...x.steps] } : x));
const firstName = (items: readonly { readonly name: string }[] | undefined): string => items?.[0]?.name ?? "";

const replaced = (value: Expr): Module => ({
  ...sessionModule,
  init: { ...sessionModule.init, assigns: sessionModule.init.assigns.map((a) => (a.variable === "clock" ? { ...a, value } : a)) },
});

describe("キーが重複しうる Map のリテラル", () => {
  it.each<readonly [string, Module, string]>([
    ["純粋関数", probeFn((k) => dup(k).at(k), intT), "関数 probeLookup"],
    ["同じ定数のキーを2つ持つ純粋関数", probeFn(() => twice.at(a1), intT), "関数 probeLookup"],
    ["アクションのステップ", probeAction(pick("k", picked, (k) => withoutResponse("確認用", steps(guard(dup(k).at(k).gt(int(0))))))), "アクション probeAction"],
    ["アクションの束縛", probeAction(pick("k", picked, (k) => bind("found", dup(k).at(k), () => withoutResponse("確認用", steps(guard(bool(true))))))), "アクション probeAction"],
    ["has で確かめてから引く応答の式", probeAction(pick("k", picked, (k) =>
      respond(intT, ["refusal", Refusal], "applied", () => ifElse(dup(k).has(k), dup(k).at(k), int(0)), steps(guard(bool(true)))))), "アクション probeAction"],
    ["不変条件", { ...sessionModule, invariants: [...sessionModule.invariants, invariant("probeInvariant", testConstraint("probe"), accounts.forall("k", (k) => dup(k).has(k)))] }, "不変条件 probeInvariant"],
    ["到達確認", { ...sessionModule, reaches: [...sessionModule.reaches, reach("probeReach", "確認用", accounts.exists("k", (k) => dup(k).has(k)))] }, "到達確認 probeReach"],
    ["定数", { ...sessionModule, consts: [...sessionModule.consts, constant("probeLimit", intT, twice.at(a1), testConstraint("probe")).def] }, "定数 probeLimit"],
    ["初期状態", replaced(twice.at(a1).expr), "init clock"],
    ["検査範囲の値", {
      ...sessionModule,
      scopes: sessionModule.scopes.map((s, i) => (i === 0 ? { ...s, values: s.values.map((v) => (v.name === "maxTime" ? { ...v, value: twice.at(a1).expr } : v)) } : s)),
    }, `検査範囲 ${firstName(sessionModule.scopes)} maxTime`],
    ["操作", { ...sessionModule, operations: appended(sessionModule.operations) }, `操作 ${firstName(sessionModule.operations)}`],
    ["登場人物のアクション", { ...sessionModule, actions: sessionModule.actions.map((a) => (a.name === firstName(sessionModule.actorActions) ? { ...a, steps: [required, ...a.steps] } : a)) },
      `アクション ${firstName(sessionModule.actorActions)}`],
    ["露出", { ...sessionModule, actions: sessionModule.actions.map((a) => (a.name === firstName(sessionModule.exposures) ? { ...a, steps: [required, ...a.steps] } : a)) },
      `アクション ${firstName(sessionModule.exposures)}`],
    ["関数の抽象", { ...sessionModule, fnAbstractions: sessionModule.fnAbstractions.map((a, i) => (i === 0 ? { ...a, body: twice.at(a1).expr } : a)) },
      `関数の抽象 ${sessionModule.fnAbstractions[0]?.fn ?? ""}`],
    ["中身が同じレコードの定数", probeFn(() => {
      const consent = () => Consent.make({ account: a1, client: ClientId.lit("c1"), source: RegistrationSource.of("Preregistered"), scope: ScopeToken.lit("openid") });
      return mapLit(Consent, intT, [[consent(), int(1)], [consent(), int(2)]]).at(consent());
    }, intT), "関数 probeLookup"],
    ["中身が同じ構成子の定数", probeFn(() => mapLit(optionalAccount, intT, [[some(a1), int(1)], [some(a1), int(2)]]).at(some(a1)), intT), "関数 probeLookup"],
  ])("%sに書くと、モデルの検査が失敗する", (_label, m, location) => {
    expect(reported(m).map((e) => e.location)).toContain(location);
  });

  it("場所と、重複しうるキーの式と、put で順に加える書き方を示す", () => {
    expect(reported(probeFn((k) => dup(k).at(k), intT))).toContainEqual(expect.objectContaining({
      location: "関数 probeLookup",
      message: `${prefix}。重複しうるキーの式: k、a1。空の Map に put で順に加えてください: mapLit(キーの型, 値の型, []).put(k, 1).put(a1, 2)。put は、同じキーを加えると後の値で上書きします`,
    }));
  });

  it.each<readonly [string, X<unknown>]>([
    ["空", mapLit(AccountId, intT, [])],
    ["項目が1つ", mapLit(AccountId, intT, [[a1, int(1)]])],
    ["異なる定数だけ", mapLit(AccountId, intT, [[a1, int(1)], [a2, int(2)]])],
    ["異なるレコードの定数だけ", mapLit(Consent, intT, ["c1", "c2"].map((client) =>
      [Consent.make({ account: a1, client: ClientId.lit(client), source: RegistrationSource.of("Preregistered"), scope: ScopeToken.lit("openid") }), int(1)] as const))],
  ])("%sの mapLit は、モデルの検査を通る", (_label, map) => {
    expect(reported({ ...sessionModule, invariants: [...sessionModule.invariants, invariant("probeInvariant", testConstraint("probe"), map.eq(map))] })).toEqual([]);
  });

  it.each<readonly [string, X<unknown>]>([
    ["Option", mapLit(optionalAccount, intT, [[some(a1), int(1)], [some(a2), int(2)], [none(AccountId), int(3)]])],
    ["直和型", mapLit(LoginTarget, intT, [[LoginTarget.of("Required", a1), int(1)], [LoginTarget.of("Suggested", a1), int(2)], [LoginTarget.of("AnyAccount"), int(3)]])],
  ])("%sの構成子の定数は、中身が異なれば通る", (_label, map) => {
    expect(reported({ ...sessionModule, invariants: [...sessionModule.invariants, invariant("probeInvariant", testConstraint("probe"), map.eq(map))] })).toEqual([]);
  });

  it("入力のキーを持つ項目1つの mapLit は通る", () => {
    expect(reported(probeFn((k) => mapLit(AccountId, intT, [[k, int(1)]]).at(k), intT))).toEqual([]);
  });
});
