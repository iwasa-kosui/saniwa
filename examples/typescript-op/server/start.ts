import { err, ok } from "../../../generated/typescript/runtime.ts";
import type { Result } from "../../../generated/typescript/runtime.ts";
import type { ServerUri } from "../../../generated/typescript/session.ts";
import { createDemo } from "../demo.ts";
import type { Demo } from "../demo.ts";
import type { Clock } from "../host/clock.ts";
import type { Random } from "../host/random.ts";
import type { Repeat } from "../host/timer.ts";
import type { Certificate } from "./certificate.ts";
import { createHttpsSend } from "./https-send.ts";
import type { ListenFailure } from "./listen.ts";
import { clientAddresses, clientOrigin, providerAddresses, providerOrigin } from "./settings.ts";
import type { Ports } from "./settings.ts";
import { openSites } from "./sites.ts";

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
  const opened = await openSites({
    sites: [
      { certificate, addresses: providerAddresses, port: ports.provider, originOf: providerOrigin, handler: demo.provider, reportError },
      { certificate, addresses: clientAddresses, port: ports.client, originOf: clientOrigin, handler: demo.client, reportError },
    ],
    sweep: demo.sweep,
    repeat,
    reportError,
  });
  if (opened.kind === "Err") return err(opened.value);
  return ok({ issuer, application, user: demo.user, close: opened.value.close });
};
