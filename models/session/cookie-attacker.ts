import {
  actor,
  actorAction,
  actorVar,
  arm,
  assignOwn,
  byDecision,
  expose,
  initial,
  int,
  invariant,
  mapLit,
  matchOption,
  matchSum,
  none,
  optionOf,
  partial,
  pick,
  reach,
  send,
  setLit,
  setOf,
  some,
  steps,
} from "../../src/dsl/core.ts";
import * as rq from "./requirements.ts";
import { AuthorizationQuery, browser, startAuthorization, StartSubmission } from "./browser.ts";
import { cookiePlanting, renewedLoginCookie } from "./decisions.ts";
import { AccountId, BrowserId, RequestBindingId, RequestId } from "./types.ts";
import {
  attackerVerifiers,
  browserIds,
  challengeMethodChoices,
  clientCandidates,
  clientStateChoices,
  hintChoices,
  malformedChoices,
  maxAgeChoices,
  nonceChoices,
  pickAuthorizationQuery,
  promptChoices,
  renewedCookies,
  requestObjectChoices,
  responseTypeChoices,
  scopeChoices,
  sessionOf,
  uriChoices,
} from "./world.ts";

export const cookieAttacker = actor("cookieAttacker", {
  kind: "attacker",
  vars: {
    knownCookies: actorVar("attackerKnownCookies", setOf(BrowserId)),
    completedCookies: actorVar("attackerCompletedCookies", setOf(BrowserId)),
  },
  innate: [
    clientCandidates, uriChoices, promptChoices, maxAgeChoices, hintChoices, attackerVerifiers, nonceChoices, clientStateChoices,
    challengeMethodChoices, responseTypeChoices, scopeChoices, requestObjectChoices, malformedChoices,
  ],
});

export const cookieAttackerInitialization = steps(
  initial(cookieAttacker.own.knownCookies, setLit(BrowserId)),
  initial(cookieAttacker.own.completedCookies, setLit(BrowserId)),
);

const noRequestCookies = mapLit(RequestId, optionOf(RequestBindingId), []);

export const obtainCookie = actorAction(cookieAttacker, "obtainCookie", "攻撃者が Cookie を付けずに認可を開始し、応答の Cookie を知る", (own) =>
  pickAuthorizationQuery((query) =>
    send(
      startAuthorization,
      StartSubmission.make({ cookie: none(BrowserId), requestCookies: noRequestCookies, query: AuthorizationQuery.make(query) }),
      "response",
      (response) => [
        assignOwn(
          own.knownCookies,
          own.knownCookies.union(matchOption(response.get("setCookie"), {
            Some: arm("issuedCookie", (issuedCookie) => setLit(BrowserId, issuedCookie)),
            None: () => setLit(BrowserId),
          })),
        ),
      ],
    ), attackerVerifiers));

export const authorizeWithKnownCookie = actorAction(cookieAttacker, "authorizeWithKnownCookie", "攻撃者が知っている Cookie を付けて認可を開始し、操作なしで完了するかを観測する", (own) =>
  pick("cookie", own.knownCookies, (cookie) =>
  pickAuthorizationQuery((query) =>
    send(
      startAuthorization,
      StartSubmission.make({ cookie: some(cookie), requestCookies: noRequestCookies, query: AuthorizationQuery.make(query) }),
      "response",
      (response) => [
        assignOwn(
          own.completedCookies,
          matchSum(response.get("display"), {
            Prompted: () => own.completedCookies,
            CompletionAsked: () => own.completedCookies,
            CodeDelivered: () => own.completedCookies.union(setLit(BrowserId, cookie)),
            ErrorDelivered: () => own.completedCookies,
            ErrorShown: () => own.completedCookies,
          }),
        ),
      ],
    ), attackerVerifiers)));

export const plantCookie = expose(
  "plantCookie",
  cookieAttacker,
  browser,
  {
    id: "session/exposure/planted-cookie",
    title: "攻撃者が、知っている Cookie を被害者のブラウザに植え付ける",
    basis: [byDecision(cookiePlanting)],
  },
  (source, destination) =>
    pick("planted", source.knownCookies, (planted) => steps(assignOwn(destination.jar, some(planted)))),
);

// 既存の検査範囲に合わせ、被害者を a1、攻撃者を a2 とする
const victim = AccountId.lit("a1");

export const attackerCookieNeverSignsInVictim = invariant(
  "attackerCookieNeverSignsInVictim",
  {
    id: "session/invariant/attacker-cookie-without-victim-login",
    title: "攻撃者が知っているどの Cookie も、被害者がログインしたセッションを指さない。攻撃者自身のアカウントでのログインは数えない",
    basis: [
      partial(rq.rfc6265SessionFixation, "手段の指定は無い。ログインと新規登録で値を替える手段は、設計判断による。"),
      byDecision(cookiePlanting),
      byDecision(renewedLoginCookie),
    ],
  },
  cookieAttacker.own.knownCookies.forall("cookie", (cookie) => sessionOf(cookie).has(victim).not()),
);

export const reachVictimSignsInWithPlantedCookie = reach(
  "reachVictimSignsInWithPlantedCookie",
  "被害者が、攻撃者の知る Cookie の値を持ったままログインし、値が替わる",
  renewedCookies.exists("renewal", (renewal) =>
    cookieAttacker.own.knownCookies.contains(renewal.get("previous")).and(sessionOf(renewal.get("renewed")).has(victim))),
);

export const reachVictimLoginBesideAttacker = reach(
  "reachVictimLoginBesideAttacker",
  "攻撃者が Cookie を知っている状態で、被害者がログインする",
  cookieAttacker.own.knownCookies.size().gt(int(0))
    .and(browserIds.exists("browser", (id) => sessionOf(id).has(victim))),
);

export const cookieAttackerActions = [obtainCookie, authorizeWithKnownCookie] as const;
export const cookieAttackerExposures = [plantCookie] as const;
export const cookieAttackerInvariants = [attackerCookieNeverSignsInVictim] as const;
export const cookieAttackerReaches = [reachVictimSignsInWithPlantedCookie, reachVictimLoginBesideAttacker] as const;
