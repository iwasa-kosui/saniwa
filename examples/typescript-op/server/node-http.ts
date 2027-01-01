import type { IncomingMessage, ServerResponse } from "node:http";
import { finished } from "node:stream/promises";
import { RequestSource } from "../domain/request-source.ts";
import type { Handler } from "../http/dispatch.ts";
import { withSecurityHeaders } from "../http/security-headers.ts";
import { undecided } from "../http/undecided.ts";

export const headersOf = (rawHeaders: readonly string[]): Headers => {
  const headers = new Headers();
  for (let index = 0; index + 1 < rawHeaders.length; index += 2) headers.append(rawHeaders[index] ?? "", rawHeaders[index + 1] ?? "");
  return headers;
};

const requestOf = (incoming: IncomingMessage, origin: string, signal: AbortSignal): Request | undefined => {
  const { method = "", url = "", rawHeaders } = incoming;
  if (!url.startsWith("/")) return undefined;
  const init = { method, headers: headersOf(rawHeaders), signal };
  try {
    return method === "GET" || method === "HEAD"
      ? new Request(`${origin}${url}`, init)
      : new Request(`${origin}${url}`, { ...init, body: incoming.iterator({ destroyOnReturn: false }), duplex: "half" });
  } catch {
    return undefined;
  }
};

const send = async (response: Response, outgoing: ServerResponse): Promise<void> => {
  const body = Buffer.from(await response.arrayBuffer());
  outgoing.statusCode = response.status;
  for (const [name, value] of response.headers) outgoing.appendHeader(name, value);
  outgoing.end(body);
};

export const createListener = (origin: string, handler: Handler, reportError: (error: unknown) => void) =>
  (incoming: IncomingMessage, outgoing: ServerResponse): void => {
    const controller = new AbortController();
    outgoing.on("close", () => {
      if (!outgoing.writableFinished) controller.abort();
    });
    outgoing.on("finish", () => incoming.resume());
    const respond = async (): Promise<void> => {
      const request = requestOf(incoming, origin, controller.signal);
      const source = RequestSource.parse(incoming.socket.remoteAddress);
      const response = request === undefined || source.kind === "Err" ? withSecurityHeaders(undecided.unreadableRequest()) : await handler(request, source.value);
      if (!incoming.complete) await finished(incoming.resume());
      if (!controller.signal.aborted) await send(response, outgoing);
    };
    respond().catch((error: unknown) => {
      if (!controller.signal.aborted) reportError(error);
      outgoing.destroy();
    });
  };
