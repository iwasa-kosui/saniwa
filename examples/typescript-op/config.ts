import { idType, int, some, ValueMap } from "../../generated/typescript/runtime.ts";
import type { Brand, Int } from "../../generated/typescript/runtime.ts";
import { AcrValue, AuthenticationContext, create, Duration, Endpoints, ServerUri } from "../../generated/typescript/session.ts";
import type { ClientId, ClientRegistration } from "../../generated/typescript/session.ts";
import { standardExterns } from "../../generated/typescript/standard.ts";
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

export type ProviderConfig = {
  readonly issuer: ServerUri;
  readonly baseUrl: string;
  readonly endpoints: Endpoints;
  readonly clientNames: ValueMap<ClientId, ClientName>;
  readonly requestLifetime: Duration;
  readonly rules: Rules;
  readonly browserOrigins: BrowserOrigins;
};

export const createProviderConfig = (issuer: ServerUri, clients: readonly RegisteredClient[], satisfiedByLoginsAfter: Int): ProviderConfig => {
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
  });
  return { issuer, baseUrl, endpoints, clientNames: ValueMap.from(clients.map(({ id, name }) => [id, name] as const)), requestLifetime, rules, browserOrigins: BrowserOrigins.of(clients.map(({ registration }) => registration), rules.effectiveApplicationType) };
};
