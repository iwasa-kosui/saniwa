import { createServer } from "node:https";
import type { Server } from "node:https";
import type { Socket } from "node:net";
import { err, ok } from "../../../generated/typescript/runtime.ts";
import type { Result } from "../../../generated/typescript/runtime.ts";
import type { Handler } from "../http/dispatch.ts";
import type { Certificate } from "./certificate.ts";
import { createListener } from "./node-http.ts";
import type { LoopbackAddress } from "./settings.ts";

const maxHeaderSize = 256 * 1024;

export type Site = {
  readonly certificate: Certificate;
  readonly addresses: readonly LoopbackAddress[];
  readonly port: number;
  readonly originOf: (port: number) => string;
  readonly handler: Handler;
  readonly reportError: (error: unknown) => void;
};

export type Listening = { readonly port: number; readonly close: () => Promise<void> };
export type ListenFailure = { readonly kind: "AddressInUse" | "ListenFailed"; readonly address: LoopbackAddress; readonly port: number };

type Binding = { readonly kind: "Bound"; readonly port: number } | { readonly kind: "AddressMissing" | "AddressInUse" | "ListenFailed" };

const failureOf = (error: Error): Binding => {
  const code = "code" in error ? error.code : undefined;
  if (code === "EADDRINUSE") return { kind: "AddressInUse" };
  return { kind: code === "EADDRNOTAVAIL" || code === "EAFNOSUPPORT" ? "AddressMissing" : "ListenFailed" };
};

const bind = (server: Server, address: LoopbackAddress, port: number): Promise<Binding> =>
  new Promise((resolve) => {
    const refuse = (error: Error): void => resolve(failureOf(error));
    server.once("error", refuse);
    server.listen(port, address, () => {
      server.off("error", refuse);
      const bound = server.address();
      resolve(bound === null || typeof bound === "string" ? { kind: "ListenFailed" } : { kind: "Bound", port: bound.port });
    });
  });

type Opened = { readonly server: Server; readonly sockets: ReadonlySet<Socket> };

const openedWith = (server: Server): Opened => {
  const sockets = new Set<Socket>();
  server.on("connection", (socket: Socket) => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
  });
  return { server, sockets };
};

const close = ({ server, sockets }: Opened): Promise<void> =>
  new Promise((resolve, reject) => {
    server.close((error) => {
      if (error === undefined) resolve();
      else reject(error);
    });
    for (const socket of sockets) socket.destroy();
  });

export const listen = async ({ certificate, addresses, port: requested, originOf, handler, reportError }: Site): Promise<Result<Listening, ListenFailure>> => {
  const servers: Opened[] = [];
  const closeAll = async (): Promise<void> => {
    await Promise.all(servers.map(close));
  };
  let port = requested;
  for (const address of addresses) {
    const server = createServer({ ...certificate, maxHeaderSize, headersTimeout: 10_000, requestTimeout: 30_000 });
    server.on("request", (incoming, outgoing) => createListener(originOf(port), handler, reportError)(incoming, outgoing));
    const opened = openedWith(server);
    const binding = await bind(server, address, port);
    if (binding.kind === "AddressMissing" && address === "::1") continue;
    if (binding.kind !== "Bound") {
      await closeAll();
      return err({ kind: binding.kind === "AddressInUse" ? "AddressInUse" : "ListenFailed", address, port });
    }
    servers.push(opened);
    port = binding.port;
  }
  return ok({ port, close: closeAll });
};
