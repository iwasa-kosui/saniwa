// node:http のサーバーに、HTTP のプラグインをつなぐ。TLS は、このサーバーの手前で終端する
import type { IncomingMessage, RequestListener, ServerResponse } from "node:http";
import type { HttpRequest, HttpResponse } from "./http.ts";

export type ListenerOptions = {
  /** 読み込む本文のバイト数の上限 */
  readonly maxBodyBytes?: number;
  readonly onError?: (error: unknown) => void;
};

const plain = (status: number, body: string): HttpResponse => ({ status, headers: [["Content-Type", "text/plain; charset=utf-8"]], body });

const readBody = async (request: IncomingMessage, limit: number): Promise<Buffer | undefined> => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > limit) return undefined;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

const send = (response: ServerResponse, given: HttpResponse, close = false): void => {
  const body = Buffer.from(given.body, "utf8");
  const headers = given.headers.flatMap(([name, value]) => [name, value]);
  // RFC 9110 Section 8.6: 204 の応答には Content-Length を付けない
  const length = given.status === 204 ? [] : ["Content-Length", String(body.length)];
  response.writeHead(given.status, [...headers, ...length, ...(close ? ["Connection", "close"] : [])]);
  response.end(body);
};

/** 応答の作成に失敗したときは、理由を利用者に返さず、onError にだけ渡す */
export const nodeListener = (handle: (request: HttpRequest) => Promise<HttpResponse>, options: ListenerOptions = {}): RequestListener => {
  const respond = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const bytes = await readBody(request, options.maxBodyBytes ?? 65_536);
    if (bytes === undefined) return send(response, plain(413, "Content Too Large"), true);
    const headers = Object.fromEntries(
      Object.entries(request.headers).flatMap(([name, value]) => (value === undefined ? [] : [[name, Array.isArray(value) ? value.join(", ") : value]])),
    );
    // UTF-8 でないバイト列は置換文字になる。ASCII に限る値は形式の検査で拒否され、code などの識別子は登録の無い値として扱われる
    send(response, await handle({ method: request.method ?? "", target: request.url ?? "", headers, body: bytes.toString("utf8") }));
  };
  return (request, response) => {
    respond(request, response).catch((error: unknown) => {
      options.onError?.(error);
      if (response.headersSent) response.destroy();
      else send(response, plain(500, "Internal Server Error"), true);
    });
  };
};
