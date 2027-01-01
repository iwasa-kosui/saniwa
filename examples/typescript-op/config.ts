import { err, idType, int, ok, ValueMap } from "../../generated/typescript/runtime.ts";
import type { Brand, Result } from "../../generated/typescript/runtime.ts";
import { create, Duration, Endpoints, ServerUri } from "../../generated/typescript/session.ts";
import type { ClientId, ClientRegistration } from "../../generated/typescript/session.ts";
import { standardExterns } from "../../generated/typescript/standard.ts";
import { ThrottlePolicy, ThrottleRule } from "./domain/login-throttle.ts";
import type { InvalidThrottle } from "./domain/login-throttle.ts";

export type Rules = ReturnType<typeof create>;

export type ClientName = Brand<string, "ClientName">;
export const ClientName = idType<ClientName>("ClientName");

export type RegisteredClient = {
  readonly id: ClientId;
  readonly name: ClientName;
  readonly registration: ClientRegistration;
};

export const haveDistinctIds = (clients: readonly RegisteredClient[]) => new Set(clients.map(({ id }) => id)).size === clients.length;

type WindowSettings = { readonly attempts: number; readonly windowSeconds: number };

export type LoginThrottleSettings = {
  readonly usernameAndSource: WindowSettings & { readonly blockSeconds: number };
  readonly source: WindowSettings;
  readonly username: WindowSettings;
  readonly registration: WindowSettings;
  readonly verificationTimeoutSeconds: number;
};

export const defaultLoginThrottle: LoginThrottleSettings = {
  usernameAndSource: { attempts: 5, windowSeconds: 900, blockSeconds: 900 },
  source: { attempts: 30, windowSeconds: 900 },
  username: { attempts: 100, windowSeconds: 3600 },
  registration: { attempts: 10, windowSeconds: 3600 },
  verificationTimeoutSeconds: 30,
};

const throttlePolicyOf = (
  { usernameAndSource, source, username, registration, verificationTimeoutSeconds }: LoginThrottleSettings,
): Result<ThrottlePolicy, InvalidThrottle> => {
  const blockedForWindow = ({ attempts, windowSeconds }: WindowSettings) => ThrottleRule.parse(attempts, windowSeconds, windowSeconds);
  const pair = ThrottleRule.parse(usernameAndSource.attempts, usernameAndSource.windowSeconds, usernameAndSource.blockSeconds);
  const [bySource, byUsername, byRegistration] = [blockedForWindow(source), blockedForWindow(username), blockedForWindow(registration)];
  return pair.kind === "Ok" && bySource.kind === "Ok" && byUsername.kind === "Ok" && byRegistration.kind === "Ok"
    ? ThrottlePolicy.parse(
      { usernameAndSource: pair.value, source: bySource.value, username: byUsername.value, registration: byRegistration.value },
      verificationTimeoutSeconds,
    )
    : err("InvalidLoginThrottle");
};

export type ProviderConfig = {
  readonly issuer: ServerUri;
  readonly baseUrl: string;
  readonly endpoints: Endpoints;
  readonly clientNames: ValueMap<ClientId, ClientName>;
  readonly requestLifetime: Duration;
  readonly rules: Rules;
  readonly loginThrottle: ThrottlePolicy;
};

export const createProviderConfig = (
  issuer: ServerUri, clients: readonly RegisteredClient[], throttleSettings: LoginThrottleSettings = defaultLoginThrottle,
): Result<ProviderConfig, InvalidThrottle> => {
  const loginThrottle = throttlePolicyOf(throttleSettings);
  if (loginThrottle.kind === "Err") return loginThrottle;
  const baseUrl = issuer.replace(/\/$/u, "");
  const endpoints = Endpoints.of({
    authorization: ServerUri.from(`${baseUrl}/authorize`),
    token: ServerUri.from(`${baseUrl}/token`),
    userInfo: ServerUri.from(`${baseUrl}/userinfo`),
    jwks: ServerUri.from(`${baseUrl}/jwks`),
  });
  const requestLifetime = Duration.from(600);
  const rules = create(standardExterns, {
    codeLifetime: Duration.from(60),
    accessTokenLifetime: Duration.from(600),
    requestLifetime,
    requestCookieLimit: int(10),
    issuer,
    idTokenLifetime: Duration.from(3600),
    registeredClients: ValueMap.from(clients.map(({ id, registration }) => [id, registration] as const)),
    endpoints,
  });
  const clientNames = ValueMap.from(clients.map(({ id, name }) => [id, name] as const));
  return ok({ issuer, baseUrl, endpoints, clientNames, requestLifetime, rules, loginThrottle: loginThrottle.value });
};
