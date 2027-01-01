import { add, err, int, ok, ValueMap } from "../../../generated/typescript/runtime.ts";
import type { Int, Option, Result } from "../../../generated/typescript/runtime.ts";
import type {
  AccountId, AuthorizationCode, ClientState, CodeVerifier, Duration, ErrorCode, IdTokenClaims, Nonce, ServerUri,
} from "../../../generated/typescript/session.ts";
import type { Username } from "../host/accounts.ts";
import { lookup } from "../option.ts";
import type { Step } from "../store/memory.ts";
import type { AttemptId, LoginId } from "./values.ts";

export const attemptLifetime = int(600);

const attempt: unique symbol = Symbol("LoginAttempt");
export type LoginAttempt = {
  readonly [attempt]: true;
  readonly state: ClientState;
  readonly nonce: Nonce;
  readonly verifier: CodeVerifier;
  readonly maxAge: Option<Duration>;
  readonly startedAt: Int;
};
export const LoginAttempt = {
  of: (fields: Omit<LoginAttempt, typeof attempt>): LoginAttempt => ({ [attempt]: true, ...fields }),
};

export type UserInfoClaims = { readonly subject: AccountId; readonly preferredUsername: Option<Username> };

const login: unique symbol = Symbol("Login");
export type Login = { readonly [login]: true; readonly idToken: IdTokenClaims; readonly userInfo: UserInfoClaims };
export const Login = {
  of: (idToken: IdTokenClaims, userInfo: UserInfoClaims): Result<Login, "SubjectMismatch"> =>
    idToken.subject === userInfo.subject ? ok({ [login]: true, idToken, userInfo }) : err("SubjectMismatch"),
};

export type CallbackResult =
  | { readonly kind: "CodeReceived"; readonly value: AuthorizationCode }
  | { readonly kind: "ErrorReceived"; readonly value: ErrorCode }
  | { readonly kind: "Unreadable" };
export type Callback = { readonly state: Option<ClientState>; readonly issuer: Option<ServerUri>; readonly result: CallbackResult };

export type CallbackFailure =
  | { readonly kind: "AttemptNotFound" }
  | { readonly kind: "StateMismatch" }
  | { readonly kind: "IssuerMismatch" }
  | { readonly kind: "UnreadableCallback" }
  | { readonly kind: "ErrorReceived"; readonly value: ErrorCode };
export type Accepted = { readonly attempt: LoginAttempt; readonly code: AuthorizationCode };

const without = <K, V>(map: ValueMap<K, V>, key: K): ValueMap<K, V> => ValueMap.from([...map].filter(([existing]) => existing !== key));

const acceptedOf = (found: LoginAttempt, { issuer, result }: Callback, expected: ServerUri): Result<Accepted, CallbackFailure> => {
  if (issuer.kind === "None" || issuer.value !== expected) return err({ kind: "IssuerMismatch" });
  switch (result.kind) {
    case "CodeReceived":
      return ok({ attempt: found, code: result.value });
    case "ErrorReceived":
      return err(result);
    case "Unreadable":
      return err({ kind: "UnreadableCallback" });
  }
};

const client: unique symbol = Symbol("ClientAppState");
export type ClientAppState = {
  readonly [client]: true;
  readonly attempts: ValueMap<AttemptId, LoginAttempt>;
  readonly logins: ValueMap<LoginId, Login>;
};
export const ClientAppState = {
  initial: (): ClientAppState => ({ [client]: true, attempts: ValueMap.of(), logins: ValueMap.of() }),
  at: (current: ClientAppState, now: Int): ClientAppState => ({
    ...current,
    attempts: ValueMap.from([...current.attempts].filter(([, { startedAt }]) => now < add(startedAt, attemptLifetime))),
    logins: ValueMap.from([...current.logins].filter(([, { idToken }]) => now < idToken.expiresAt)),
  }),
  start: (current: ClientAppState, id: AttemptId, started: LoginAttempt): ClientAppState => ({ ...current, attempts: current.attempts.put(id, started) }),
  receive: (current: ClientAppState, id: AttemptId, callback: Callback, issuer: ServerUri): Step<ClientAppState, Result<Accepted, CallbackFailure>> => {
    const found = lookup(current.attempts, id);
    if (found.kind === "None") return { state: current, value: err({ kind: "AttemptNotFound" }) };
    if (callback.state.kind === "None" || callback.state.value !== found.value.state) return { state: current, value: err({ kind: "StateMismatch" }) };
    return { state: { ...current, attempts: without(current.attempts, id) }, value: acceptedOf(found.value, callback, issuer) };
  },
  logIn: (current: ClientAppState, id: LoginId, added: Login): ClientAppState => ({ ...current, logins: current.logins.put(id, added) }),
  logOut: (current: ClientAppState, id: LoginId): ClientAppState => ({ ...current, logins: without(current.logins, id) }),
};
