import { configRule, defineModule } from "../../src/dsl/core.ts";
import { fnAbstractions, typeAbstractions } from "./abstractions.ts";
import { decisions } from "./decisions.ts";
import { documents } from "./documents.ts";
import { endpoints, endpointsAllowed, httpConsts, httpPublicFns } from "./http.ts";
import { idTokenLifetime, idTokenLifetimeAllowed, issuer, issuerAllowed } from "./id-token.ts";
import { invariants, reaches } from "./invariants.ts";
import { loopbackHosts, redirectUriFindings, registeredClients, registeredClientsAllowed, registrationFindings } from "./redirect-uri.ts";
import { parameterConsts } from "./parameters.ts";
import { requirements } from "./requirements.ts";
import {
  codeLifetime,
  codeLifetimeAllowed,
  externs,
  initialPending,
  ruleFns,
} from "./rules.ts";
import { notAppliedRequirements } from "./notapplied.ts";
import { scopes } from "./scopes.ts";
import { allTypes } from "./types.ts";
import { unaddressedRequirements } from "./unaddressed.ts";
import { actions, consts as universeConsts, initialization, stateVars } from "./world.ts";

export const sessionModule = defineModule({
  name: "session",
  documents,
  requirements,
  decisions,
  unaddressed: unaddressedRequirements,
  notApplied: notAppliedRequirements,
  types: allTypes,
  externs,
  consts: [codeLifetime, issuer, idTokenLifetime, registeredClients, loopbackHosts, initialPending, ...parameterConsts, ...httpConsts, ...universeConsts],
  fns: ruleFns,
  publicFns: [registrationFindings, ...httpPublicFns],
  ruleSets: [redirectUriFindings, registrationFindings],
  configRules: [
    configRule(codeLifetime, codeLifetimeAllowed),
    configRule(registeredClients, registeredClientsAllowed),
    configRule(issuer, issuerAllowed),
    configRule(idTokenLifetime, idTokenLifetimeAllowed),
    configRule(endpoints, endpointsAllowed),
  ],
  vars: stateVars,
  init: initialization,
  actions,
  invariants,
  reaches,
  typeAbstractions,
  fnAbstractions,
  scopes,
});

export const reachDepths: Readonly<Record<string, number>> = {
  reachNone: 1,
  reachNoPrompt: 1,
  reachNoRedirect: 1,
  reachExchange: 2,
  reachPkceExchange: 2,
  reachCustomScheme: 1,
  reachLoopbackPortExchange: 2,
  reachPublicExchange: 2,
  reachBasicExchange: 2,
  reachPostExchange: 2,
  reachExchangeWithoutPkce: 2,
  reachPkceMissing: 1,
  reachPlainRejected: 1,
  reachStateReturned: 1,
  reachErrorWithState: 1,
  reachNonOidcRejected: 1,
};

export const reachesWithoutDepth: readonly string[] = [
  "reachLogin",
  "reachConsent",
  "reachSelectAccount",
  "reachCreate",
  "reachReplayRevoked",
  "reachLoginConsent",
  "reachSelectLogin",
  "reachMaxAge",
  "reachMaxAgeStale",
  "reachMaxAgeZero",
  "reachMaxAgeZeroConsent",
  "reachMaxAgeZeroTabs",
  "reachHint",
  "reachHintMismatch",
  "reachTwoRequests",
  "reachCancelled",
  "reachLogoutMidway",
  "reachCodeExpired",
  "reachConflictRejected",
  "reachSelectLoginConsent",
  "reachMaxAgeHint",
  "reachLoginHint",
  "reachIdTokenNonce",
];
