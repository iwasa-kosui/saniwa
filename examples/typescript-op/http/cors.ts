import { some } from "../../../generated/typescript/runtime.ts";
import type { Option } from "../../../generated/typescript/runtime.ts";
import { BrowserOrigins } from "../browser-origins.ts";
import type { BrowserOrigin } from "../browser-origins.ts";
import type { Methods } from "./dispatch.ts";

export type CorsPolicy =
  | { readonly kind: "AnyOrigin" }
  | { readonly kind: "RegisteredOrigins"; readonly origins: BrowserOrigins };

export const CorsPolicy = {
  AnyOrigin: { kind: "AnyOrigin" } as CorsPolicy,
  RegisteredOrigins: (origins: BrowserOrigins): CorsPolicy => ({ kind: "RegisteredOrigins", origins }),
};

const allowedOriginOf = (policy: CorsPolicy, requested: Headers): Option<BrowserOrigin | "*"> =>
  policy.kind === "AnyOrigin" ? some("*") : BrowserOrigins.match(policy.origins, requested.get("origin"));

const varyByOrigin = (policy: CorsPolicy, headers: Headers) => {
  if (policy.kind === "RegisteredOrigins") headers.append("vary", "Origin");
};

export const isPreflight = ({ method, headers }: Request) =>
  method === "OPTIONS" && headers.has("origin") && headers.has("access-control-request-method");

export const withCors = (policy: CorsPolicy, requested: Headers, response: Response): Response => {
  const headers = new Headers(response.headers);
  varyByOrigin(policy, headers);
  const allowed = allowedOriginOf(policy, requested);
  if (allowed.kind === "Some") {
    headers.set("access-control-allow-origin", allowed.value);
    if (policy.kind === "RegisteredOrigins") headers.set("access-control-expose-headers", "WWW-Authenticate");
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

export const preflightResponse = (policy: CorsPolicy, requested: Headers, methods: Methods): Response => {
  const headers = new Headers();
  varyByOrigin(policy, headers);
  const allowed = allowedOriginOf(policy, requested);
  if (allowed.kind === "Some") {
    headers.set("access-control-allow-origin", allowed.value);
    headers.set("access-control-allow-methods", [...methods.keys()].join(", "));
    headers.set("access-control-allow-headers", "Authorization, Content-Type");
  }
  return new Response(null, { status: 204, headers });
};
