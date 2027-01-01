import { err, none, ValueMap } from "../../../generated/typescript/runtime.ts";
import type { Int, Result } from "../../../generated/typescript/runtime.ts";
import {
  ChallengeMethodParam, ClientId, ClientState, CodeChallenge, Duration, Nonce, PromptParam, RedirectUri, RequestObjectUse, ResponseTypeParam, ScopeParam,
} from "../../../generated/typescript/session.ts";
import type { AccountId, ServerUri } from "../../../generated/typescript/session.ts";
import type { Rules } from "../config.ts";
import { ParameterBytesLimit } from "../domain/authorization-limits.ts";
import type { RequestSource } from "../domain/request-source.ts";
import type { BrowserOperations } from "../execution/browser.ts";
import type { ThrottleOperations } from "../execution/throttle.ts";
import { sentByNavigation } from "../host/csrf.ts";
import type { Issuance } from "../host/random.ts";
import { mapOption, orElse } from "../option.ts";
import { hasLoginCookie, readLoginCookie, readRequestCookies, removedCookie, removedRequestCookie, requestCookie } from "./cookies.ts";
import type { Incoming } from "./incoming.ts";
import type { Pages } from "./pages.ts";
import { hasRepeated, noParameters, read, readOr } from "./parameters.ts";
import type { RequestParameters, TextParser } from "./parameters.ts";
import { undecided } from "./undecided.ts";

export const maxAgeParser: TextParser<Duration> = {
  parse: (input) => (typeof input === "string" && /^[0-9]+$/u.test(input) ? Duration.parse(Number(input)) : err("秒数ではありません")),
};

const requestObjectOf = (parameters: RequestParameters): RequestObjectUse => {
  if (parameters.has("request")) return RequestObjectUse.Request;
  return parameters.has("request_uri") ? RequestObjectUse.RequestUri : RequestObjectUse.Absent;
};

const readQuery = (parameters: RequestParameters, readHint: (text: string) => Result<AccountId, unknown>) => {
  const prompt = readOr(parameters, "prompt", PromptParam, PromptParam.from(""));
  const maxAge = read(parameters, "max_age", maxAgeParser);
  const hint = read(parameters, "id_token_hint", { parse: (input) => (typeof input === "string" ? readHint(input) : err<AccountId, unknown>("文字列ではありません")) });
  const challenge = read(parameters, "code_challenge", CodeChallenge);
  const challengeMethod = readOr(parameters, "code_challenge_method", ChallengeMethodParam, ChallengeMethodParam.from(""));
  const nonce = read(parameters, "nonce", Nonce);
  const clientState = read(parameters, "state", ClientState);
  const responseType = readOr(parameters, "response_type", ResponseTypeParam, ResponseTypeParam.from(""));
  const scope = readOr(parameters, "scope", ScopeParam, ScopeParam.from(""));
  const readings = [prompt, maxAge, hint, challenge, challengeMethod, nonce, clientState, responseType, scope];
  return {
    raw: prompt.value,
    maxAge: maxAge.value,
    hint: hint.value,
    challenge: challenge.value,
    challengeMethod: challengeMethod.value,
    nonce: nonce.value,
    clientState: clientState.value,
    responseType: responseType.value,
    scope: scope.value,
    requestObject: requestObjectOf(parameters),
    malformed: hasRepeated(parameters) || readings.some((reading) => reading.malformed),
  };
};

type Dependencies = {
  readonly rules: Rules;
  readonly authorizationEndpoint: ServerUri;
  readonly operations: BrowserOperations;
  readonly throttle: ThrottleOperations;
  readonly pages: Pages;
  readonly issue: Issuance;
  readonly readHint: (text: string) => Result<AccountId, unknown>;
};

export const createAuthorize = ({ rules, authorizationEndpoint, operations, throttle, pages, issue, readHint }: Dependencies) => {
  const authorize = async (headers: Headers, source: RequestSource, parameters: RequestParameters): Promise<Response> => {
    const destination = rules.readDestination(read(parameters, "client_id", ClientId).value, read(parameters, "redirect_uri", RedirectUri).value);
    if (destination.kind === "Err") return pages.error(rules.errorPage(destination.value));
    const reserved = throttle.reserveAuthorization(source);
    if (reserved.kind === "Err") return undecided.tooManyAuthorizations(reserved.value.retryAfter);
    const browser = rules.browserIdOf(orElse(readLoginCookie(headers), issue.browserSecret));
    const { client, redirectUri } = destination.value;
    const { identified, unidentified } = readRequestCookies(headers);
    const sent = ValueMap.from(identified.map(([rid, secret]) => [rid, mapOption(secret, rules.requestBindingOf)] as const));
    const opened = operations.start(browser, sent, { client, uri: redirectUri, ...readQuery(parameters, readHint), document: none() });
    if (opened.kind === "Err") {
      throttle.withdrawAuthorization(reserved.value);
      return undecided.overCapacity();
    }
    const started = opened.value;
    const cookies = [
      ...orElse(mapOption(started.requestCookie, (issued) => [requestCookie(started.rid, issued)]), () => []),
      ...[...started.removedCookies].map(removedRequestCookie),
      ...unidentified.map(removedCookie),
    ];
    return pages.show(started.rid, started.page, cookies, none());
  };
  const admits = (size: Int) => ParameterBytesLimit.admits(ParameterBytesLimit.authorization, size);
  return {
    get: async ({ headers, source, query, querySize }: Incoming) => {
      if (!sentByNavigation(headers)) return undecided.embeddedAuthorization();
      return admits(querySize) ? authorize(headers, source, query) : undecided.queryTooLarge();
    },
    post: async ({ headers, source, form, formSize, encodedForm }: Incoming) => {
      if (!sentByNavigation(headers)) return undecided.embeddedAuthorization();
      if (!admits(formSize)) return undecided.formTooLarge();
      return hasLoginCookie(headers)
        ? authorize(headers, source, orElse(form, () => noParameters))
        : undecided.authorizeByGet(authorizationEndpoint, encodedForm);
    },
  };
};
