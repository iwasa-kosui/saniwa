import type { Int } from "../../../generated/typescript/runtime.ts";
import { noStore } from "../../../generated/typescript/session.ts";
import type { AuthorizationRedirect } from "../../../generated/typescript/session.ts";
import type { Html } from "../host/html.ts";
import { stylesheetDigest } from "../host/layout.ts";

type HeaderFields = Readonly<Record<string, string>>;

const contentSecurityPolicy = `default-src 'none'; style-src 'sha256-${stylesheetDigest}'; base-uri 'none'; frame-ancestors 'none'`;

export const browserHeaders = (cookies: readonly string[], fields: HeaderFields): Headers => {
  const headers = new Headers({ "cache-control": noStore, "referrer-policy": "same-origin", "x-content-type-options": "nosniff", ...fields });
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return headers;
};

export const htmlResponse = (status: Int, body: Html, cookies: readonly string[], fields: HeaderFields = {}): Response =>
  new Response(body.toString(), {
    status,
    headers: browserHeaders(cookies, { "content-type": "text/html; charset=utf-8", "content-security-policy": contentSecurityPolicy, ...fields }),
  });

const locationOf = ({ destination, result, clientState, issuer }: AuthorizationRedirect): string => {
  const parameters = new URLSearchParams(result.kind === "CodeIssued" ? { code: result.value.reveal() } : { error: result.value });
  if (clientState.kind === "Some") parameters.set("state", clientState.value);
  parameters.set("iss", issuer);
  return `${destination}${destination.includes("?") ? "&" : "?"}${parameters.toString()}`;
};

export const redirectResponse = (redirect: AuthorizationRedirect, cookies: readonly string[]): Response =>
  new Response(null, { status: redirect.status, headers: browserHeaders(cookies, { location: locationOf(redirect) }) });

export const jsonResponse = (status: Int, body: object, fields: HeaderFields = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "x-content-type-options": "nosniff", ...fields } });
