import { err, int, none, ok, ValueSet } from "../../generated/typescript/runtime.ts";
import type { Result } from "../../generated/typescript/runtime.ts";
import {
  AccountId, ClientAuthentication, ClientId, ClientRegistration, ClientSecret, OpSettings, PkceRequirement, RedirectUri,
} from "../../generated/typescript/session.ts";
import type { ServerUri } from "../../generated/typescript/session.ts";
import { standardExterns } from "../../generated/typescript/standard.ts";
import { base64url } from "../../generated/typescript/std.ts";
import { createClientApp } from "./client-app/handler.ts";
import type { Send } from "./client-app/provider.ts";
import { ClientName, createProviderConfig, haveDistinctIds } from "./config.ts";
import type { LoginThrottleSettings, RegisteredClient } from "./config.ts";
import type { InvalidCapacity } from "./domain/authorization-limits.ts";
import type { InvalidThrottle } from "./domain/login-throttle.ts";
import { TransportSecurity } from "./domain/response-protection.ts";
import type { InvalidOpenerPolicy, InvalidTransportSecurity, OpenerPolicy, TransportSecurityInput } from "./domain/response-protection.ts";
import { ProviderState } from "./execution/state.ts";
import { createSweep } from "./execution/sweep.ts";
import { createHandler } from "./handler.ts";
import { Account, AccountDirectory, Password, Username } from "./host/accounts.ts";
import type { AccountRegistrationFailure } from "./host/accounts.ts";
import type { Clock } from "./host/clock.ts";
import { generateSigningKey } from "./host/keys.ts";
import type { SigningKey } from "./host/keys.ts";
import { hashPassword } from "./host/passwords.ts";
import { createIssuance } from "./host/random.ts";
import type { Random } from "./host/random.ts";
import type { Handler } from "./http/dispatch.ts";
import { createMemoryStore } from "./store/memory.ts";
import type { OpenStore } from "./store/memory.ts";
import { createMemoryThrottleStore } from "./store/throttle.ts";
import type { OpenThrottleStore } from "./store/throttle.ts";

export type User = { readonly id: AccountId; readonly username: Username; readonly password: Password };

export type OpenIdProviderDependencies = {
  readonly issuer: ServerUri;
  readonly users: readonly User[];
  readonly clients: readonly RegisteredClient[];
  readonly signingKey: SigningKey;
  readonly openStore: OpenStore;
  readonly openThrottleStore: OpenThrottleStore;
  readonly clock: Clock;
  readonly random: Random;
  readonly reportError: (error: unknown) => void;
  readonly transportSecurity: TransportSecurityInput;
  readonly loginThrottle?: LoginThrottleSettings;
  readonly requestCapacity?: number;
  readonly openerPolicy?: OpenerPolicy;
};

export type OpenIdProvider = { readonly handler: Handler; readonly sweep: () => void };

export type OpenIdProviderFailure =
  | AccountRegistrationFailure | "ClientIdentifierTaken" | InvalidTransportSecurity | InvalidOpenerPolicy | InvalidThrottle | InvalidCapacity;

export const composeOpenIdProvider = async (
  settings: OpSettings,
  {
    issuer, users, clients, signingKey, openStore, openThrottleStore, clock, random, reportError, transportSecurity, loginThrottle, requestCapacity, openerPolicy,
  }: OpenIdProviderDependencies,
): Promise<Result<OpenIdProvider, OpenIdProviderFailure>> => {
  if (!haveDistinctIds(clients)) return err("ClientIdentifierTaken");
  const config = createProviderConfig(issuer, clients, transportSecurity, loginThrottle, requestCapacity, openerPolicy);
  if (config.kind === "Err") return config;
  const issue = createIssuance(random);
  let directory = AccountDirectory.empty();
  for (const { id, username, password } of users) {
    const registered = AccountDirectory.register(directory, Account.of(id, username, await hashPassword(password, issue.salt())));
    if (registered.kind === "Err") return err(registered.value);
    directory = registered.value;
  }

  const initial = ProviderState.initial(settings, directory, int(clock()));
  const store = openStore(initial, (state) => ProviderState.at(state, clock()));
  const throttleStore = openThrottleStore();
  const handler = createHandler({ config: config.value, store, throttleStore, signingKey, clock, random, reportError });
  return ok({ handler, sweep: createSweep(config.value, store, throttleStore, clock) });
};

export const createOpenIdProvider = (dependencies: OpenIdProviderDependencies) =>
  composeOpenIdProvider(OpSettings.of({ pkce: PkceRequirement.AllClients }), dependencies);

export type DemoClientDependencies = {
  readonly issuer: ServerUri;
  readonly clientOrigin: ServerUri;
  readonly secret: ClientSecret;
  readonly openStore: OpenStore;
  readonly clock: Clock;
  readonly random: Random;
  readonly reportError: (error: unknown) => void;
};

export type DemoClient = { readonly registration: RegisteredClient; readonly connect: (send: Send) => Handler };

export const createDemoClient = ({ issuer, clientOrigin, secret, openStore, clock, random, reportError }: DemoClientDependencies): DemoClient => {
  const id = ClientId.from("demo-client");
  const redirectUri = RedirectUri.from(`${clientOrigin}/callback`);
  const registration = ClientRegistration.of({
    applicationType: none(),
    redirectUris: ValueSet.of(redirectUri),
    authentication: ClientAuthentication.SecretBasic(standardExterns.digestClientSecret(secret)),
  });
  return {
    registration: { id, name: ClientName.from("デモ用クライアント"), registration },
    connect: (send) => createClientApp({ settings: { issuer, id, secret, redirectUri }, send, openStore, clock, random, reportError }),
  };
};

export type DemoDependencies = {
  readonly issuer: ServerUri;
  readonly clientOrigin: ServerUri;
  readonly clock: Clock;
  readonly random: Random;
  readonly reportError: (error: unknown) => void;
  readonly connect: (provider: Handler) => Send;
};

export type Demo = {
  readonly provider: Handler;
  readonly client: Handler;
  readonly sweep: () => void;
  readonly user: User;
};

export const createDemo = async ({ issuer, clientOrigin, clock, random, reportError, connect }: DemoDependencies): Promise<Demo> => {
  const user = { id: AccountId.from("demo-user"), username: Username.from("demo"), password: Password.from(base64url(random(16))) };
  const secret = ClientSecret.from(base64url(random(32)));
  const client = createDemoClient({ issuer, clientOrigin, secret, openStore: createMemoryStore, clock, random, reportError });
  const provider = await createOpenIdProvider({
    issuer, users: [user], clients: [client.registration], signingKey: await generateSigningKey(),
    openStore: createMemoryStore, openThrottleStore: createMemoryThrottleStore, clock, random, reportError, transportSecurity: TransportSecurity.NotSent,
  });
  if (provider.kind === "Err") throw new Error("デモの利用者を登録できません");
  const { handler, sweep } = provider.value;
  return { provider: handler, client: client.connect(connect(handler)), sweep, user };
};
