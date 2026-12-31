import {
  action, actor, actorAction, actorVar, assign, assignOwn, choice, defineId, defineModule, defineScope, expose, guard, initial, invariant,
  int, mapLit, mapOf, operation, pick, reach, reply, send, setLit, setOf, stateVar, steps, withoutResponse,
} from "../../src/dsl/core.ts";
import type { ModuleSpec } from "../../src/dsl/core.ts";
import type { Module } from "../../src/ir/ir.ts";
import { testConstraint, testProvenance } from "../fixtures/provenance.ts";

export const AccountId = defineId("AccountId");
export const SessionId = defineId("SessionId");

export const a1 = AccountId.lit("a1");
export const a2 = AccountId.lit("a2");
export const s1 = SessionId.lit("s1");
export const s2 = SessionId.lit("s2");
export const s9 = SessionId.lit("s9");

export const accountIds = choice("accountIds", setOf(AccountId), setLit(AccountId, a1, a2));
export const sessionIds = choice("sessionIds", setOf(SessionId), setLit(SessionId, s1, s2));
export const guessableIds = choice("guessableIds", setOf(SessionId), setLit(SessionId, s9));

export const sessions = stateVar("sessions", mapOf(SessionId, AccountId));

export const browser = actor("browser", {
  kind: "browser",
  vars: { cookie: actorVar("browserCookie", setOf(SessionId)), shown: actorVar("browserShown", setOf(AccountId)) },
  innate: [],
});
export const attacker = actor("intruder", {
  kind: "attacker",
  vars: { stolen: actorVar("intruderStolen", setOf(SessionId)), learned: actorVar("intruderLearned", setOf(AccountId)) },
  innate: [guessableIds],
});

export const register = action(
  "register",
  "OP がセッションを登録する",
  pick("sid", sessionIds, (sid) =>
  pick("account", accountIds, (account) =>
    withoutResponse("試験用の操作のため", steps(guard(sessions.has(sid).not()), assign(sessions, sessions.put(sid, account)))))),
);

export const whoami = operation(
  "whoami",
  SessionId,
  AccountId,
  (request) => reply(sessions.at(request), guard(sessions.has(request))),
  { modelOnly: "試験用の操作" },
);

export const visit = actorAction(browser, "visit", "ブラウザが Cookie を付けて OP にアクセスする", (own) =>
  pick("sid", own.cookie, (sid) =>
    send(whoami, sid, "account", (account) => [assignOwn(own.shown, own.shown.union(setLit(AccountId, account)))])));

export const probe = actorAction(attacker, "probe", "攻撃者が、知っているセッションの識別子で OP にアクセスする", (own) =>
  pick("guess", own.stolen.union(guessableIds), (guess) =>
    send(whoami, guess, "victim", (victim) => [assignOwn(own.learned, own.learned.union(setLit(AccountId, victim)))])));

export const leakCookie = expose("leakCookie", browser, attacker, testConstraint("leakCookie"), (source, destination) =>
  pick("leaked", source.cookie, (leaked) =>
    steps(assignOwn(destination.stolen, destination.stolen.union(setLit(SessionId, leaked))))));

export const shownIsKnown = invariant(
  "shownIsKnown",
  testConstraint("shownIsKnown"),
  browser.own.shown.forall("account", (account) => accountIds.contains(account)),
);

export const intruderLearnsNothing = invariant(
  "intruderLearnsNothing",
  testConstraint("intruderLearnsNothing"),
  attacker.own.learned.size().eq(int(0)),
);

export const reachShown = reach("reachShown", "ブラウザがアカウントを表示する", browser.own.shown.size().gt(int(0)));

export const leakReason = "Cookie の漏えいへの対策を、まだ設計していない";

const scopeOf = (name: string, actions: Parameters<typeof defineScope>[0]["actions"], known: boolean) =>
  defineScope({
    name,
    summary: name,
    values: [accountIds, sessionIds, guessableIds].map((c) => ({ name: c.def.name, value: c.def.value })),
    actions,
    invariants: [shownIsKnown, intruderLearnsNothing],
    reaches: [reachShown],
    mutants: [],
    excluded: [],
    ...(known ? { knownViolations: [{ invariant: intruderLearnsNothing, reason: leakReason }] } : {}),
  });

export const leakingScope = scopeOf("leaking", [register, visit, probe, leakCookie], true);
export const sealedScope = scopeOf("sealed", [register, visit, probe], false);

export const spec: ModuleSpec = {
  name: "tiny",
  ...testProvenance,
  types: [AccountId, SessionId],
  externs: [],
  consts: [accountIds, sessionIds, guessableIds],
  fns: [],
  vars: [sessions],
  actors: [browser, attacker],
  operations: [whoami],
  actorActions: [visit, probe],
  exposures: [leakCookie],
  init: steps(
    initial(sessions, mapLit(SessionId, AccountId, [[s1, a1]])),
    initial(browser.own.cookie, setLit(SessionId, s1, s2)),
    initial(browser.own.shown, setLit(AccountId)),
    initial(attacker.own.stolen, setLit(SessionId)),
    initial(attacker.own.learned, setLit(AccountId)),
  ),
  actions: [register],
  invariants: [shownIsKnown, intruderLearnsNothing],
  reaches: [reachShown],
  typeAbstractions: [],
  fnAbstractions: [],
  scopes: [leakingScope, sealedScope],
};

export const moduleWith = (extra: Partial<ModuleSpec> = {}): Module => defineModule({ ...spec, ...extra });
