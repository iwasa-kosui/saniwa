import { none, ValueSet } from "../../../generated/typescript/runtime.ts";
import {
  AccountId, ClientAuthentication, ClientId, ClientRegistration, ClientSecret, OpSettings, PkceRequirement, Scope,
} from "../../../generated/typescript/session.ts";
import { standardExterns } from "../../../generated/typescript/standard.ts";
import { base64url } from "../../../generated/typescript/std.ts";
import { ClientName } from "../config.ts";
import type { LoginThrottleSettings, RegisteredClient } from "../config.ts";
import { composeOpenIdProvider } from "../demo.ts";
import type { OpenIdProvider, User } from "../demo.ts";
import { TransportSecurity } from "../domain/response-protection.ts";
import { Password, Username } from "../host/accounts.ts";
import type { Clock } from "../host/clock.ts";
import { generateSigningKey } from "../host/keys.ts";
import type { Random } from "../host/random.ts";
import { createMemoryStore } from "../store/memory.ts";
import { createMemoryThrottleStore } from "../store/throttle.ts";
import { conformanceAttributes } from "./attributes.ts";
import { conformanceIssuer, redirectUri } from "./settings.ts";

export type ClientCredentials = { readonly id: ClientId; readonly secret: ClientSecret };

export type Credentials = {
  readonly user: User;
  readonly clients: { readonly basic: ClientCredentials; readonly basic2: ClientCredentials; readonly post: ClientCredentials };
};

export type ConformanceDependencies = {
  readonly clock: Clock;
  readonly random: Random;
  readonly reportError: (error: unknown) => void;
};

const loginThrottle: LoginThrottleSettings = {
  usernameAndSource: { attempts: 1_000, windowSeconds: 900 },
  source: { attempts: 1_000, windowSeconds: 900 },
  username: { attempts: 1_000, windowSeconds: 3600 },
  registration: { attempts: 1_000, windowSeconds: 3600 },
  authorization: { attempts: 1_000, windowSeconds: 600 },
};

export type ConformanceProvider = OpenIdProvider & { readonly credentials: Credentials };

const openidOnly = ValueSet.of(Scope.Openid);
const everyScope = ValueSet.of(Scope.Openid, Scope.Profile, Scope.Email, Scope.Address, Scope.Phone);

const registrationOf = (
  { id, secret }: ClientCredentials, authenticationOf: typeof ClientAuthentication.SecretBasic, scopes: ClientRegistration["scopes"],
): RegisteredClient => ({
  id,
  name: ClientName.from("適合試験用クライアント"),
  registration: ClientRegistration.of({
    applicationType: none(),
    redirectUris: ValueSet.of(redirectUri),
    authentication: authenticationOf(standardExterns.digestClientSecret(secret)),
    scopes,
  }),
});

export const createConformanceProvider = async ({ clock, random, reportError }: ConformanceDependencies): Promise<ConformanceProvider> => {
  const user = {
    id: AccountId.from("conformance-user"), username: Username.from("conformance"), password: Password.from(base64url(random(16))), attributes: conformanceAttributes,
  };
  const issued = (id: string): ClientCredentials => ({ id: ClientId.from(id), secret: ClientSecret.from(base64url(random(32))) });
  const clients = { basic: issued("conformance-basic"), basic2: issued("conformance-basic2"), post: issued("conformance-post") };
  const provider = await composeOpenIdProvider(OpSettings.of({ pkce: PkceRequirement.PublicClients }), {
    issuer: conformanceIssuer,
    users: [user],
    clients: [
      registrationOf(clients.basic, ClientAuthentication.SecretBasic, everyScope),
      registrationOf(clients.basic2, ClientAuthentication.SecretBasic, openidOnly),
      registrationOf(clients.post, ClientAuthentication.SecretPost, openidOnly),
    ],
    signingKey: await generateSigningKey(),
    openStore: createMemoryStore,
    openThrottleStore: createMemoryThrottleStore,
    transportSecurity: TransportSecurity.NotSent,
    loginThrottle,
    clock,
    random,
    reportError,
  });
  if (provider.kind === "Err") throw new Error("適合試験の利用者を登録できません");
  return { ...provider.value, credentials: { user, clients } };
};
