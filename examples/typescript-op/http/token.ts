import type { Option } from "../../../generated/typescript/runtime.ts";
import {
  AuthorizationCode, BasicCredential, BodySecret, ClientId, ClientSecret, CodeVerifier, GrantTypeParam, HeaderCredentials, RedirectUri, TokenParams,
} from "../../../generated/typescript/session.ts";
import type { IdTokenClaims } from "../../../generated/typescript/session.ts";
import type { ClientOperations } from "../execution/client.ts";
import { orElse } from "../option.ts";
import { readAuthorizationHeader } from "./authorization-header.ts";
import type { AuthorizationHeader } from "./authorization-header.ts";
import type { Incoming } from "./incoming.ts";
import { hasRepeated, noParameters, read, readOr } from "./parameters.ts";
import type { RequestParameters } from "./parameters.ts";
import { jsonResponse } from "./responses.ts";

const base64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u;

const formDecoded = (text: string): string => decodeURIComponent(text.replaceAll("+", " "));

const basicPair = (credentials: string): readonly [string, string] | undefined => {
  if (!base64.test(credentials)) return undefined;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.from(credentials, "base64"));
    const colon = text.indexOf(":");
    return colon < 0 ? undefined : [formDecoded(text.slice(0, colon)), formDecoded(text.slice(colon + 1))];
  } catch {
    return undefined;
  }
};

const headerCredentialsOf = (header: AuthorizationHeader): HeaderCredentials => {
  if (header.kind === "Absent") return HeaderCredentials.NoHeader;
  const pair = header.kind === "Presented" && header.scheme === "basic" ? basicPair(header.credentials) : undefined;
  if (pair === undefined) return HeaderCredentials.UnusableHeader;
  const client = ClientId.parse(pair[0]);
  const secret = ClientSecret.parse(pair[1]);
  return client.kind === "Ok" && secret.kind === "Ok"
    ? HeaderCredentials.BasicHeader(BasicCredential.of({ client: client.value, secret: secret.value }))
    : HeaderCredentials.UnusableHeader;
};

const bodySecretOf = (form: RequestParameters): BodySecret => {
  const { value, malformed } = read(form, "client_secret", ClientSecret);
  const presented = malformed || value.kind === "Some";
  if (form.has("client_assertion") || form.has("client_assertion_type")) return presented ? BodySecret.CombinedCredentials : BodySecret.UnsupportedCredentials;
  if (malformed) return BodySecret.UnreadableSecret;
  return value.kind === "Some" ? BodySecret.ReadableSecret(value.value) : BodySecret.NoSecret;
};

const readTokenParams = (headers: Headers, given: Option<RequestParameters>): TokenParams => {
  const form = orElse(given, () => noParameters);
  const header = readAuthorizationHeader(headers);
  const grantType = readOr(form, "grant_type", GrantTypeParam, GrantTypeParam.from(""));
  const code = read(form, "code", AuthorizationCode);
  const redirectUri = read(form, "redirect_uri", RedirectUri);
  const verifier = read(form, "code_verifier", CodeVerifier);
  const client = read(form, "client_id", ClientId);
  const readings = [grantType, code, redirectUri, verifier, client];
  return TokenParams.of({
    malformed: given.kind === "None" || header.kind === "Repeated" || hasRepeated(form) || readings.some((reading) => reading.malformed),
    grantType: grantType.value,
    code: code.value,
    redirectUri: redirectUri.value,
    verifier: verifier.value,
    client: client.value,
    header: headerCredentialsOf(header),
    bodySecret: bodySecretOf(form),
  });
};

export const createToken = (operations: ClientOperations, signIdToken: (claims: IdTokenClaims) => string) =>
  async ({ headers, form }: Incoming): Promise<Response> => {
    const exchanged = operations.exchange(readTokenParams(headers, form));
    if (exchanged.kind === "Err") {
      const { status, error, challenge, cacheControl, pragma } = exchanged.value;
      return jsonResponse(status, { error }, {
        "cache-control": cacheControl,
        pragma,
        ...(challenge.kind === "Some" ? { "www-authenticate": challenge.value } : {}),
      });
    }
    const { response, idToken } = exchanged.value;
    return jsonResponse(response.status, {
      access_token: response.accessToken.reveal(),
      token_type: response.tokenType,
      expires_in: response.expiresIn,
      scope: [...response.scope].join(" "),
      id_token: signIdToken(idToken),
    }, { "cache-control": response.cacheControl, pragma: response.pragma });
  };
