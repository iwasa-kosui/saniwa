import { AccessToken, BearerParams, ClaimName, PresentedToken } from "../../../generated/typescript/session.ts";
import type { ClientOperations, Inquired } from "../execution/client.ts";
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

const claimsOf = ({ userInfo, account }: Inquired): Readonly<Record<string, string>> => {
  const values = [[ClaimName.from("preferred_username"), account.username]] as const;
  return Object.fromEntries(values.filter(([name]) => userInfo.claims.has(name)));
};

export const createUserInfo = (operations: ClientOperations) =>
  async (incoming: Incoming): Promise<Response> => {
    const inquired = operations.inquire(readBearerParams(incoming));
    if (inquired.kind === "Err") {
      const { status, challenge, cacheControl } = inquired.value;
      return new Response(null, { status, headers: { "www-authenticate": challenge, "cache-control": cacheControl } });
    }
    const { status, subject, cacheControl } = inquired.value.userInfo;
    return jsonResponse(status, { ...claimsOf(inquired.value), sub: subject }, { "cache-control": cacheControl });
  };
