import { describe, expect, it } from "vitest";
import { check } from "../src/check/check.ts";
import type { CheckError, CheckErrorKind } from "../src/check/check.ts";
import {
  abstractFn1, action, actor, actorAction, actorVar, applies, assign, assignOwn, attackerAction, bind, bool, boolT, byDecision, choice, configRule, constant, constraint, defineRequirement, intT, invariant, mapLit, mapOf, unaddressed,
  defineDecision, defineString, expose, extern1, fn1, fn0, generated, guard, ifElse, initial, int, operation, pick, reach,
  reply, send, setLit, setOf, split, stateVar, steps,
} from "../src/dsl/core.ts";
import type { BoolD, ConstraintSpec, IdD, ModuleSpec, OperationHandle, PlainBody, SendBody, T, X } from "../src/dsl/core.ts";
import { Ident } from "../src/ir/name.ts";
import { auditScopes } from "../src/scope/audit.ts";
import type { Module, ScopeDef } from "../src/ir/ir.ts";
import { collectConstraints, constraintEntries } from "../src/ir/constraints.ts";
import { buildTrace } from "../src/trace/trace.ts";
import { testConstraint, testDocument, testRequirement } from "./fixtures/provenance.ts";
import {
  a1, AccountId, accountIds, attacker, browser, intruderLearnsNothing, leakCookie, leakingScope, leakReason, moduleWith, probe, register,
  s1, sealedScope, SessionId, sessionIds, sessions, shownIsKnown, spec, visit, whoami,
} from "./support/actors-model.ts";

const errorsOf = (m: Module): readonly CheckError[] => {
  const r = check(m);
  return r.ok ? [] : r.error;
};

const rejects = (m: Module, kind: CheckErrorKind, location: string, message: string): void => {
  const found = errorsOf(m);
  expect(
    found.some((e) => e.kind === kind && e.location === location && e.message.includes(message)),
    found.map((e) => `[${e.kind}] ${e.location}: ${e.message}`).join("\n"),
  ).toBe(true);
};

const withActorAction = (added: ReturnType<typeof actorAction>, extra: Partial<ModuleSpec> = {}): Module =>
  moduleWith({ actorActions: [visit, probe, added], ...extra });
const withExposure = (added: ReturnType<typeof expose>, extra: Partial<ModuleSpec> = {}): Module =>
  moduleWith({ exposures: [leakCookie, added], ...extra });
const nothing = () => [];

const Ticket = defineString("Ticket", { secret: true, charset: "ascii", constraint: testConstraint("ticket") });
const secretTypes = [AccountId, SessionId, Ticket];

describe("登場人物の正しい定義", () => {
  it("検査を通る", () => {
    expect(errorsOf(moduleWith())).toEqual([]);
  });
});

describe("登場人物は OP と他の登場人物の状態を読めない", () => {
  it("登場人物の束縛が OP の状態を読むと拒否する", () => {
    const bad = actorAction(browser, "peek", "OP の状態を読む", () => pick("sid", sessions.keys(), () => steps()));
    rejects(withActorAction(bad), "actorBoundary", "登場人物のアクション peek", "OP の状態変数 sessions を参照しています");
  });

  it("登場人物のステップが OP の状態を読むと拒否する", () => {
    const bad = actorAction(browser, "peek", "OP の状態を読む", () => steps(guard(sessions.has(s1))));
    rejects(withActorAction(bad), "actorBoundary", "登場人物のアクション peek", "OP の状態変数 sessions を参照しています");
  });

  it("要求の式が OP の状態を読むと拒否する", () => {
    const bad = actorAction(browser, "peek", "OP の状態を読む", () =>
      send(whoami, ifElse(sessions.has(s1), s1, s1), "found", nothing));
    rejects(withActorAction(bad), "actorBoundary", "登場人物のアクション peek", "OP の状態変数 sessions を参照しています");
  });

  it("受信のステップが OP の状態を読むと拒否する", () => {
    const bad = actorAction(browser, "peek", "OP の状態を読む", () =>
      send(whoami, s1, "found", () => [guard(sessions.has(s1))]));
    rejects(withActorAction(bad), "actorBoundary", "登場人物のアクション peek", "OP の状態変数 sessions を参照しています");
  });

  it("他の登場人物の状態を読むと拒否する", () => {
    const bad = actorAction(browser, "peek", "他の登場人物の状態を読む", () =>
      steps(guard(attacker.own.stolen.contains(s1))));
    rejects(withActorAction(bad), "actorBoundary", "登場人物のアクション peek", "登場人物 intruder の状態変数 intruderStolen を参照しています");
  });

  it("受信のステップが、操作の束縛を取り込むと拒否する", () => {
    let leaked = AccountId.lit("a1");
    const inner = operation("inner", SessionId, AccountId, (request) =>
      bind("hidden", sessions.at(request), (hidden) => {
        leaked = hidden;
        return reply(hidden);
      }));
    const bad = actorAction(browser, "peek", "操作の束縛を読む", () =>
      send(inner, s1, "found", () => [guard(leaked.eq(a1))]));
    rejects(withActorAction(bad, { operations: [whoami, inner] }), "actorBoundary", "登場人物のアクション peek", "名前 hidden は、この定義の束縛ではありません");
  });

  it("通常のアクションが登場人物の状態を読むと拒否する", () => {
    const bad = action("peek", "登場人物の状態を読む", steps(guard(browser.own.cookie.contains(s1))));
    rejects(moduleWith({ actions: [...spec.actions, bad] }), "actorBoundary", "アクション peek", "登場人物 browser の状態変数 browserCookie を参照しています");
  });

  it("通常のアクションに actor を付けると拒否する", () => {
    const name = Ident.parse("browser");
    if (!name.ok) throw new Error("名前が不正です");
    const tagged = { ...action("hidden", "実装に現れない", steps()), actor: name.value };
    rejects(moduleWith({ actions: [...spec.actions, tagged] }), "invalidActor", "アクション hidden", "登場人物の定義から展開したアクションではありません");
  });
});

