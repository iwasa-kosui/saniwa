import { idType, int, ok, some, ValueMap, ValueSet } from "../../generated/typescript/runtime.ts";
import type { Brand, Int, Result } from "../../generated/typescript/runtime.ts";
import { AcrValue, AuthenticationContext, ClientIdMetadataDocuments, create, Duration, Endpoints, Scope, ServerUri } from "../../generated/typescript/session.ts";
import type { ClientId, ClientRegistration } from "../../generated/typescript/session.ts";
import { standardExterns } from "../../generated/typescript/standard.ts";
import { RequestCapacity } from "./domain/authorization-limits.ts";
import type { InvalidCapacity } from "./domain/authorization-limits.ts";
import { ThrottlePolicy } from "./domain/login-throttle.ts";
import type { InvalidThrottle } from "./domain/login-throttle.ts";
import { ResponseProtection } from "./domain/response-protection.ts";
import type { InvalidOpenerPolicy, InvalidTransportSecurity, OpenerPolicy, TransportSecurityInput } from "./domain/response-protection.ts";
import { BrowserOrigins } from "./browser-origins.ts";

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
  readonly usernameAndSource: WindowSettings;
  readonly source: WindowSettings;
  readonly username: WindowSettings;
  readonly registration: WindowSettings;
  readonly authorization: WindowSettings;
};

export const defaultLoginThrottle: LoginThrottleSettings = {
  usernameAndSource: { attempts: 5, windowSeconds: 900 },
  source: { attempts: 30, windowSeconds: 900 },
  username: { attempts: 100, windowSeconds: 3600 },
  registration: { attempts: 10, windowSeconds: 3600 },
  authorization: { attempts: 300, windowSeconds: 600 },
};

export const defaultRequestCapacity = 10_000;

export type ProviderConfig = {
  readonly issuer: ServerUri;
  readonly baseUrl: string;
  readonly endpoints: Endpoints;
  readonly clientNames: ValueMap<ClientId, ClientName>;
  readonly requestLifetime: Duration;
  readonly rules: Rules;
  readonly loginThrottle: ThrottlePolicy;
  readonly requestCapacity: RequestCapacity;
  readonly browserOrigins: BrowserOrigins;
  readonly protection: ResponseProtection;
};

export const createProviderConfig = (
  issuer: ServerUri, clients: readonly RegisteredClient[], transportSecuritySetting: TransportSecurityInput, satisfiedByLoginsAfter: Int,
  throttleSettings: LoginThrottleSettings = defaultLoginThrottle, capacitySetting: number = defaultRequestCapacity, openerPolicy?: OpenerPolicy,
): Result<ProviderConfig, InvalidTransportSecurity | InvalidOpenerPolicy | InvalidThrottle | InvalidCapacity> => {
  const protection = ResponseProtection.parse(transportSecuritySetting, openerPolicy, issuer);
  if (protection.kind === "Err") return protection;
  const loginThrottle = ThrottlePolicy.parse(throttleSettings);
  if (loginThrottle.kind === "Err") return loginThrottle;
  const requestCapacity = RequestCapacity.parse(capacitySetting);
  if (requestCapacity.kind === "Err") return requestCapacity;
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
    authenticationContext: some(AuthenticationContext.of({ value: AcrValue.from(`${baseUrl}/acr/password`), satisfiedByLoginsAfter })),
    registeredClients: ValueMap.from(clients.map(({ id, registration }) => [id, registration] as const)),
    endpoints,
    clientIdMetadataDocuments: ClientIdMetadataDocuments.Disabled,
    documentClientScopes: ValueSet.of(Scope.Openid),
  });
  const clientNames = ValueMap.from(clients.map(({ id, name }) => [id, name] as const));
  const browserOrigins = BrowserOrigins.of(clients.map(({ registration }) => registration), rules.effectiveApplicationType);
  return ok({
    issuer, baseUrl, endpoints, clientNames, requestLifetime, rules, loginThrottle: loginThrottle.value, requestCapacity: requestCapacity.value,
    browserOrigins, protection: protection.value,
  });
};
