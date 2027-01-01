import { durationType, err, idType, none, ok, some } from "../../../generated/typescript/runtime.ts";
import type { Brand, Option, Result } from "../../../generated/typescript/runtime.ts";
import type { ServerUri } from "../../../generated/typescript/session.ts";

export type InvalidTransportSecurity = "InvalidHstsMaxAge" | "InvalidHstsSubdomains" | "InvalidHstsIssuerScheme";
export type InvalidOpenerPolicy = "InvalidOpenerPolicy";

export type HstsMaxAge = Brand<number, "HstsMaxAge">;
export const HstsMaxAge = durationType<HstsMaxAge>("HstsMaxAge", { min: 0, max: 63_072_000 });

export type SubdomainCoverage = "Included" | "Excluded";
export const SubdomainCoverage = {
  parse: (input: unknown): Result<SubdomainCoverage, InvalidTransportSecurity> =>
    input === "Included" || input === "Excluded" ? ok(input) : err("InvalidHstsSubdomains"),
};

export type TransportSecurityInput =
  | { readonly kind: "NotSent" }
  | { readonly kind: "Sent"; readonly maxAgeSeconds: unknown; readonly subdomains: SubdomainCoverage };

export type TransportSecurity =
  | { readonly kind: "NotSent" }
  | { readonly kind: "Sent"; readonly maxAge: HstsMaxAge; readonly subdomains: SubdomainCoverage };

export type OpenerPolicy = "same-origin" | "same-origin-allow-popups";

export type ProtectionHeaderName =
  | "x-content-type-options" | "x-frame-options" | "content-security-policy" | "strict-transport-security" | "cross-origin-opener-policy";
export type ProtectionHeaderValue = Brand<string, "ProtectionHeaderValue">;
export const ProtectionHeaderValue = idType<ProtectionHeaderValue>("ProtectionHeaderValue");
export type ProtectionHeader = readonly [ProtectionHeaderName, ProtectionHeaderValue];

const headerOf = (name: ProtectionHeaderName, value: unknown): ProtectionHeader => [name, ProtectionHeaderValue.from(value)];

const sniffingAndFraming: readonly ProtectionHeader[] = [
  headerOf("x-content-type-options", "nosniff"),
  headerOf("x-frame-options", "DENY"),
  headerOf("content-security-policy", "frame-ancestors 'none'"),
];

const isHttps = (uri: ServerUri) => URL.canParse(uri) && new URL(uri).protocol === "https:";

export const TransportSecurity = {
  NotSent: { kind: "NotSent" } as const,
  parse: (input: TransportSecurityInput, issuer: ServerUri): Result<TransportSecurity, InvalidTransportSecurity> => {
    if (input.kind === "NotSent") return ok(input);
    if (!isHttps(issuer)) return err("InvalidHstsIssuerScheme");
    const maxAge = HstsMaxAge.parse(input.maxAgeSeconds);
    if (maxAge.kind === "Err") return err("InvalidHstsMaxAge");
    const subdomains = SubdomainCoverage.parse(input.subdomains);
    return subdomains.kind === "Ok" ? ok({ kind: "Sent", maxAge: maxAge.value, subdomains: subdomains.value }) : subdomains;
  },
  headers: (security: TransportSecurity): readonly ProtectionHeader[] => {
    if (security.kind === "NotSent") return [];
    const scope = security.subdomains === "Included" ? "; includeSubDomains" : "";
    return [headerOf("strict-transport-security", `max-age=${security.maxAge}${scope}`)];
  },
};

const declaresFrameAncestors = (policies: unknown) =>
  typeof policies === "string" && policies.split(/[;,]/u).some((directive) => directive.trim().split(/\s+/u)[0]?.toLowerCase() === "frame-ancestors");

const isCovered = (name: ProtectionHeaderName, present: unknown) =>
  name === "content-security-policy" ? declaresFrameAncestors(present) : present !== null;

const isHtml = (contentType: unknown) => typeof contentType === "string" && contentType.split(";")[0]?.trim().toLowerCase() === "text/html";

export const OpenerPolicy = {
  parse: (input: unknown): Result<Option<OpenerPolicy>, InvalidOpenerPolicy> => {
    if (input === undefined) return ok(none());
    return input === "same-origin" || input === "same-origin-allow-popups" ? ok(some(input)) : err("InvalidOpenerPolicy");
  },
  headers: (policy: Option<OpenerPolicy>, contentType: unknown): readonly ProtectionHeader[] =>
    policy.kind === "Some" && isHtml(contentType) ? [headerOf("cross-origin-opener-policy", policy.value)] : [],
};

export type ResponseProtection = { readonly transportSecurity: TransportSecurity; readonly openerPolicy: Option<OpenerPolicy> };

export const ResponseProtection = {
  baseline: { transportSecurity: TransportSecurity.NotSent, openerPolicy: none() } as ResponseProtection,
  parse: (
    transportSecurityInput: TransportSecurityInput, openerPolicyInput: unknown, issuer: ServerUri,
  ): Result<ResponseProtection, InvalidTransportSecurity | InvalidOpenerPolicy> => {
    const transportSecurity = TransportSecurity.parse(transportSecurityInput, issuer);
    if (transportSecurity.kind === "Err") return transportSecurity;
    const openerPolicy = OpenerPolicy.parse(openerPolicyInput);
    return openerPolicy.kind === "Ok" ? ok({ transportSecurity: transportSecurity.value, openerPolicy: openerPolicy.value }) : openerPolicy;
  },
  additionsTo: ({ transportSecurity, openerPolicy }: ResponseProtection, present: Pick<Headers, "get">): readonly ProtectionHeader[] => [
    ...sniffingAndFraming,
    ...TransportSecurity.headers(transportSecurity),
    ...OpenerPolicy.headers(openerPolicy, present.get("content-type")),
  ].filter(([name]) => !isCovered(name, present.get(name))),
};