describe("操作は OP の状態と要求だけを読む", () => {
  const sending = (op: typeof whoami): Module =>
    withActorAction(actorAction(browser, "call", "操作を呼ぶ", () => send(op, s1, "found", nothing)), { operations: [whoami, op] });

  it("登場人物の状態を読むと拒否する", () => {
    const bad = operation("bad", SessionId, AccountId, (request) => reply(a1, guard(browser.own.cookie.contains(request))));
    rejects(sending(bad), "actorBoundary", "操作 bad", "登場人物 browser の状態変数 browserCookie を参照しています");
  });

  it("登場人物の束縛を取り込むと拒否する", () => {
    let leaked = SessionId.lit("s1");
    const bad = actorAction(browser, "call", "束縛を操作に渡さずに読ませる", (own) =>
      pick("picked", own.cookie, (picked) => {
        leaked = picked;
        return steps();
      }));
    const leaking = operation("bad", SessionId, AccountId, () => reply(a1, guard(leaked.eq(s1))));
    rejects(withActorAction(bad, { operations: [whoami, leaking] }), "actorBoundary", "操作 bad", "名前 picked は、この定義の束縛ではありません");
  });

  it("どの登場人物も送らない操作も検査する", () => {
    const bad = operation("unused", SessionId, AccountId, (request) => reply(a1, guard(browser.own.cookie.contains(request))));
    rejects(moduleWith({ operations: [whoami, bad] }), "actorBoundary", "操作 unused", "登場人物 browser の状態変数 browserCookie を参照しています");
  });

  it("応答の型の誤りを、どの登場人物も送らない操作でも拒否する", () => {
    const bad = operation("unused", SessionId, AccountId, () => reply(a1));
    const broken = moduleWith({ operations: [whoami, { def: { ...bad.def, reply: int(1).expr } }] });
    rejects(broken, "typeMismatch", "操作 unused", "応答の式の型が一致しません");
  });

  it("要求の式の型の誤りを拒否する", () => {
    const bad = actorAction(browser, "call", "誤った型を送る", () => send(whoami, s1, "found", nothing));
    const exchange = bad.exchange;
    if (exchange === undefined) throw new Error("やり取りがありません");
    const broken = withActorAction({ ...bad, exchange: { ...exchange, request: a1.expr } });
    rejects(broken, "typeMismatch", "登場人物のアクション call", "要求の式の型が一致しません");
  });
});

describe("代入先", () => {
  it("登場人物が OP の状態に代入すると拒否する", () => {
    const bad = actorAction(browser, "write", "OP の状態を書く", () => steps(assign(sessions, sessions)));
    rejects(withActorAction(bad), "actorBoundary", "登場人物のアクション write", "状態変数 sessions に代入できません");
  });

  it("登場人物が他の登場人物の状態に代入すると拒否する", () => {
    const bad = actorAction(browser, "write", "他の状態を書く", () => steps(assignOwn(attacker.own.stolen, setLit(SessionId))));
    rejects(withActorAction(bad), "actorBoundary", "登場人物のアクション write", "状態変数 intruderStolen に代入できません");
  });

  it("操作が登場人物の状態に代入すると拒否する", () => {
    const bad = operation("bad", SessionId, AccountId, () => reply(a1, assignOwn(browser.own.cookie, setLit(SessionId))));
    rejects(moduleWith({ operations: [whoami, bad] }), "actorBoundary", "操作 bad", "状態変数 browserCookie に代入できません");
  });

  it("通常のアクションが登場人物の状態に代入すると拒否する", () => {
    const bad = action("write", "登場人物の状態を書く", steps(assignOwn(browser.own.cookie, setLit(SessionId))));
    rejects(moduleWith({ actions: [...spec.actions, bad] }), "actorBoundary", "アクション write", "状態変数 browserCookie に代入できません");
  });
});

