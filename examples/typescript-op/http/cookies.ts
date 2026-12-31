import { base64url } from "../../../generated/typescript/std.ts";
import { none } from "../../../generated/typescript/runtime.ts";
import type { Option } from "../../../generated/typescript/runtime.ts";
import { BrowserSecret, RequestSecret } from "../../../generated/typescript/session.ts";
import type { RequestId } from "../../../generated/typescript/session.ts";
import { optionOf } from "../option.ts";
import type { TextParser } from "./parameters.ts";

const attributes = "Path=/; Secure; HttpOnly; SameSite=Lax";
const loginName = "__Host-saniwa-login";
const requestName = (rid: RequestId): string => `__Host-saniwa-req-${base64url(Buffer.from(rid, "utf8"))}`;

const readCookie = <T>(headers: Headers, name: string, parser: TextParser<T>): Option<T> => {
  const prefix = `${name}=`;
  const pairs = (headers.get("cookie") ?? "").split(";").map((pair) => pair.trim());
  const [found, ...others] = pairs.filter((pair) => pair.startsWith(prefix));
  return found === undefined || others.length > 0 ? none() : optionOf(parser.parse(found.slice(prefix.length)));
};

export const readLoginCookie = (headers: Headers): Option<BrowserSecret> => readCookie(headers, loginName, BrowserSecret);
export const readRequestCookie = (headers: Headers, rid: RequestId): Option<RequestSecret> => readCookie(headers, requestName(rid), RequestSecret);

export const loginCookie = (secret: BrowserSecret): string => `${loginName}=${secret.reveal()}; ${attributes}`;
export const requestCookie = (rid: RequestId, secret: RequestSecret): string => `${requestName(rid)}=${secret.reveal()}; ${attributes}`;
export const removedRequestCookie = (rid: RequestId): string => `${requestName(rid)}=; ${attributes}; Max-Age=0`;
