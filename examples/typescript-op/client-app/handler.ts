import { none, some } from "../../../generated/typescript/runtime.ts";
import type { Option } from "../../../generated/typescript/runtime.ts";
import { AuthorizationCode, ClientState, CodeChallenge, ErrorCode, PromptParam, ServerUri, successStatus } from "../../../generated/typescript/session.ts";
import { digestOf } from "../../../generated/typescript/std.ts";
import type { Clock } from "../host/clock.ts";
import { sentFrom } from "../host/csrf.ts";
import type { Random } from "../host/random.ts";
import { maxAgeParser } from "../http/authorize.ts";
import { attributes, readCookie } from "../http/cookies.ts";
import { createDispatcher } from "../http/dispatch.ts";
import type { Handler, Methods } from "../http/dispatch.ts";
import type { Incoming } from "../http/incoming.ts";
import { noParameters, read } from "../http/parameters.ts";
import type { RequestParameters } from "../http/parameters.ts";
import { htmlResponse } from "../http/responses.ts";
import { undecided } from "../http/undecided.ts";
import { lookup, mapOption, orElse } from "../option.ts";
import type { OpenStore } from "../store/memory.ts";
import { createProviderConnection } from "./provider.ts";
import type { ClientSettings, LoginFailure, Send } from "./provider.ts";
import { attemptLifetime, ClientAppState, LoginAttempt } from "./state.ts";
import type { Callback, CallbackResult, Login } from "./state.ts";
import { AttemptId, AttemptSecret, createClientIssuance, LoginId, LoginSecret } from "./values.ts";
import { createClientViews } from "./views.ts";

export type ClientAppDependencies = {
  readonly settings: ClientSettings;
  readonly send: Send;
  readonly openStore: OpenStore;
  readonly clock: Clock;
  readonly random: Random;
  readonly reportError: (error: unknown) => void;
};

const attemptCookie = (state: ClientState): string => `__Host-saniwa-client-attempt-${digestOf(state)}`;
const loginCookie = "__Host-saniwa-client-login";
const cookie = (name: string, secret: AttemptSecret | LoginSecret): string => `${name}=${secret.reveal()}; ${attributes}`;
const removed = (name: string): string => `${name}=; ${attributes}; Max-Age=0`;

const resultOf = (query: RequestParameters): CallbackResult => {
  const code = read(query, "code", AuthorizationCode);
  const error = read(query, "error", ErrorCode);
  if (code.malformed || error.malformed || code.value.kind === error.value.kind) return { kind: "Unreadable" };
  if (code.value.kind === "Some") return { kind: "CodeReceived", value: code.value.value };
  return error.value.kind === "Some" ? { kind: "ErrorReceived", value: error.value.value } : { kind: "Unreadable" };
};

const callbackOf = (query: RequestParameters): Callback => ({
  state: read(query, "state", ClientState).value,
  issuer: read(query, "iss", ServerUri).value,
  result: resultOf(query),
});