describe("攻撃者の知識", () => {
  const forge = (name: string, body: (own: typeof attacker.own) => PlainBody | SendBody) => actorAction(attacker, name, "値を作る", body);
  const at = "登場人物のアクション forge";

  it("innate に無い検査用の定数を拒否する", () => {
    const bad = forge("forge", () => pick("sid", sessionIds, () => steps()));
    rejects(withActorAction(bad), "forgedValue", at, "検査用の定数 sessionIds は innate にありません");
  });

  it("関数を経由して innate に無い検査用の定数に到達すると拒否する", () => {
    const known = fn1({ name: "known", summary: "知っているか" }, ["sid", SessionId], setOf(SessionId), () => sessionIds);
    const bad = forge("forge", () => pick("sid", known.call(s1), () => steps()));
    rejects(withActorAction(bad, { fns: [known] }), "forgedValue", at, "検査用の定数 sessionIds は innate にありません");
  });

  it("識別子のリテラルを直接書くと拒否する", () => {
    const bad = forge("forge", () => send(whoami, s1, "found", nothing));
    rejects(withActorAction(bad), "forgedValue", at, "型 SessionId の値を直接書いています");
  });

  it("秘密のリテラルを直接書くと拒否する", () => {
    const bad = forge("forge", () => steps(guard(Ticket.lit("t1").eq(Ticket.lit("t1")))));
    rejects(withActorAction(bad, { types: secretTypes }), "forgedValue", at, "型 Ticket の値を直接書いています");
  });

  it("秘密の型の代表値の集合を拒否する", () => {
    const bad = forge("forge", () => pick("ticket", Ticket.representatives(), () => steps()));
    rejects(withActorAction(bad, { types: secretTypes }), "forgedValue", at, "型 Ticket の値を直接書いています");
  });

  it("秘密の型への分割を拒否する", () => {
    const Text = defineString("Text", { charset: "ascii", constraint: testConstraint("text") });
    const bad = forge("forge", () => steps(guard(split(Text.lit("t1"), ".", Ticket).listFold(bool(false), "acc", "part", (acc) => acc).eq(bool(false)))));
    rejects(withActorAction(bad, { types: [...secretTypes, Text] }), "forgedValue", at, "型 Ticket の値を直接書いています");
  });

  it("引数に依らない値を返す関数を拒否する", () => {
    const stolen = fn0({ name: "stolenId", summary: "識別子を作る" }, SessionId, () => s1);
    const bad = forge("forge", () => send(whoami, stolen.call(), "found", nothing));
    rejects(withActorAction(bad, { fns: [stolen] }), "forgedValue", at, "関数 stolenId が型 SessionId の値をリテラルで作ります");
  });

  const a1Of = () => a1;
  const derive = <D>(name: string, t: T<D>) =>
    extern1(
      { name: `${name}Raw`, summary: "計算する", runtime: "std.derive", constraint: testConstraint(`${name}Raw`) },
      ["sid", SessionId],
      t,
    );

  const table = (name: string) => {
    const raw = derive(name, AccountId);
    const f = fn1({ name, summary: "対応表" }, ["sid", SessionId], AccountId, (sid) => raw.call(sid));
    return { raw, f, abstraction: abstractFn1(f, ["抽象"], testConstraint(name), () => a1) };
  };
  const using = (name: string, computes: readonly { readonly name: Ident }[]) =>
    actor(name, { kind: "attacker", vars: { seen: actorVar(`${name}Seen`, setOf(SessionId)) }, innate: [], computes });
  const calling = (owner: ReturnType<typeof using>, call: (sid: X<IdD<"SessionId">>) => X<BoolD>, fns: Partial<ModuleSpec>): Module =>
    moduleWith({
      actors: [browser, attacker, owner],
      actorActions: [visit, probe, actorAction(owner, "forge", "計算する", (own) => pick("sid", own.seen, (sid) => steps(guard(call(sid)))))],
      init: steps(...spec.init.steps, initial(owner.own.seen, setLit(SessionId))),
      ...fns,
    });
  const demand = "攻撃者が使う場合は、computes に idOf を挙げる必要があります";

  it("抽象が識別子を返す関数は、computes に無ければ拒否する", () => {
    const { raw, f, abstraction } = table("idOf");
    const m = calling(using("caller", []), (sid) => f.call(sid).eq(a1Of()), { externs: [raw], fns: [f], fnAbstractions: [abstraction] });
    rejects(m, "forgedValue", at, demand);
  });

  it("computes に挙げた関数は使える", () => {
    const { raw, f, abstraction } = table("idOf");
    const m = calling(using("caller", [f]), (sid) => f.call(sid).eq(f.call(sid)), { externs: [raw], fns: [f], fnAbstractions: [abstraction] });
    expect(errorsOf(m)).toEqual([]);
  });

  it("別の関数を経由して呼んでも、computes に無ければ拒否する", () => {
    const { raw, f, abstraction } = table("idOf");
    const wrapper = fn1({ name: "wrapped", summary: "包む" }, ["sid", SessionId], AccountId, (sid) => f.call(sid));
    const fns = { externs: [raw], fns: [f, wrapper], fnAbstractions: [abstraction] };
    const call = (sid: X<IdD<"SessionId">>) => wrapper.call(sid).eq(wrapper.call(sid));
    rejects(calling(using("caller", []), call, fns), "forgedValue", at, demand);
    expect(errorsOf(calling(using("caller", [f]), call, fns))).toEqual([]);
  });

  it("抽象ではない関数のリテラルは、computes に挙げても拒否する", () => {
    const made = fn1({ name: "made", summary: "識別子を作る" }, ["sid", SessionId], AccountId, () => a1);
    const call = (sid: X<IdD<"SessionId">>) => made.call(sid).eq(made.call(sid));
    rejects(calling(using("caller", [made]), call, { fns: [made] }), "forgedValue", at, "関数 made が型 AccountId の値をリテラルで作ります");
  });

  it("computes に無い関数の名前を拒否する", () => {
    const missing = fn0({ name: "missing", summary: "無い" }, boolT, () => bool(true));
    rejects(calling(using("caller", [missing]), () => bool(true), {}), "undefinedReference", "登場人物 caller", "computes の関数 missing がありません");
  });

  it("識別子のリテラルを持つ定数は、innate に無ければ拒否する", () => {
    const target = constant("targetSession", SessionId, s1, testConstraint("targetSession"));
    const bad = forge("forge", () => send(whoami, target, "found", nothing));
    rejects(withActorAction(bad, { consts: [...spec.consts, target] }), "forgedValue", at, "定数 targetSession は型 SessionId の値を持つため、innate に挙げる必要があります");
  });

  it("露出の先が攻撃者なら、リテラルを拒否する", () => {
    const bad = expose("forgeExposure", browser, attacker, testConstraint("forgeExposure"), (_source, destination) =>
      steps(assignOwn(destination.stolen, setLit(SessionId, s1))));
    rejects(withExposure(bad), "forgedValue", "露出 forgeExposure", "型 SessionId の値を直接書いています");
  });

  it("攻撃者の初期状態のリテラルを拒否する", () => {
    const broken = moduleWith({
      init: steps(...spec.init.steps.slice(0, 3), initial(attacker.own.stolen, setLit(SessionId, s1)), ...spec.init.steps.slice(4)),
    });
    rejects(broken, "forgedValue", "init intruderStolen", "型 SessionId の値を直接書いています");
  });

  it("攻撃者の初期状態が innate に無い定数を読むと拒否する", () => {
    const broken = moduleWith({
      init: steps(...spec.init.steps.slice(0, 3), initial(attacker.own.stolen, sessionIds), ...spec.init.steps.slice(4)),
    });
    rejects(broken, "forgedValue", "init intruderStolen", "検査用の定数 sessionIds は innate にありません");
  });

  it("攻撃者でない登場人物はリテラルを書ける", () => {
    const fine = actorAction(browser, "literal", "リテラルを送る", () => send(whoami, s1, "found", nothing));
    expect(errorsOf(withActorAction(fine))).toEqual([]);
  });
});

