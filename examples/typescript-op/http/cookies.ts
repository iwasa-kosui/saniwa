import { base64url } from "../../../generated/typescript/std.ts";
import { none } from "../../../generated/typescript/runtime.ts";
import type { Option } from "../../../generated/typescript/runtime.ts";
import { BrowserSecret, RequestId, RequestSecret } from "../../../generated/typescript/session.ts";
import type { RequestCookie } from "../../../generated/typescript/session.ts";
import { optionOf } from "../option.ts";
import type { TextParser } from "./parameters.ts";

export const attributes = "Path=/; Secure; HttpOnly; SameSite=Lax";
const loginName = "__Host-saniwa-login";
const requestPrefix = "__Host-saniwa-req-";
const requestName = (rid: RequestId): string => `${requestPrefix}${base64url(Buffer.from(rid, "utf8"))}`;

const pairsOf = (headers: Headers): readonly string[] => (headers.get("cookie") ?? "").split(";").map((pair) => pair.trim());

const valuesOf = (headers: Headers, name: string): readonly string[] => {
  const prefix = `${name}=`;
  return pairsOf(headers).filter((pair) => pair.startsWith(prefix)).map((pair) => pair.slice(prefix.length));
};

const readOnly = <T>([value, ...others]: readonly string[], parser: TextParser<T>): Option<T> =>
  value === undefined || others.length > 0 ? none() : optionOf(parser.parse(value));

export const readCookie = <T>(headers: Headers, name: string, parser: TextParser<T>): Option<T> => readOnly(valuesOf(headers, name), parser);

const requestIdIn = (name: string): Option<RequestId> => {
  const rid = optionOf(RequestId.parse(Buffer.from(name.slice(requestPrefix.length), "base64url").toString("utf8")));
  return rid.kind === "Some" && requestName(rid.value) === name ? rid : none();
};

export type RequestCookies = {
  readonly identified: readonly (readonly [RequestId, Option<RequestSecret>])[];
  readonly unidentified: readonly string[];
};

export const readRequestCookies = (headers: Headers): RequestCookies => {
  const found = new Map<string, string[]>();
  for (const pair of pairsOf(headers)) {
    const separator = pair.indexOf("=");
    if (separator < 0 || !pair.startsWith(requestPrefix)) continue;
    const name = pair.slice(0, separator);
    const value = pair.slice(separator + 1);
    const values = found.get(name);
    if (values === undefined) found.set(name, [value]);
    else values.push(value);
  }
  const named = [...found].map(([name, values]) => ({ name, rid: requestIdIn(name), secret: readOnly(values, RequestSecret) }));
  return {
    identified: named.flatMap(({ rid, secret }) => (rid.kind === "Some" ? [[rid.value, secret] as const] : [])),
    unidentified: named.flatMap(({ name, rid }) => (rid.kind === "None" ? [name] : [])),
  };
};

export const hasLoginCookie = (headers: Headers): boolean => valuesOf(headers, loginName).length > 0;
export const hasRequestCookie = (headers: Headers, rid: RequestId): boolean => valuesOf(headers, requestName(rid)).length > 0;

export const readLoginCookie = (headers: Headers): Option<BrowserSecret> => readCookie(headers, loginName, BrowserSecret);
export const readRequestCookie = (headers: Headers, rid: RequestId): Option<RequestSecret> => readCookie(headers, requestName(rid), RequestSecret);

export const loginCookie = (secret: BrowserSecret): string => `${loginName}=${secret.reveal()}; ${attributes}`;
export const requestCookie = (rid: RequestId, { secret, maxAge }: RequestCookie): string => `${requestName(rid)}=${secret.reveal()}; ${attributes}; Max-Age=${maxAge}`;
export const removedCookie = (name: string): string => `${name}=; ${attributes}; Max-Age=0`;
export const removedRequestCookie = (rid: RequestId): string => removedCookie(requestName(rid));
