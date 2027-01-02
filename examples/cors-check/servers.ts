import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { err, int, ok, some, ValueSet } from "../../generated/typescript/runtime.ts";
import type { Result } from "../../generated/typescript/runtime.ts";
import {
  AccountId, ApplicationType, ClientAuthentication, ClientId, ClientRegistration, RedirectUri, Scope,
} from "../../generated/typescript/session.ts";
import type { ServerUri } from "../../generated/typescript/session.ts";
import { base64url } from "../../generated/typescript/std.ts";
import { ClientName } from "../typescript-op/config.ts";
import type { RegisteredClient } from "../typescript-op/config.ts";
import { createOpenIdProvider } from "../typescript-op/demo.ts";
import type { User } from "../typescript-op/demo.ts";
import { TransportSecurity } from "../typescript-op/domain/response-protection.ts";
import { Password, Username } from "../typescript-op/host/accounts.ts";
import { systemClock } from "../typescript-op/host/clock.ts";
import { generateSigningKey } from "../typescript-op/host/keys.ts";
import { systemRandom } from "../typescript-op/host/random.ts";
import { systemRepeat } from "../typescript-op/host/timer.ts";
import { createCertificate } from "../typescript-op/server/certificate.ts";
import type { Certificate, CertificateFailure } from "../typescript-op/server/certificate.ts";
import { listen } from "../typescript-op/server/listen.ts";
import type { ListenFailure } from "../typescript-op/server/listen.ts";
import { clientAddresses, clientOrigin, providerAddresses, providerOrigin } from "../typescript-op/server/settings.ts";
import { createMemoryStore } from "../typescript-op/store/memory.ts";
import { createMemoryThrottleStore } from "../typescript-op/store/throttle.ts";
import { createPage } from "./page.ts";

const providerPort = 18443;
const registeredPort = 18444;
const unregisteredPort = 18445;
const sweepInterval = int(10);

export type Origins = { readonly provider: ServerUri; readonly registered: ServerUri; readonly unregistered: ServerUri };

export type Running = {
  readonly certificate: Certificate;
  readonly origins: Origins;
  readonly user: User;
  readonly close: () => Promise<void>;
};

export type StartFailure =
  | { readonly kind: "CertificateUnavailable"; readonly reason: CertificateFailure }
  | { readonly kind: "ProviderRejected" }
  | { readonly kind: "ListenRefused"; readonly failures: readonly ListenFailure[] };

export const startServers = async (reportError: (error: unknown) => void): Promise<Result<Running, StartFailure>> => {
  const certificate = await createCertificate(join(import.meta.dirname, "..", "typescript-op", ".local"));
  if (certificate.kind === "Err") return err({ kind: "CertificateUnavailable", reason: certificate.value });

  const origins: Origins = {
    provider: providerOrigin(providerPort),
    registered: clientOrigin(registeredPort),
    unregistered: clientOrigin(unregisteredPort),
  };
  const redirectUri = RedirectUri.from(`${origins.registered}/callback`);
  const client: RegisteredClient = {
    id: ClientId.from("cors-check-client"),
    name: ClientName.from("CORS 確認用クライアント"),
    registration: ClientRegistration.of({
      applicationType: some(ApplicationType.Web),
      redirectUris: ValueSet.of(redirectUri),
      authentication: ClientAuthentication.NoAuthentication,
      scopes: ValueSet.of(Scope.Openid, Scope.Profile),
    }),
  };
  const user = { id: AccountId.from("cors-check-user"), username: Username.from("demo"), password: Password.from(base64url(systemRandom(16))) };
  const provider = await createOpenIdProvider({
    issuer: origins.provider, users: [user], clients: [client], signingKey: await generateSigningKey(), openStore: createMemoryStore,
    openThrottleStore: createMemoryThrottleStore, clock: systemClock, random: systemRandom, reportError, transportSecurity: TransportSecurity.NotSent,
  });
  if (provider.kind === "Err") return err({ kind: "ProviderRejected" });
  const { handler, sweep } = provider.value;

  const script = await readFile(join(import.meta.dirname, "app.js"), "utf8");
  const page = createPage({ issuer: origins.provider, client: client.id, redirectUri, script, reportError });
  const site = { certificate: certificate.value, reportError };
  const attempts = await Promise.all([
    listen({ ...site, addresses: providerAddresses, port: providerPort, originOf: providerOrigin, handler }),
    listen({ ...site, addresses: clientAddresses, port: registeredPort, originOf: clientOrigin, handler: page }),
    listen({ ...site, addresses: clientAddresses, port: unregisteredPort, originOf: clientOrigin, handler: page }),
  ]);
  const close = async (): Promise<void> => {
    await Promise.all(attempts.map((attempt) => (attempt.kind === "Ok" ? attempt.value.close() : undefined)));
  };
  const failures = attempts.flatMap((attempt) => (attempt.kind === "Err" ? [attempt.value] : []));
  if (failures.length > 0) {
    await close();
    return err({ kind: "ListenRefused", failures });
  }

  const stopSweeping = systemRepeat(() => {
    try {
      sweep();
    } catch (error) {
      reportError(error);
    }
  }, sweepInterval);
  return ok({
    certificate: certificate.value,
    origins,
    user,
    close: () => {
      stopSweeping();
      return close();
    },
  });
};
