import { none, some } from "../../../generated/typescript/runtime.ts";
import type { Option } from "../../../generated/typescript/runtime.ts";
import { parametersOf } from "./parameters.ts";
import type { RequestParameters } from "./parameters.ts";

export type Incoming = {
  readonly headers: Headers;
  readonly query: RequestParameters;
  readonly form: Option<RequestParameters>;
};

const bodyLimit = 64 * 1024;

const isForm = (headers: Headers): boolean =>
  headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() === "application/x-www-form-urlencoded";

const readText = async (request: Request): Promise<Option<string>> => {
  if (request.body === null) return some("");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body) {
    const bytes: unknown = chunk;
    if (!(bytes instanceof Uint8Array)) throw new TypeError("本文がバイト列ではありません");
    size += bytes.length;
    if (size > bodyLimit) return none();
    chunks.push(bytes);
  }
  return some(Buffer.concat(chunks).toString("utf8"));
};

export const readIncoming = async (request: Request, url: URL): Promise<Option<Incoming>> => {
  const incoming = { headers: request.headers, query: parametersOf(url.searchParams) };
  if (request.method !== "POST" || !isForm(request.headers)) return some({ ...incoming, form: none() });
  const text = await readText(request);
  return text.kind === "Some" ? some({ ...incoming, form: some(parametersOf(new URLSearchParams(text.value))) }) : none();
};
