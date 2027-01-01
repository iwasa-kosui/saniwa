import { err, int, ok } from "../../../generated/typescript/runtime.ts";
import type { Result } from "../../../generated/typescript/runtime.ts";
import type { ServerUri } from "../../../generated/typescript/session.ts";
import { createDemo } from "../demo.ts";
import type { Demo } from "../demo.ts";
import type { Clock } from "../host/clock.ts";
import type { Random } from "../host/random.ts";
import type { Repeat } from "../host/timer.ts";
import type { Certificate } from "./certificate.ts";
import { createHttpsSend } from "./https-send.ts";
import { listen } from "./listen.ts";
import type { ListenFailure } from "./listen.ts";
import { clientAddresses, clientOrigin, providerAddresses, providerOrigin } from "./settings.ts";
import type { Ports } from "./settings.ts";

const sweepInterval = int(10);

export type StartDependencies = {
  readonly ports: Ports;
  readonly certificate: Certificate;
  readonly clock: Clock;
  readonly random: Random;
  readonly repeat: Repeat;
  readonly reportError: (error: unknown) => void;
};

export type Running = {
  readonly issuer: ServerUri;
  readonly application: ServerUri;
  readonly user: Demo["user"];
  readonly close: () => Promise<void>;
};

export const startServers = async ({ ports, certificate, clock, random, repeat, reportError }: StartDependencies): Promise<Result<Running, readonly ListenFailure[]>> => {
  const issuer = providerOrigin(ports.provider);
  const application = clientOrigin(ports.client);
  const demo = await createDemo({ issuer, clientOrigin: application, clock, random, reportError, connect: () => createHttpsSend(certificate.cert) });
  const attempts = await Promise.all([
    listen({ certificate, addresses: providerAddresses, port: ports.provider, originOf: providerOrigin, handler: demo.provider, reportError }),
    listen({ certificate, addresses: clientAddresses, port: ports.client, originOf: clientOrigin, handler: demo.client, reportError }),
  ]);
  const close = async (): Promise<void> => {
    await Promise.all(attempts.map((attempt) => (attempt.kind === "Ok" ? attempt.value.close() : undefined)));
  };
  const failures = attempts.flatMap((attempt) => (attempt.kind === "Err" ? [attempt.value] : []));
  if (failures.length > 0) {
    await close();
    return err(failures);
  }
  const sweep = (): void => {
    try {
      demo.sweep();
    } catch (error) {
      reportError(error);
    }
  };
  const stopSweeping = repeat(sweep, sweepInterval);
  return ok({
    issuer,
    application,
    user: demo.user,
    close: () => {
      stopSweeping();
      return close();
    },
  });
};