describe("generated は操作だけに許す", () => {
  it("操作では使える", () => {
    const issue = operation("issue", SessionId, SessionId, () => generated("fresh", sessionIds, (fresh) => reply(fresh)));
    const call = actorAction(browser, "call", "操作を呼ぶ", () => send(issue, s1, "issued", nothing));
    expect(errorsOf(withActorAction(call, { operations: [whoami, issue] }))).toEqual([]);
  });

  it("登場人物のアクションでは拒否する", () => {
    const bad = actorAction(browser, "make", "値を作る", () => generated("fresh", sessionIds, () => steps()));
    rejects(withActorAction(bad), "invalidActor", "登場人物のアクション make", "generated は操作だけで使えます");
  });

  it("露出では拒否する", () => {
    const bad = expose("make", browser, attacker, testConstraint("make"), () => generated("fresh", sessionIds, () => steps()));
    rejects(withExposure(bad), "invalidActor", "露出 make", "generated は操作だけで使えます");
  });
});

describe("露出", () => {
  it("OP の状態を読むと拒否する", () => {
    const bad = expose("bad", browser, attacker, testConstraint("bad"), () => steps(guard(sessions.has(s1))));
    rejects(withExposure(bad), "actorBoundary", "露出 bad", "OP の状態変数 sessions を参照しています");
  });

  it("元の登場人物の状態に代入すると拒否する", () => {
    const bad = expose("bad", browser, attacker, testConstraint("bad"), (source) => steps(assignOwn(source.cookie, source.cookie)));
    rejects(withExposure(bad), "actorBoundary", "露出 bad", "状態変数 browserCookie に代入できません");
  });

  it("元と先が同じだと拒否する", () => {
    const bad = expose("bad", browser, browser, testConstraint("bad"), () => steps());
    rejects(withExposure(bad), "invalidActor", "露出 bad", "元と先は、別の登場人物にしてください");
  });

  it("根拠の要求が宣言されていなければ拒否する", () => {
    const missing = defineDecision({ id: "test/missing/decision", title: "未宣言", reason: "試験" });
    const bad = expose("bad", browser, attacker, { id: "test/bad", title: "根拠が無い", basis: [byDecision(missing)] }, () => steps());
    rejects(withExposure(bad), "undefinedReference", "制約 test/bad (露出 bad)", "設計判断 test/missing/decision が宣言されていません");
  });
});

describe("構造", () => {
  it("束縛名が、登場人物と操作で重なると拒否する", () => {
    const op = operation("bad", SessionId, AccountId, () => bind("same", a1, (same) => reply(same)));
    const call = actorAction(browser, "call", "操作を呼ぶ", (own) => pick("same", own.cookie, (same) => send(op, same, "found", nothing)));
    rejects(withActorAction(call, { operations: [whoami, op] }), "duplicateName", "登場人物のアクション call", "束縛した名前 same が、登場人物の束縛と操作の束縛で重なっています");
  });

  it("束縛名が、登場人物と要求の束縛で重なると拒否する", () => {
    const call = actorAction(browser, "call", "操作を呼ぶ", (own) => pick("request", own.cookie, (sid) => send(whoami, sid, "found", nothing)));
    rejects(withActorAction(call), "duplicateName", "登場人物のアクション call", "束縛した名前 request が、登場人物の束縛と要求の束縛で重なっています");
  });

  it("束縛名が、登場人物と応答の束縛で重なると拒否する", () => {
    const call = actorAction(browser, "call", "操作を呼ぶ", (own) => pick("same", own.cookie, (sid) => send(whoami, sid, "same", nothing)));
    rejects(withActorAction(call), "duplicateName", "登場人物のアクション call", "束縛した名前 same が、登場人物の束縛と応答の束縛で重なっています");
  });

  it("モジュールに無い操作を拒否する", () => {
    rejects(moduleWith({ operations: [] }), "undefinedReference", "登場人物のアクション visit", "操作 whoami がモジュールにありません");
  });

  it("モジュールに無い登場人物を拒否する", () => {
    rejects(moduleWith({ actors: [browser] }), "undefinedReference", "登場人物のアクション probe", "登場人物 intruder がモジュールにありません");
    rejects(moduleWith({ actors: [browser] }), "undefinedReference", "露出 leakCookie", "登場人物 intruder がモジュールにありません");
  });

  it("1つの状態変数を複数の登場人物が所有すると拒否する", () => {
    const thief = actor("thief", { kind: "client", vars: { cookie: actorVar("browserCookie", setOf(SessionId)) }, innate: [] });
    rejects(moduleWith({ actors: [browser, attacker, thief] }), "duplicateName", "状態変数 browserCookie", "複数の登場人物が所有しています: browser、thief");
  });

  it("登場人物と操作の名前の重複を拒否する", () => {
    rejects(moduleWith({ actors: [browser, attacker, browser] }), "duplicateName", "登場人物 browser", "登場人物の名前が重複しています");
    rejects(moduleWith({ operations: [whoami, whoami] }), "duplicateName", "操作 whoami", "操作の名前が重複しています");
  });

  it("innate に無い定数の名前を拒否する", () => {
    rejects(moduleWith({ consts: [accountIds, sessionIds] }), "undefinedReference", "登場人物 intruder", "innate の定数 guessableIds がありません");
  });

  it("アクションの名前の重複を拒否する", () => {
    const dup = actorAction(browser, "register", "通常のアクションと同じ名前", () => steps());
    rejects(withActorAction(dup), "duplicateName", "アクション register", "値の名前空間で名前が重複しています");
  });
});

