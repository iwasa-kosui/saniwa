import { Result } from "../result.ts";

export type UriComponents = {
  readonly scheme: string;
  readonly hasAuthority: boolean;
  readonly userinfo: string | undefined;
  readonly host: string;
  readonly port: string | undefined;
  readonly path: string;
  readonly query: string | undefined;
  readonly fragment: string | undefined;
};

export type UriFailure = "Unparseable" | "PercentEncodedHost" | "NotLowercase" | "TrailingDotHost" | "MissingHost";

const unreservedOrSubDelims = "A-Za-z0-9\\-._~!$&'()*+,;=";
const pctEncoded = "%[0-9A-Fa-f]{2}";
const schemePattern = /^[A-Za-z][A-Za-z0-9+\-.]*$/u;
const userinfoPattern = new RegExp(`^(?:[${unreservedOrSubDelims}:]|${pctEncoded})*$`, "u");
const regNamePattern = new RegExp(`^(?:[${unreservedOrSubDelims}]|${pctEncoded})*$`, "u");
const pathPattern = new RegExp(`^(?:[${unreservedOrSubDelims}:@/]|${pctEncoded})*$`, "u");
const queryOrFragmentPattern = new RegExp(`^(?:[${unreservedOrSubDelims}:@/?]|${pctEncoded})*$`, "u");
const ipvFuturePattern = new RegExp(`^[vV][0-9A-Fa-f]+\\.[${unreservedOrSubDelims}:]+$`, "u");
const h16Pattern = /^[0-9A-Fa-f]{1,4}$/u;
const decOctetPattern = /^(?:0|[1-9][0-9]?|1[0-9]{2}|2[0-4][0-9]|25[0-5])$/u;
const portPattern = /^[0-9]+$/u;

const isIpv4 = (text: string): boolean => {
  const octets = text.split(".");
  return octets.length === 4 && octets.every((o) => decOctetPattern.test(o));
};

const groupCount = (groups: readonly string[]): number | undefined => {
  let count = 0;
  for (const [i, g] of groups.entries()) {
    if (h16Pattern.test(g)) count += 1;
    else if (i === groups.length - 1 && isIpv4(g)) count += 2;
    else return undefined;
  }
  return count;
};

const isIpv6 = (text: string): boolean => {
  const halves = text.split("::");
  if (halves.length > 2) return false;
  const [head, tail] = halves;
  if (head === undefined) return false;
  if (tail === undefined) {
    const n = groupCount(head.split(":"));
    return n === 8;
  }
  const headGroups = head === "" ? [] : head.split(":");
  const tailGroups = tail === "" ? [] : tail.split(":");
  if (headGroups.some((g) => !h16Pattern.test(g))) return false;
  const tailCount = groupCount(tailGroups);
  return tailCount !== undefined && headGroups.length + tailCount <= 7;
};

const isIpLiteral = (inner: string): boolean => isIpv6(inner) || ipvFuturePattern.test(inner);

const isPortInRange = (digits: string): boolean => {
  const significant = digits.replace(/^0+/u, "");
  return significant.length <= 5 && (significant === "" || Number(significant) <= 65535);
};

type Authority = {
  readonly userinfo: string | undefined;
  readonly host: string;
  readonly port: string | undefined;
};

const splitAuthority = (text: string): Authority | undefined => {
  const at = text.split("@");
  if (at.length > 2) return undefined;
  const userinfo = at.length === 2 ? at[0] : undefined;
  const hostPort = at.length === 2 ? at[1] : at[0];
  if (hostPort === undefined || (userinfo !== undefined && !userinfoPattern.test(userinfo))) return undefined;
  if (hostPort.startsWith("[")) {
    const close = hostPort.indexOf("]");
    if (close < 0 || !isIpLiteral(hostPort.slice(1, close))) return undefined;
    const rest = hostPort.slice(close + 1);
    if (rest === "") return { userinfo, host: hostPort, port: undefined };
    return rest.startsWith(":") ? withPort(userinfo, hostPort.slice(0, close + 1), rest.slice(1)) : undefined;
  }
  const colon = hostPort.split(":");
  if (colon.length > 2) return undefined;
  const host = colon[0];
  if (host === undefined || !regNamePattern.test(host)) return undefined;
  return colon.length === 2 ? withPort(userinfo, host, colon[1]) : { userinfo, host, port: undefined };
};

const withPort = (userinfo: string | undefined, host: string, port: string | undefined): Authority | undefined =>
  port !== undefined && portPattern.test(port) && isPortInRange(port) ? { userinfo, host, port } : undefined;

const hasUppercase = (text: string): boolean => /[A-Z]/u.test(text);

export const splitUri = (text: string): Result<UriComponents, UriFailure> => {
  const colon = text.indexOf(":");
  if (colon < 0) return Result.err("Unparseable");
  const scheme = text.slice(0, colon);
  if (!schemePattern.test(scheme)) return Result.err("Unparseable");
  const afterScheme = text.slice(colon + 1);
  const hash = afterScheme.indexOf("#");
  const fragment = hash < 0 ? undefined : afterScheme.slice(hash + 1);
  const beforeFragment = hash < 0 ? afterScheme : afterScheme.slice(0, hash);
  const question = beforeFragment.indexOf("?");
  const query = question < 0 ? undefined : beforeFragment.slice(question + 1);
  const hierarchy = question < 0 ? beforeFragment : beforeFragment.slice(0, question);
  if (fragment !== undefined && !queryOrFragmentPattern.test(fragment)) return Result.err("Unparseable");
  if (query !== undefined && !queryOrFragmentPattern.test(query)) return Result.err("Unparseable");

  const hasAuthority = hierarchy.startsWith("//");
  const afterSlashes = hierarchy.slice(2);
  const slash = afterSlashes.indexOf("/");
  const authorityText = hasAuthority ? (slash < 0 ? afterSlashes : afterSlashes.slice(0, slash)) : "";
  const path = hasAuthority ? (slash < 0 ? "" : afterSlashes.slice(slash)) : hierarchy;
  if (!pathPattern.test(path)) return Result.err("Unparseable");
  const authority: Authority | undefined = hasAuthority ? splitAuthority(authorityText) : { userinfo: undefined, host: "", port: undefined };
  if (authority === undefined) return Result.err("Unparseable");

  if (authority.host.includes("%")) return Result.err("PercentEncodedHost");
  if (hasUppercase(scheme) || hasUppercase(authority.host)) return Result.err("NotLowercase");
  if (authority.host.endsWith(".")) return Result.err("TrailingDotHost");
  if ((scheme === "http" || scheme === "https") && (!hasAuthority || authority.host === "")) return Result.err("MissingHost");
  return Result.ok({ scheme, hasAuthority, ...authority, path, query, fragment });
};

export const joinUri = (c: UriComponents): string => {
  const userinfo = c.userinfo === undefined ? "" : `${c.userinfo}@`;
  const port = c.port === undefined ? "" : `:${c.port}`;
  const authority = c.hasAuthority ? `//${userinfo}${c.host}${port}` : "";
  const query = c.query === undefined ? "" : `?${c.query}`;
  const fragment = c.fragment === undefined ? "" : `#${c.fragment}`;
  return `${c.scheme}:${authority}${c.path}${query}${fragment}`;
};
