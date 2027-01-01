import { AccessToken, BearerParams, PresentedToken } from "../../../generated/typescript/session.ts";
import type { ClaimValue } from "../../../generated/typescript/session.ts";
import type { ClientOperations } from "../execution/client.ts";
import { orElse } from "../option.ts";
import { readAuthorizationHeader } from "./authorization-header.ts";
import type { AuthorizationHeader } from "./authorization-header.ts";
import type { Incoming } from "./incoming.ts";
import { noParameters } from "./parameters.ts";
import { jsonResponse } from "./responses.ts";

const inHeader = (header: AuthorizationHeader): readonly string[] =>
  header.kind === "Presented" && header.scheme === "bearer" ? [header.credentials] : [];

const presentedToken = (tokens: readonly string[]): PresentedToken => {
  const [first] = tokens;
  if (first === undefined) return PresentedToken.NoToken;
  const parsed = AccessToken.parse(first);
  return parsed.kind === "Ok" ? PresentedToken.ReadableToken(parsed.value) : PresentedToken.UnreadableToken;
};

const readBearerParams = ({ headers, query, form }: Incoming): BearerParams => {
  const header = readAuthorizationHeader(headers);
  const tokens = [...inHeader(header), ...(orElse(form, () => noParameters).get("access_token") ?? [])];
  return BearerParams.of({
    malformed: header.kind === "Repeated" || query.has("access_token") || tokens.length > 1,
    token: presentedToken(tokens),
  });
};

type JsonValue = string | number | boolean | Readonly<Record<string, string>>;

const jsonValueOf = (claim: ClaimValue): JsonValue => {
  switch (claim.kind) {
    case "Text":
    case "Email":
    case "Phone":
    case "Date":
    case "Zone":
    case "Language":
    case "Link":
    case "Verified":
    case "Timestamp":
      return claim.value;
    case "Address":
      return Object.fromEntries(claim.value);
  }
};

export const createUserInfo = (operations: ClientOperations) =>
  async (incoming: Incoming): Promise<Response> => {
    const inquired = operations.inquire(readBearerParams(incoming));
    if (inquired.kind === "Err") {
      const { status, challenge, cacheControl } = inquired.value;
      const headers = new Headers({ "cache-control": cacheControl });
      if (challenge.kind === "Some") headers.set("www-authenticate", challenge.value);
      return new Response(null, { status, headers });
    }
    const { status, subject, claims, cacheControl } = inquired.value;
    const members = Object.fromEntries([...claims].map(([name, claim]) => [name, jsonValueOf(claim)]));
    return jsonResponse(status, { ...members, sub: subject }, { "cache-control": cacheControl });
  };