export const createClientApp = ({ settings, send, openStore, clock, random, reportError }: ClientAppDependencies): Handler => {
  const { issuer, id, redirectUri } = settings;
  const callback = new URL(redirectUri);
  const issue = createClientIssuance(random);
  const store = openStore(ClientAppState.initial(), (state) => ClientAppState.at(state, clock()));
  const provider = createProviderConnection(settings, send, reportError);
  const views = createClientViews(ServerUri.from(`${issuer.replace(/\/$/u, "")}/account`));

  const loginIdOf = (headers: Headers): Option<LoginId> => mapOption(readCookie(headers, loginCookie, LoginSecret), LoginId.of);
  const loginOf = (headers: Headers): Option<Login> => {
    const found = loginIdOf(headers);
    return found.kind === "Some" ? store.read(({ logins }) => lookup(logins, found.value)) : none();
  };

  const failed = (failure: LoginFailure, cookies: readonly string[]): Response => {
    const body = views.loginFailed(failure);
    return failure === "ProviderUnreachable" ? undecided.providerUnavailable(body, cookies) : undecided.loginRejected(body, cookies);
  };

  const show = async ({ headers }: Incoming): Promise<Response> => {
    const login = loginOf(headers);
    return htmlResponse(successStatus, login.kind === "Some" ? views.loggedIn(login.value) : views.loggedOut(), []);
  };

  const start = async ({ headers, form }: Incoming): Promise<Response> => {
    if (!sentFrom(headers, callback.origin)) return undecided.untrustedOrigin();
    const parameters = orElse(form, () => noParameters);
    const prompt = read(parameters, "prompt", PromptParam);
    const maxAge = read(parameters, "max_age", maxAgeParser);
    if (prompt.malformed || maxAge.malformed) return undecided.unreadableRequest();
    const metadata = await provider.metadata();
    if (metadata.kind === "Err") return failed(metadata.value, []);
    const attempt = LoginAttempt.of({ state: issue.state(), nonce: issue.nonce(), verifier: issue.verifier(), maxAge: maxAge.value, startedAt: clock() });
    const secret = issue.attemptSecret();
    store.transact((state) => ({ state: ClientAppState.start(state, AttemptId.of(secret), attempt), value: undefined }));
    const destination = new URL(metadata.value.authorization);
    const query = {
      client_id: id,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid profile",
      state: attempt.state,
      nonce: attempt.nonce,
      code_challenge: CodeChallenge.from(digestOf(attempt.verifier)),
      code_challenge_method: "S256",
      ...(prompt.value.kind === "Some" ? { prompt: prompt.value.value } : {}),
      ...(maxAge.value.kind === "Some" ? { max_age: String(maxAge.value.value) } : {}),
    };
    for (const [name, value] of Object.entries(query)) destination.searchParams.set(name, value);
    return undecided.seeOther(destination.href, [`${cookie(attemptCookie(attempt.state), secret)}; Max-Age=${attemptLifetime}`]);
  };

  const receive = async ({ headers, query }: Incoming): Promise<Response> => {
    const received = callbackOf(query);
    const name = mapOption(received.state, attemptCookie);
    const secret = name.kind === "Some" ? readCookie(headers, name.value, AttemptSecret) : none<AttemptSecret>();
    if (name.kind === "None" || secret.kind === "None") return undecided.loginRejected(views.callbackFailed({ kind: "AttemptNotFound" }), []);
    const accepted = store.transact((state) => ClientAppState.receive(state, AttemptId.of(secret.value), received, issuer));
    if (accepted.kind === "Err") {
      const pending = accepted.value.kind === "AttemptNotFound" || accepted.value.kind === "StateMismatch";
      return undecided.loginRejected(views.callbackFailed(accepted.value), pending ? [] : [removed(name.value)]);
    }
    const login = await provider.logIn(accepted.value, clock);
    if (login.kind === "Err") return failed(login.value, [removed(name.value)]);
    const loginSecret = issue.loginSecret();
    const previous = loginIdOf(headers);
    store.transact((state) => {
      const current = previous.kind === "Some" ? ClientAppState.logOut(state, previous.value) : state;
      return { state: ClientAppState.logIn(current, LoginId.of(loginSecret), login.value), value: undefined };
    });
    return undecided.seeOther("/", [cookie(loginCookie, loginSecret), removed(name.value)]);
  };

  const end = async ({ headers }: Incoming): Promise<Response> => {
    if (!sentFrom(headers, callback.origin)) return undecided.untrustedOrigin();
    const found = loginIdOf(headers);
    if (found.kind === "Some") store.transact((state) => ({ state: ClientAppState.logOut(state, found.value), value: undefined }));
    return undecided.seeOther("/", [removed(loginCookie)]);
  };

  const routes: ReadonlyMap<string, Methods> = new Map<string, Methods>([
    ["/", new Map([["GET", show]])],
    ["/login", new Map([["POST", start]])],
    [callback.pathname, new Map([["GET", receive]])],
    ["/logout", new Map([["POST", end]])],
  ]);
  return createDispatcher((path) => {
    const methods = routes.get(path);
    return methods === undefined ? none() : some(methods);
  }, reportError);
};