describe("OP の状態の秘密", () => {
  it("操作だけが使う状態変数の秘密も拒否する", () => {
    const held = stateVar("held", setOf(Ticket));
    const holds = operation("holds", SessionId, SessionId, (request) => reply(request, guard(held.size().eq(int(0)))));
    const m = moduleWith({
      types: secretTypes,
      vars: [sessions, held],
      operations: [whoami, holds],
      init: steps(...spec.init.steps, initial(held, setLit(Ticket))),
    });
    rejects(m, "storedSecret", "状態変数 held", "秘密の値は、平文で保存できません");
  });
});

describe("検査範囲ごとの既知の違反", () => {
  const known = (scope: ScopeDef, knownViolations: NonNullable<ScopeDef["knownViolations"]>): ScopeDef => ({ ...scope, knownViolations });
  const declared = { invariant: intruderLearnsNothing.name, reason: leakReason };

  it("理由が空なら拒否する", () => {
    rejects(
      moduleWith({ scopes: [known(leakingScope, [{ ...declared, reason: " " }]), sealedScope] }),
      "missingReason", "検査範囲 leaking", "不変条件 intruderLearnsNothing の既知の違反に理由がありません",
    );
  });

  it("その検査範囲の対象でない不変条件を拒否する", () => {
    rejects(
      moduleWith({ scopes: [{ ...leakingScope, invariants: [shownIsKnown.name] }, sealedScope] }),
      "invalidScope", "検査範囲 leaking", "不変条件 intruderLearnsNothing は、この検査範囲の対象ではありません",
    );
  });

  it("同じ不変条件の重複した宣言を拒否する", () => {
    rejects(
      moduleWith({ scopes: [known(leakingScope, [declared, declared]), sealedScope] }),
      "invalidScope", "検査範囲 leaking", "既知の違反が重複しています",
    );
  });

  it("成立を確かめる対照の検査範囲が無ければ拒否する", () => {
    const message = "成立を確かめる対照の検査範囲がありません";
    rejects(moduleWith({ scopes: [leakingScope] }), "invalidScope", "不変条件 intruderLearnsNothing", message);
    rejects(
      moduleWith({ scopes: [leakingScope, known(sealedScope, [declared])] }),
      "invalidScope", "不変条件 intruderLearnsNothing", message,
    );
  });

  it("変異の対象が、その検査範囲の既知の違反なら、問題として挙げる", () => {
    const name = Ident.parse("skipGuard");
    if (!name.ok) throw new Error("名前が不正です");
    const withMutant = (scope: ScopeDef): ScopeDef => ({ ...scope, mutants: [name.value] });
    const mutants = [{ name: name.value, target: "intruderLearnsNothing" }];
    expect(auditScopes(moduleWith({ scopes: [withMutant(leakingScope), sealedScope] }), mutants)).toContain(
      "検査範囲 leaking: 変異 skipGuard の対象の不変条件 intruderLearnsNothing はこの検査範囲の既知の違反のため、変異を検出したか判定できません",
    );
    expect(auditScopes(moduleWith({ scopes: [leakingScope, withMutant(sealedScope)] }), mutants)).toEqual([]);
  });

  it("既知の違反を対象にする変異が、成立する検査範囲に無ければ、問題として挙げる", () => {
    const name = Ident.parse("skipGuard");
    if (!name.ok) throw new Error("名前が不正です");
    const mutants = [{ name: name.value, target: "intruderLearnsNothing" }];
    const withoutControl = moduleWith({ scopes: [{ ...leakingScope, mutants: [name.value] }, sealedScope] });
    expect(auditScopes(withoutControl, mutants)).toContain(
      "変異 skipGuard の対象の不変条件 intruderLearnsNothing には既知の違反があります。不変条件が成立する検査範囲の mutants に載せてください",
    );
  });
});

