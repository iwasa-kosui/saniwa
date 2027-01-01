import { applies, byDecision, constant, constraint, fn1, ifElse, join, letIn, listFilter, listLit, matchEnum, setLit, setOf, split } from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import * as rq from "./requirements.ts";
import { GrantedScope, Scope, scopeMembers, ScopeParam, ScopeToken } from "./types.ts";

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
      split(scope, " ", ScopeToken).listFold(setLit(ScopeToken), "collected", "token", (collected, token) => collected.union(setLit(ScopeToken, token))),
      (requested) =>
        supportedScopes.fold(setLit(Scope), "found", "supported", (found, supported) =>
          ifElse(
            constraint(
              {
                id: "session/scope/understood",
                title: "認可リクエストの scope のうち、理解する値だけを使い、ほかは無視する",
                basis: [applies(rq.coreScopeUnknownIgnored), byDecision(dec.standardScopes)],
              },
              requested.contains(scopeToken.call(supported)),
            ),
            found.union(setLit(Scope, supported)),
            found,
          )),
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

export const scopeFns = [scopeToken, requestedScopes, grantedScope] as const;
