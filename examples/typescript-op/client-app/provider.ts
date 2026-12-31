import { err, none, ok, some } from "../../../generated/typescript/runtime.ts";
import type { Option, Result } from "../../../generated/typescript/runtime.ts";
import { AccessToken, AccountId, ServerUri, successStatus } from "../../../generated/typescript/session.ts";
import type { ClientId, ClientSecret, RedirectUri } from "../../../generated/typescript/session.ts";
import { Username } from "../host/accounts.ts";
import type { Clock } from "../host/clock.ts";
import { parseMembers } from "../host/json.ts";
import type { JsonMembers } from "../host/json.ts";
import { optionOf } from "../option.ts";
import { verifyIdToken } from "./id-token.ts";
import type { IdTokenFailure } from "./id-token.ts";
import { Login } from "./state.ts";
import type { Accepted, UserInfoClaims } from "./state.ts";

export type Send = (request: Request) => Promise<Response>;

export type ClientSettings = {
  readonly issuer: ServerUri;
  readonly id: ClientId;
  readonly secret: ClientSecret;
  readonly redirectUri: RedirectUri;
};

export type ProviderFailure = "ProviderUnreachable" | "MetadataUnusable" | "TokenRefused" | "KeysUnusable" | "UserInfoRefused";
export type LoginFailure = ProviderFailure | IdTokenFailure | "SubjectMismatch";

type Metadata = { readonly authorization: ServerUri; readonly token: ServerUri; readonly userInfo: ServerUri; readonly jwks: ServerUri };
type Tokens = { readonly accessToken: AccessToken; readonly idToken: string };

const formEncoded = (text: string): string => new URLSearchParams([["", text]]).toString().slice(1);

const metadataOf = (members: JsonMembers, issuer: ServerUri): Option<Metadata> => {
  const authorization = ServerUri.parse(members.get("authorization_endpoint"));
  const token = ServerUri.parse(members.get("token_endpoint"));
  const userInfo = ServerUri.parse(members.get("userinfo_endpoint"));
  const jwks = ServerUri.parse(members.get("jwks_uri"));
  if (members.get("issuer") !== issuer) return none();
  if (authorization.kind === "Err" || token.kind === "Err" || userInfo.kind === "Err" || jwks.kind === "Err") return none();
  return some({ authorization: authorization.value, token: token.value, userInfo: userInfo.value, jwks: jwks.value });
};

const tokensOf = (members: JsonMembers): Option<Tokens> => {
  const type = members.get("token_type");
  const accessToken = AccessToken.parse(members.get("access_token"));
  const idToken = members.get("id_token");
  return typeof type === "string" && type.toLowerCase() === "bearer" && accessToken.kind === "Ok" && typeof idToken === "string"
    ? some({ accessToken: accessToken.value, idToken })
    : none();
};

const userInfoOf = (members: JsonMembers): Option<UserInfoClaims> => {
  const subject = AccountId.parse(members.get("sub"));
  return subject.kind === "Ok" ? some({ subject: subject.value, preferredUsername: optionOf(Username.parse(members.get("preferred_username"))) }) : none();
};

export const createProviderConnection = ({ issuer, id, secret, redirectUri }: ClientSettings, send: Send, reportError: (error: unknown) => void) => {
  const receive = async <T>(request: Request, read: (members: JsonMembers) => Option<T>, unusable: ProviderFailure): Promise<Result<T, ProviderFailure>> => {
    try {
      const response = await send(request);
      const value = response.status === successStatus ? read(parseMembers(await response.text())) : none<T>();
      return value.kind === "Some" ? ok(value.value) : err(unusable);
    } catch (error) {
      reportError(error);
      return err("ProviderUnreachable");
    }
  };

  const metadata = () =>
    receive(new Request(`${issuer.replace(/\/$/u, "")}/.well-known/openid-configuration`), (members) => metadataOf(members, issuer), "MetadataUnusable");

  const exchange = (endpoint: ServerUri, { attempt, code }: Accepted) =>
    receive(new Request(endpoint, {
      method: "POST",
      headers: { authorization: `Basic ${Buffer.from(`${formEncoded(id)}:${formEncoded(secret.reveal())}`, "utf8").toString("base64")}` },
      body: new URLSearchParams({ grant_type: "authorization_code", code: code.reveal(), redirect_uri: redirectUri, code_verifier: attempt.verifier }),
    }), tokensOf, "TokenRefused");

  return {
    metadata,
    logIn: async (accepted: Accepted, clock: Clock): Promise<Result<Login, LoginFailure>> => {
      const endpoints = await metadata();
      if (endpoints.kind === "Err") return endpoints;
      const tokens = await exchange(endpoints.value.token, accepted);
      if (tokens.kind === "Err") return tokens;
      const jwks = await receive(new Request(endpoints.value.jwks), (members) => some(members), "KeysUnusable");
      if (jwks.kind === "Err") return jwks;
      const claims = verifyIdToken(tokens.value.idToken, jwks.value, { issuer, client: id, attempt: accepted.attempt, now: clock() });
      if (claims.kind === "Err") return claims;
      const authorization = `Bearer ${tokens.value.accessToken.reveal()}`;
      const userInfo = await receive(new Request(endpoints.value.userInfo, { headers: { authorization } }), userInfoOf, "UserInfoRefused");
      return userInfo.kind === "Err" ? userInfo : Login.of(claims.value, userInfo.value);
    },
  };
};