describe("既知の違反と要求の網羅", () => {
  const opRequirement = defineRequirement({
    id: "test-doc/sample/op",
    title: "OP の必須の要求",
    source: testDocument.section("3"),
    statement: {
      level: "MUST",
      quote: "試験用の引用 MUST",
      verified: true,
    },
    applicability: { subject: "OP", condition: "なし" },
  });
  const basis = (id: string): ConstraintSpec => ({ id, title: id, basis: [applies(opRequirement)] });
  const once = action("register", "OP がセッションを登録する", pick("sid", sessionIds, (sid) =>
    pick("account", accountIds, (account) =>
      steps(guard(constraint(basis("test/register-once"), sessions.has(sid).not())), assign(sessions, sessions.put(sid, account))))));
  const confirmed = invariant(
    "intruderLearnsNothing", basis("test/no-account-leak"), attacker.own.learned.size().eq(int(0)),
  );
  const required = (extra: Partial<ModuleSpec>): Module =>
    moduleWith({
      requirements: [testRequirement, opRequirement],
      actions: [once],
      invariants: [shownIsKnown, confirmed],
      ...extra,
    });
  const lacking = "必須の要求に、不変条件がありません";

  it("既知の違反がある不変条件は、要求を確認する不変条件に数えない", () => {
    rejects(required({}), "unaddressedRequirement", "要求 test-doc/sample/op (MUST)", lacking);
  });

  it("未対応の一覧に載せれば通る", () => {
    const m = required({ unaddressed: [unaddressed(opRequirement, "不変条件", "漏えいへの対策が無い")] });
    expect(errorsOf(m)).toEqual([]);
  });

  it("既知の違反が無ければ、確認する不変条件に数える", () => {
    expect(errorsOf(required({ scopes: [sealedScope] }))).toEqual([]);
  });
});

describe("登場人物の定義の制約", () => {
  const guarded = (id: string) => constraint(testConstraint(id), bool(true));
  const helper = (name: string) => fn0({ name, summary: "判定する" }, boolT, () => guarded(name));
  const fromActor = helper("fromActor");
  const fromOperation = helper("fromOperation");
  const fromModelOnly = helper("fromModelOnly");
  const fromAttackerAction = helper("fromAttackerAction");
  const generatedOp = operation("generatedOp", SessionId, AccountId, () =>
    reply(a1, guard(fromOperation.call()), guard(guarded("inOperation"))));
  const modelOp = operation("modelOp", SessionId, AccountId, () =>
    reply(a1, guard(fromModelOnly.call()), guard(guarded("inModelOnly"))), { modelOnly: "試験用" });
  const speak = actorAction(browser, "speak", "制約を書く", () =>
    send(generatedOp, s1, "found", () => [guard(guarded("inReceive"))], guard(fromActor.call()), guard(guarded("inActor"))));
  const ask = actorAction(browser, "ask", "操作を呼ぶ", () => send(modelOp, s1, "found", nothing));
  const threat = expose("threat", browser, attacker, testConstraint("threat"), () => steps(guard(guarded("inExposure"))));
  const legacy = attackerAction("legacy", "従来の攻撃者", steps(guard(fromAttackerAction.call()), guard(guarded("inAttackerAction"))));
  const m = moduleWith({
    fns: [fromActor, fromOperation, fromModelOnly, fromAttackerAction],
    operations: [whoami, generatedOp, modelOp],
    actorActions: [visit, probe, speak, ask],
    exposures: [leakCookie, threat],
    actions: [register, legacy],
  });
  const applied = (name: string): boolean | undefined =>
    constraintEntries(collectConstraints(m)).find((e) => e.use.meta.title === name)?.applied;

  it.each(["inActor", "inReceive", "fromActor", "inExposure", "inModelOnly", "fromModelOnly"])("%s は適用済みに数えない", (name) => {
    expect(applied(name)).toBe(false);
  });

  it.each(["inOperation", "fromOperation", "inAttackerAction", "fromAttackerAction"])("%s は適用済みに数える", (name) => {
    expect(applied(name)).toBe(true);
  });

  it("登場人物が呼ぶ関数の制約を、どこからも呼ばれない制約に含めない", () => {
    const titles = buildTrace(m, []).uncountedConstraints.map((c) => c.title);
    expect(titles).toEqual([]);
  });
});

