import { int, none, ValueSet } from "../../generated/typescript/runtime.ts";
import {
  ClientAuthentication, ClientId, ClientRegistration, ClientSecret, OpSettings, PkceRequirement, RedirectUri,
} from "../../generated/typescript/session.ts";
import type { ServerUri } from "../../generated/typescript/session.ts";
import { standardExterns } from "../../generated/typescript/standard.ts";
import { base64url } from "../../generated/typescript/std.ts";
import { createClientApp } from "./client-app/handler.ts";
import type { Send } from "./client-app/provider.ts";
import { ClientName, createProviderConfig } from "./config.ts";
import { ProviderState } from "./execution/state.ts";
import { createSweep } from "./execution/sweep.ts";
import { createHandler } from "./handler.ts";
import { Account, AccountDirectory, Password, Username } from "./host/accounts.ts";
import type { Clock } from "./host/clock.ts";
import { generateSigningKey } from "./host/keys.ts";
import { hashPassword } from "./host/passwords.ts";
import { createIssuance } from "./host/random.ts";
import type { Random } from "./host/random.ts";
import type { Handler } from "./http/dispatch.ts";
import { createMemoryStore } from "./store/memory.ts";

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
  readonly user: { readonly username: Username; readonly password: Password };
};

export const createDemo = async ({ issuer, clientOrigin, clock, random, reportError, connect }: DemoDependencies): Promise<Demo> => {
  const issue = createIssuance(random);
  const user = { username: Username.from("demo"), password: Password.from(base64url(random(16))) };
  const directory = AccountDirectory.register(
    AccountDirectory.empty(),
    Account.of(issue.accountId(), user.username, await hashPassword(user.password, issue.salt())),
  );
  if (directory.kind === "Err") throw new Error("デモの利用者を登録できません");

  const id = ClientId.from("demo-client");
  const secret = ClientSecret.from(base64url(random(32)));
  const redirectUri = RedirectUri.from(`${clientOrigin}/callback`);
  const registration = ClientRegistration.of({
    applicationType: none(),
    redirectUris: ValueSet.of(redirectUri),
    authentication: ClientAuthentication.SecretBasic(standardExterns.digestClientSecret(secret)),
  });

  const initial = ProviderState.initial(OpSettings.of({ pkce: PkceRequirement.AllClients }), directory.value, int(clock()));
  const config = createProviderConfig(issuer, [{ id, name: ClientName.from("デモ用クライアント"), registration }]);
  const store = createMemoryStore(initial, (state) => ProviderState.at(state, clock()));
  const provider = createHandler({ config, store, signingKey: await generateSigningKey(), random, reportError });
  const client = createClientApp({ settings: { issuer, id, secret, redirectUri }, send: connect(provider), clock, random, reportError });
  return { provider, client, sweep: createSweep(config, store), user };
};
