import { int, none, some } from "../../../generated/typescript/runtime.ts";
import type { Int, Option } from "../../../generated/typescript/runtime.ts";
import type { RequestSource } from "../domain/request-source.ts";
import { parametersOf, sizeOf } from "./parameters.ts";
import type { RequestParameters } from "./parameters.ts";

export type Incoming = {
  readonly headers: Headers;
  readonly source: RequestSource;
  readonly query: RequestParameters;
  readonly querySize: Int;
  readonly form: Option<RequestParameters>;
  readonly formSize: Int;
  readonly encodedForm: string;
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

export const readIncoming = async (request: Request, url: URL, source: RequestSource): Promise<Option<Incoming>> => {
  const incoming = { headers: request.headers, source, query: parametersOf(url.searchParams), querySize: sizeOf(url.searchParams) };
  if (request.method !== "POST" || !isForm(request.headers)) return some({ ...incoming, form: none(), formSize: int(0), encodedForm: "" });
  const text = await readText(request);
  if (text.kind === "None") return none();
  const form = new URLSearchParams(text.value);
  return some({ ...incoming, form: some(parametersOf(form)), formSize: sizeOf(form), encodedForm: form.toString() });
};