describe("登場人物だけが使う定義の制約", () => {
  const flag = (name: string) => fn0({ name, summary: "判定する" }, boolT, () => constraint(testConstraint(name), bool(true)));
  const fixed = (name: string) => constant(name, intT, int(1), testConstraint(name));
  const note = <const N extends string>(name: N, title: string) => defineString(name, { charset: "ascii", constraint: testConstraint(title) });
  const computation = (name: string) =>
    extern1({ name, summary: "計算する", runtime: "std.derive", constraint: testConstraint(name) }, ["sid", SessionId], boolT);

  const byInvariant = flag("byActorInvariant");
  const byOpInvariant = flag("byOpInvariant");
  const byActorInit = flag("byActorInit");
  const byOpInit = flag("byOpInit");
  const actorLimit = fixed("actorLimit");
  const exposureLimit = fixed("exposureLimit");
  const modelLimit = fixed("modelLimit");
  const innateLimit = fixed("innateLimit");
  const opLimit = fixed("opLimit");
  const publicLimit = fixed("publicLimit");
  const configLimit = fixed("configLimit");
  const unusedLimit = fixed("unusedLimit");
  const ruleLimit = fixed("ruleLimit");
  const reachLimit = fixed("reachLimit");
  const conditioned = constant("conditioned", boolT, constraint(testConstraint("insideValue"), bool(true)), testConstraint("conditioned"));
  const ActorNote = note("ActorNote", "actorNote");
  const OpNote = note("OpNote", "opNote");
  const UnusedNote = note("UnusedNote", "unusedNote");
  const actorMac = computation("actorMac");
  const opMac = computation("opMac");
  const unusedMac = computation("unusedMac");
  const published = fn0({ name: "published", summary: "公開する" }, boolT, () => publicLimit.eq(int(1)));
  const allowed = fn1({ name: "allowed", summary: "設定の条件" }, ["n", intT], boolT, (n) => n.eq(int(1)));
  const ruled = fn0({ name: "ruled", summary: "規則の一覧" }, boolT, () => ruleLimit.eq(int(1)));

  const actorNotes = actorVar("actorNotes", setOf(ActorNote));
  const opNotes = stateVar("opNotes", setOf(OpNote));
  const noter = actor("noter", { kind: "client", vars: { notes: actorNotes }, innate: [innateLimit] });
  const modelOp = operation("modelOp", SessionId, AccountId, () => reply(a1, guard(modelLimit.eq(int(1)))), { modelOnly: "試験用" });
  const opCall = operation("opCall", SessionId, AccountId, (request) =>
    reply(a1, guard(opLimit.eq(int(1))), guard(opMac.call(request))));
  const use = actorAction(noter, "use", "使う", () =>
    send(modelOp, s1, "found", nothing, guard(actorLimit.eq(int(1))), guard(conditioned), guard(actorMac.call(s1)), guard(ruleLimit.eq(int(1)))));
  const call = actorAction(browser, "call", "呼ぶ", () => send(opCall, s1, "found", nothing));
  const leak = expose("leakNote", noter, browser, testConstraint("leakNote"), () => steps(guard(exposureLimit.eq(int(1)))));
  const actorSeen = invariant("actorSeen", testConstraint("actorSeen"), byInvariant.call().and(browser.own.shown.size().ge(int(0))));
  const opSeen = invariant("opSeen", testConstraint("opSeen"), byOpInvariant.call().and(sessions.keys().size().ge(int(0))));

  const m = moduleWith({
    types: [AccountId, SessionId, ActorNote, OpNote, UnusedNote],
    externs: [actorMac, opMac, unusedMac],
    consts: [
      ...spec.consts, actorLimit, exposureLimit, modelLimit, innateLimit, opLimit, publicLimit, configLimit, unusedLimit, conditioned,
      ruleLimit, reachLimit,
    ],
    fns: [byInvariant, byOpInvariant, byActorInit, byOpInit, published, allowed, ruled],
    publicFns: [published],
    configRules: [configRule(configLimit, allowed)],
    vars: [sessions, opNotes],
    actors: [browser, attacker, noter],
    operations: [whoami, modelOp, opCall],
    actorActions: [visit, probe, use, call],
    exposures: [leakCookie, leak],
    invariants: [shownIsKnown, intruderLearnsNothing, actorSeen, opSeen],
    reaches: [...spec.reaches, reach("reachLimited", "上限まで表示する", browser.own.shown.size().ge(reachLimit))],
    ruleSets: [{ ruleSet: { fn: ruled.def.name, ids: AccountId.name, findings: SessionId.name, rules: [] } }],
    init: bind("forActor", byActorInit.call(), (forActor) =>
      bind("forOp", byOpInit.call(), (forOp) =>
        steps(
          ...spec.init.steps,
          initial(actorNotes, ifElse(forActor, setLit(ActorNote), setLit(ActorNote))),
          initial(opNotes, ifElse(forOp, setLit(OpNote), setLit(OpNote))),
        ))),
  });
  const applied = (name: string): boolean | undefined =>
    constraintEntries(collectConstraints(m)).find((e) => e.use.meta.title === name)?.applied;

  it.each([
    "byActorInvariant", "byActorInit", "actorLimit", "exposureLimit", "modelLimit", "innateLimit", "conditioned", "insideValue",
    "actorNote", "actorMac", "reachLimit",
  ])("%s は適用済みに数えない", (name) => {
    expect(applied(name)).toBe(false);
  });

  it.each([
    "byOpInvariant", "byOpInit", "opLimit", "publicLimit", "configLimit", "unusedLimit", "opNote", "unusedNote", "opMac", "unusedMac", "ruleLimit",
  ])("%s は適用済みに数える", (name) => {
    expect(applied(name)).toBe(true);
  });
});

describe("操作の pick と generated", () => {
  const rejected = "要求から決まる値に依存できません。登場人物の前提条件より先に評価されます。前提条件に依存しない集合から選び、guard で絞ってください";
  const sending = (op: OperationHandle<IdD<"SessionId">, IdD<"SessionId">>): Module =>
    withActorAction(actorAction(browser, "call", "操作を呼ぶ", () => send(op, s1, "found", nothing)), { operations: [whoami, op] });

  it("要求に依存する集合から pick すると拒否する", () => {
    const op = operation("choose", SessionId, SessionId, (request) =>
      pick("chosen", sessions.keys().filter("k", (k) => k.eq(request)), (chosen) => reply(chosen)));
    rejects(sending(op), "invalidActionStructure", "操作 choose", `束縛 chosen の集合は、${rejected}`);
  });

  it("要求から決まる束縛に依存する集合から pick すると拒否する", () => {
    const op = operation("choose", SessionId, SessionId, (request) =>
      bind("wanted", request, (wanted) =>
        bind("candidates", setLit(SessionId, wanted), (candidates) => pick("chosen", candidates, (chosen) => reply(chosen)))));
    rejects(sending(op), "invalidActionStructure", "操作 choose", `束縛 chosen の集合は、${rejected}`);
  });

  it("要求に依存する集合の generated を拒否する", () => {
    const op = operation("issue", SessionId, SessionId, (request) =>
      generated("fresh", sessionIds.exclude(setLit(SessionId, request)), (fresh) => reply(fresh)));
    rejects(sending(op), "invalidActionStructure", "操作 issue", `束縛 fresh の集合は、${rejected}`);
  });

  it("要求に依存しない集合から選び、guard で絞れば通る", () => {
    const op = operation("choose", SessionId, SessionId, (request) =>
      pick("chosen", sessions.keys(), (chosen) => reply(chosen, guard(chosen.eq(request)))));
    expect(errorsOf(sending(op))).toEqual([]);
  });
});

