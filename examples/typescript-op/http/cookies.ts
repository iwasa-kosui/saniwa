import { base64url } from "../../../generated/typescript/std.ts";
import { none } from "../../../generated/typescript/runtime.ts";
import type { Option } from "../../../generated/typescript/runtime.ts";
import { BrowserSecret, RequestSecret } from "../../../generated/typescript/session.ts";
import type { RequestCookie, RequestId } from "../../../generated/typescript/session.ts";
import { optionOf } from "../option.ts";
import type { TextParser } from "./parameters.ts";

export const attributes = "Path=/; Secure; HttpOnly; SameSite=Lax";
const loginName = "__Host-saniwa-login";
const requestName = (rid: RequestId): string => `__Host-saniwa-req-${base64url(Buffer.from(rid, "utf8"))}`;

const valuesOf = (headers: Headers, name: string): readonly string[] => {
  const prefix = `${name}=`;
  const pairs = (headers.get("cookie") ?? "").split(";").map((pair) => pair.trim());
  return pairs.filter((pair) => pair.startsWith(prefix)).map((pair) => pair.slice(prefix.length));
};

export const readCookie = <T>(headers: Headers, name: string, parser: TextParser<T>): Option<T> => {
  const [value, ...others] = valuesOf(headers, name);
  return value === undefined || others.length > 0 ? none() : optionOf(parser.parse(value));
};

export const hasLoginCookie = (headers: Headers): boolean => valuesOf(headers, loginName).length > 0;
export const hasRequestCookie = (headers: Headers, rid: RequestId): boolean => valuesOf(headers, requestName(rid)).length > 0;

export const readLoginCookie = (headers: Headers): Option<BrowserSecret> => readCookie(headers, loginName, BrowserSecret);
export const readRequestCookie = (headers: Headers, rid: RequestId): Option<RequestSecret> => readCookie(headers, requestName(rid), RequestSecret);

export const loginCookie = (secret: BrowserSecret): string => `${loginName}=${secret.reveal()}; ${attributes}`;
export const requestCookie = (rid: RequestId, { secret, maxAge }: RequestCookie): string => `${requestName(rid)}=${secret.reveal()}; ${attributes}; Max-Age=${maxAge}`;
export const removedRequestCookie = (rid: RequestId): string => `${requestName(rid)}=; ${attributes}; Max-Age=0`;
