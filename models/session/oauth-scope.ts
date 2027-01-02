import { applies, bool, boolT, byDecision, constant, constraint, err, fn1, ifElse, join, letIn, listFilter, listLit, matchEnum, ok, resultOf, setLit, setOf, split } from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import * as rq from "./requirements.ts";
import { GrantedScope, RegisteredScopeError, Scope, scopeMembers, ScopeParam, ScopeToken } from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

export const scopeToken = fn1(
  spec("scopeToken", "scope の値を、リクエストとメタデータと応答で使う文字列にする"),
  param("scope", Scope),
  ScopeToken,
  (scope) =>
    matchEnum(
      scope,
      {
        Openid: () => ScopeToken.lit("openid"),
        Profile: () => ScopeToken.lit("profile"),
        Email: () => ScopeToken.lit("email"),
        Address: () => ScopeToken.lit("address"),
        Phone: () => ScopeToken.lit("phone"),
      },
      {
        id: "session/scope/token",
        title: "scope の値の文字列は openid、profile、email、address、phone とする",
        basis: [byDecision(dec.standardScopes)],
      },
    ),
);

export const supportedScopes = constant(
  "supportedScopes",
  setOf(Scope),
  setLit(Scope, ...scopeMembers.map((member) => Scope.of(member))),
  {
    id: "session/support/scopes",
    title: "対応する scope を openid、profile、email、address、phone とし、メタデータで公開する",
    basis: [applies(rq.discoveryScopeOpenid), byDecision(dec.standardScopes), byDecision(dec.metadataByRule)],
  },
);

export const requestedScopes = fn1(
  spec("requestedScopes", "scope の空白で区切った値のうち、対応するものを集める。大文字小文字を区別し、ほかの値は無視する"),
  param("scope", ScopeParam),
  setOf(Scope),
  (scope) =>
    letIn(
      "requested",
      split(scope, " ", ScopeToken),
      (requested) =>
        supportedScopes.fold(setLit(Scope), "found", "supported", (found, supported) =>
          ifElse(
            constraint(
              {
                id: "session/scope/understood",
                title: "認可リクエストの scope のうち、理解する値だけを使い、ほかは無視する",
                basis: [applies(rq.coreScopeUnknownIgnored), byDecision(dec.standardScopes)],
              },
              requested.listFold(bool(false), "seen", "token", (seen, token) => seen.or(token.eq(scopeToken.call(supported)))),
            ),
            found.union(setLit(Scope, supported)),
            found,
          )),
    ),
);

export const hasUnsupportedScope = fn1(
  spec("hasUnsupportedScope", "scope の空白で区切った値に、対応しない値があるか判定する。空の要素は数えない"),
  param("raw", ScopeParam),
  boolT,
  (raw) =>
    letIn("known", supportedScopes.map("supported", (supported) => scopeToken.call(supported)), (known) =>
      constraint(
        {
          id: "session/registration/scope-unknown-rejected",
          title: "登録する scope に対応しない値があれば、無視せず失敗にする",
          basis: [byDecision(dec.registeredScopeStrict)],
        },
        split(raw, " ", ScopeToken).listFold(bool(false), "seen", "token", (seen, token) =>
          seen.or(token.neq(ScopeToken.lit("")).and(known.contains(token).not()))),
      )),
);

export const parseRegisteredScopes = fn1(
  spec("parseRegisteredScopes", "クライアントに登録する scope の空白で区切った値を、集合にする。大文字小文字を区別し、対応しない値があれば失敗を返す"),
  param("raw", ScopeParam),
  resultOf(setOf(Scope), RegisteredScopeError),
  (raw) =>
    ifElse(
      hasUnsupportedScope.call(raw),
      err(setOf(Scope), RegisteredScopeError.of("UnknownValue")),
      ok(requestedScopes.call(raw), RegisteredScopeError),
    ),
);

export const grantedScope = fn1(
  spec("grantedScope", "与えた scope を、openid、profile、email、address、phone の順に空白で区切った文字列にする"),
  param("scopes", setOf(Scope)),
  GrantedScope,
  (scopes) =>
    letIn("given", scopes.map("scope", (scope) => scopeToken.call(scope)), (given) =>
      join(
        listFilter(listLit(ScopeToken, ...scopeMembers.map((member) => scopeToken.call(Scope.of(member)))), "token", (token) =>
          constraint(
            {
              id: "session/token-response/scope",
              title: "トークン応答の scope は、与えた scope の値をすべて含み、ほかの値を含まない",
              basis: [applies(rq.rfcTokenScope), byDecision(dec.grantedScope)],
            },
            given.contains(token),
          )),
        " ",
        GrantedScope,
      )),
);

export const scopeConsts = [supportedScopes] as const;

export const scopeFns = [scopeToken, requestedScopes, hasUnsupportedScope, parseRegisteredScopes, grantedScope] as const;
