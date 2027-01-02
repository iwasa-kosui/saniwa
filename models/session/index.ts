import { configRule, defineModule } from "../../src/dsl/core.ts";
import { fnAbstractions, typeAbstractions } from "./abstractions.ts";
import { attackerActions } from "./attacker.ts";
import {
  browser, browserActions, browserConsts, browserInitialization, browserInvariants, browserOperations, browserReaches, browserTypes,
} from "./browser.ts";
import {
  cookieAttacker, cookieAttackerActions, cookieAttackerConsts, cookieAttackerExposures, cookieAttackerInitialization, cookieAttackerInvariants, cookieAttackerReaches,
} from "./cookie-attacker.ts";
import { decisions } from "./decisions.ts";
import { discardableRecordFns } from "./discardable-records.ts";
import { clientDocumentConsts, clientDocumentPublicFns, documentClientScopes, documentClientScopesAllowed, interpretClientIdentifier } from "./client-document.ts";
import { clientDocumentInvariants, clientDocumentReaches } from "./client-document-invariants.ts";
import { clientDocumentNotApplied, clientDocumentUnaddressed } from "./client-document-coverage.ts";
import { claimUnaddressed } from "./claim-coverage.ts";
import { corsNotApplied, corsUnaddressed } from "./cors-coverage.ts";
import { documents } from "./documents.ts";
import { claimConsts } from "./claims.ts";
import { endpoints, endpointsAllowed, httpConsts, httpPublicFns } from "./http.ts";
import { authenticationContext, idTokenLifetime, idTokenLifetimeAllowed, issuer, issuerAllowed } from "./id-token.ts";
import { invariants, reaches } from "./invariants.ts";
import { loopbackHosts, redirectUriFindings, registeredClients, registeredClientsAllowed, registrationFindings } from "./redirect-uri.ts";
import { parseRegisteredScopes, scopeConsts } from "./oauth-scope.ts";
import { parameterConsts } from "./parameters.ts";
import { requestCookieLimit, requestCookieLimitAllowed } from "./request-cookie-limit.ts";
import { requirements } from "./requirements.ts";
import { responseFns, responsePublicFns } from "./response.ts";
import {
  accessTokenLifetime,
  codeLifetime,
  codeLifetimeAllowed,
  externs,
  initialPending,
  requestLifetime,
  requestLifetimeAllowed,
  ruleFns,
} from "./rules.ts";
import { notAppliedRequirements } from "./notapplied.ts";
import { requestExpiryAbstraction } from "./request-expiry.ts";
import { scopes } from "./scopes.ts";
import { allTypes } from "./types.ts";
import { accessTokenLifetimeAllowed, userInfoPublicFns } from "./user-info.ts";
import { browserIdOf, requestBindingOf, tokenIdOf } from "./confidential-values.ts";
import { unaddressedRequirements } from "./unaddressed.ts";
import { actions, consts as universeConsts, initialization, stateVars } from "./world.ts";

export const sessionModule = defineModule({
  name: "session",
  documents,
  requirements,
  decisions,
  unaddressed: [...unaddressedRequirements, ...clientDocumentUnaddressed, ...corsUnaddressed, ...claimUnaddressed],
  notApplied: [...notAppliedRequirements, ...clientDocumentNotApplied, ...corsNotApplied],
  types: [...allTypes, ...browserTypes],
  externs: [...externs, interpretClientIdentifier],
  consts: [codeLifetime, accessTokenLifetime, requestLifetime, requestCookieLimit, issuer, idTokenLifetime, authenticationContext, registeredClients, loopbackHosts, initialPending, ...parameterConsts, ...scopeConsts, ...claimConsts, ...httpConsts, ...clientDocumentConsts, ...universeConsts, ...browserConsts, ...cookieAttackerConsts],
  fns: [...ruleFns, ...responseFns, ...discardableRecordFns],
  publicFns: [registrationFindings, parseRegisteredScopes, ...httpPublicFns, ...responsePublicFns, browserIdOf, requestBindingOf, tokenIdOf, ...userInfoPublicFns, ...discardableRecordFns, ...clientDocumentPublicFns],
  ruleSets: [redirectUriFindings, registrationFindings],
  configRules: [
    configRule(codeLifetime, codeLifetimeAllowed),
    configRule(accessTokenLifetime, accessTokenLifetimeAllowed),
    configRule(requestLifetime, requestLifetimeAllowed),
    configRule(requestCookieLimit, requestCookieLimitAllowed),
    configRule(registeredClients, registeredClientsAllowed),
    configRule(documentClientScopes, documentClientScopesAllowed),
    configRule(issuer, issuerAllowed),
    configRule(idTokenLifetime, idTokenLifetimeAllowed),
    configRule(endpoints, endpointsAllowed),
  ],
  vars: stateVars,
  init: {
    binds: [...initialization.binds, ...browserInitialization.binds],
    steps: [...initialization.steps, ...browserInitialization.steps, ...cookieAttackerInitialization.steps],
  },
  actions: [...actions, ...attackerActions],
  actors: [browser, cookieAttacker],
  operations: browserOperations,
  actorActions: [...browserActions, ...cookieAttackerActions],
  exposures: cookieAttackerExposures,
  invariants: [...invariants, ...clientDocumentInvariants, ...browserInvariants, ...cookieAttackerInvariants],
  reaches: [...reaches, ...clientDocumentReaches, ...browserReaches, ...cookieAttackerReaches],
  typeAbstractions,
  fnAbstractions: [...fnAbstractions, requestExpiryAbstraction],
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
  reachAcrOmitted: 2,
  reachPlainRejected: 1,
  reachStateReturned: 1,
  reachErrorWithState: 1,
  reachNonOidcRejected: 1,
  reachScopeWithoutOpenidRejected: 1,
  reachInjectionWithoutPkce: 4,
  reachInjectionWithChosenChallenge: 4,
  reachDocumentRejected: 1,
  reachDocumentExchange: 2,
  reachDocumentChangedExchange: 3,
  reachAttackerDocumentExchange: 3,
};

export const reachesWithoutDepth: readonly string[] = [
  "reachLogin",
  "reachConsent",
  "reachSelectAccount",
  "reachCreate",
  "reachReplayRevoked",
  "reachForeignReplayKept",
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
  "reachAcrReturned",
  "reachUserInfoClaims",
  "reachAccountMismatch",
  "reachTokenExpired",
  "reachScopeUpgrade",
  "reachUnregisteredScopeDropped",
  "reachStolenToken",
  "reachAttackerExchange",
  "reachTabCompleted",
  "reachTwoTabsCompleted",
  "reachRefusedScreen",
  "reachSignedInIssuance",
  "reachVictimSignsInWithPlantedCookie",
  "reachVictimLoginBesideAttacker",
  "reachAttackerReceivesOwnCode",
  "reachAttackerLearnsVictimAccount",
  "reachVictimConsentsToAttackerRequest",
  "reachPendingExpired",
  "reachIssuedExpired",
  "reachFailedExpired",
  "reachRequestCookiesOverLimit",
  "reachUnusableRequestCookies",
];