describe("computes に挙げた関数の抽象が読む対応表", () => {
  const table = constant(
    "accountTable", mapOf(SessionId, AccountId), mapLit(SessionId, AccountId, [[s1, a1]]), testConstraint("accountTable"),
  );
  const raw = extern1(
    { name: "lookupRaw", summary: "計算する", runtime: "std.derive", constraint: testConstraint("lookupRaw") },
    ["sid", SessionId],
    AccountId,
  );
  const lookup = fn1({ name: "lookup", summary: "対応表を引く" }, ["sid", SessionId], AccountId, (sid) => raw.call(sid));
  const tableAt = fn1({ name: "tableAt", summary: "対応表の値を返す" }, ["key", SessionId], AccountId, (key) => table.at(key));
  const target = constant("targetAccount", AccountId, a1, testConstraint("targetAccount"));
  const fixedChoice = choice("chosenTable", mapOf(SessionId, AccountId), mapLit(SessionId, AccountId, [[s1, a1]]));
  type Body = (sid: X<IdD<"SessionId">>) => X<IdD<"AccountId">>;
  const using = (computes: readonly { readonly name: Ident }[], direct: boolean, body: Body = (sid) => table.at(sid), extra: ModuleSpec["consts"] = []): Module => {
    const abstraction = abstractFn1(lookup, ["抽象"], testConstraint("lookupTable"), body);
    const owner = actor("reader", { kind: "attacker", vars: { seen: actorVar("readerSeen", setOf(SessionId)) }, innate: [], computes });
    const forge = actorAction(owner, "forge", "計算する", (own) =>
      pick("sid", own.seen, (sid) =>
        steps(guard(lookup.call(sid).eq(lookup.call(sid))), ...(direct ? [guard(table.keys().contains(sid))] : []))));
    return moduleWith({
      consts: [...spec.consts, table, target, ...extra],
      externs: [raw],
      fns: [tableAt, lookup],
      fnAbstractions: [abstraction],
      actors: [browser, attacker, owner],
      actorActions: [visit, probe, forge],
      init: steps(...spec.init.steps, initial(owner.own.seen, setLit(SessionId))),
    });
  };
  const demand = "定数 accountTable は型";

  it("抽象の本体は、innate に無い対応表を読める", () => {
    expect(errorsOf(using([lookup], false))).toEqual([]);
  });

  it("抽象の本体が呼ぶ関数も、innate に無い対応表を読める", () => {
    expect(errorsOf(using([lookup], false, (sid) => tableAt.call(sid)))).toEqual([]);
  });

  it("抽象の本体が、対応表を引かずに定数をそのまま返すと拒否する", () => {
    rejects(using([lookup], false, () => target), "forgedValue", "登場人物のアクション forge", "定数 targetAccount は型");
  });

  it("抽象の本体が、検査用の定数を対応表として引くと拒否する", () => {
    rejects(using([lookup], false, (sid) => fixedChoice.at(sid), [fixedChoice]), "forgedValue", "登場人物のアクション forge", "検査用の定数 chosenTable は innate にありません");
  });

  it("抽象の本体が、対応表を引いた後に対応表の全体を読むと拒否する", () => {
    const body: Body = (sid) => ifElse(table.at(sid).eq(table.at(sid)).and(table.keys().contains(sid)), table.at(sid), table.at(sid));
    rejects(using([lookup], false, body), "forgedValue", "登場人物のアクション forge", demand);
  });

  it("抽象の本体の外で同じ定数を読むと拒否する", () => {
    rejects(using([lookup], true), "forgedValue", "登場人物のアクション forge", demand);
  });

  it("computes に挙げていない関数の抽象が読む対応表は、innate を要求する", () => {
    rejects(using([], false), "forgedValue", "登場人物のアクション forge", demand);
  });
});

describe("実装へ生成しない操作", () => {
  it("理由が空なら拒否する", () => {
    const op = operation("blank", SessionId, AccountId, () => reply(a1), { modelOnly: " " });
    rejects(moduleWith({ operations: [whoami, op] }), "missingReason", "操作 blank", "modelOnly の理由がありません");
  });
});

describe("型検査での誤用の防止", () => {
  it("OP の状態と登場人物の状態を取り違えると型検査で拒否する", () => {
    const wrong = [
      // @ts-expect-error
      () => assign(browser.own.cookie, setLit(SessionId)),
      // @ts-expect-error
      () => assignOwn(sessions, sessions),
      // @ts-expect-error
      (): ModuleSpec => ({ ...spec, vars: [browser.own.cookie] }),
    ];
    expect(wrong).toHaveLength(3);
  });

  it("やり取りと応答の型の誤りを型検査で拒否する", () => {
    const wrong = [
      // @ts-expect-error
      () => send(whoami, a1, "found", nothing),
      // @ts-expect-error
      () => operation("bad", SessionId, AccountId, () => reply(s1)),
      // @ts-expect-error
      () => action("bad", "送る", send(whoami, s1, "found", nothing)),
      // @ts-expect-error
      () => action("bad", "選んで送る", pick("sid", sessionIds, (sid) => send(whoami, sid, "found", nothing))),
      // @ts-expect-error
      () => actorAction(browser, "bad", "応答する", () => reply(s1)),
      // @ts-expect-error
      () => operation("bad", SessionId, AccountId, () => steps()),
    ];
    expect(wrong).toHaveLength(6);
  });
});
