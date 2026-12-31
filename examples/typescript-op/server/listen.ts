import { createServer } from "node:https";
import type { AddressInfo } from "node:net";
import type { Handler } from "../http/dispatch.ts";
import type { Certificate } from "./certificate.ts";
import { createListener } from "./node-http.ts";
import { loopbackAddress } from "./settings.ts";

const maxHeaderSize = 256 * 1024;

export type Listening = {
  readonly port: number;
  readonly serve: (origin: string, handler: Handler, reportError: (error: unknown) => void) => void;
  readonly close: () => Promise<void>;
};

const portOf = (address: string | AddressInfo | null): number => {
  if (address === null || typeof address === "string") throw new Error("待ち受けのポートがありません");
  return address.port;
};

export const listen = async ({ key, cert }: Certificate, port: number): Promise<Listening> => {
  const server = createServer({ key, cert, maxHeaderSize, headersTimeout: 10_000, requestTimeout: 30_000 });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, loopbackAddress, () => {
      server.off("error", reject);
      resolve();
    });
  });
  return {
    port: portOf(server.address()),
    serve: (origin, handler, reportError) => {
      server.on("request", createListener(origin, handler, reportError));
    },
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => {
          if (error === undefined) resolve();
          else reject(error);
        });
        server.closeAllConnections();
      }),
  };
};
