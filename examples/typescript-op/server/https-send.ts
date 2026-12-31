import { request as httpsRequest } from "node:https";
import type { IncomingMessage } from "node:http";
import type { Send } from "../client-app/provider.ts";
import { headersOf } from "./node-http.ts";

const responseLimit = 1024 * 1024;
const responseTimeout = 10_000;

const read = async (incoming: IncomingMessage): Promise<Response> => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of incoming) {
    const bytes = Buffer.from(chunk);
    size += bytes.length;
    if (size > responseLimit) throw new Error("応答の本文が上限を超えています");
    chunks.push(bytes);
  }
  return new Response(size === 0 ? null : Buffer.concat(chunks), { status: incoming.statusCode ?? 0, headers: headersOf(incoming.rawHeaders) });
};

export const createHttpsSend = (certificate: string): Send => async (request) => {
  const body = Buffer.from(await request.arrayBuffer());
  return new Promise((resolve, reject) => {
    const options = {
      method: request.method,
      headers: { ...Object.fromEntries(request.headers), "content-length": String(body.length) },
      ca: certificate,
      agent: false,
      signal: AbortSignal.timeout(responseTimeout),
    };
    httpsRequest(request.url, options, (incoming) => resolve(read(incoming))).on("error", reject).end(body);
  });
};
