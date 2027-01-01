import { int, none, optionOf, setLit, setOf, some } from "../../src/dsl/core.ts";
import { clientIdentifierTable } from "./abstractions.ts";
import { clientIdMetadataDocuments } from "./client-document.ts";
import { registeredClients } from "./redirect-uri.ts";
import {
  ApplicationType, ClientDocument, ClientId, ClientIdMetadataDocuments, DocumentAuthMethod, DocumentCredential, DocumentGrantType, DocumentResponse, DocumentResponseType, RedirectUri,
} from "./types.ts";

const methods = (...names: readonly string[]) => some(setLit(DocumentAuthMethod, ...names.map((name) => DocumentAuthMethod.lit(name))));
const credentials = (...names: readonly Parameters<typeof DocumentCredential.of>[0][]) => setLit(DocumentCredential, ...names.map((name) => DocumentCredential.of(name)));
const uris = (...values: readonly string[]) => setLit(RedirectUri, ...values.map((value) => RedirectUri.lit(value)));

const callback = "https://client.example/callback";
const attackerCallback = "https://attacker.example/callback";

type Fields = Parameters<typeof ClientDocument.make>[0];
const documentOf = (client: string, changed: Partial<Fields> = {}) =>
  ClientDocument.make({
    clientId: some(ClientId.lit(client)),
    redirectUris: uris(callback),
    applicationType: none(ApplicationType),
    authMethods: none(setOf(DocumentAuthMethod)),
    authMethod: none(DocumentAuthMethod),
    grantTypes: none(setOf(DocumentGrantType)),
    responseTypes: none(setOf(DocumentResponseType)),
    credentials: credentials(),
    ...changed,
  });
const served = (client: string, changed: Partial<Fields> = {}, status = 200) =>
  some(DocumentResponse.make({ status: int(status), document: some(documentOf(client, changed)) }));
const honest = (changed: Partial<Fields> = {}, status = 200) => served("client_document", changed, status);

export const documentSamples = {
  unavailable: none(DocumentResponse),
  accepted: honest(),
  moved: honest({ redirectUris: uris("https://client.example/callback/") }),
  manyValues: honest({
    authMethods: methods("none", "private_key_jwt"),
    authMethod: some(DocumentAuthMethod.lit("private_key_jwt")),
    grantTypes: some(setLit(DocumentGrantType, DocumentGrantType.lit("authorization_code"), DocumentGrantType.lit("refresh_token"))),
    responseTypes: some(setLit(DocumentResponseType, DocumentResponseType.lit("code"), DocumentResponseType.lit("token"))),
  }),
  loopback: honest({ redirectUris: uris("http://127.0.0.1:8080/callback") }),
  httpsLoopback: honest({ redirectUris: uris("https://127.0.0.1:8443/callback") }),
  httpsAddress: honest({ redirectUris: uris("https://192.0.2.1/callback") }),
  customScheme: honest({ applicationType: some(ApplicationType.of("Native")), redirectUris: uris("com.example.app:/callback") }),
  webLoopback: honest({ applicationType: some(ApplicationType.of("Web")), redirectUris: uris("http://127.0.0.1:8080/callback") }),
  http: honest({ redirectUris: uris("http://client.example/callback") }),
  withoutRedirectUri: honest({ redirectUris: uris() }),
  notFound: honest({}, 404),
  serviceUnavailable: honest({}, 503),
  unreadable: some(DocumentResponse.make({ status: int(200), document: none(ClientDocument) })),
  clientSecret: honest({ credentials: credentials("ClientSecret") }),
  clientSecretExpiry: honest({ credentials: credentials("ClientSecretExpiresAt") }),
  privateKey: honest({ credentials: credentials("Jwks", "PrivateKey") }),
  bothKeySources: honest({ credentials: credentials("Jwks", "JwksUri") }),
  sharedSecretMethod: honest({ authMethods: methods("none", "client_secret_post") }),
  privateKeyJwtOnly: honest({ authMethod: some(DocumentAuthMethod.lit("private_key_jwt")) }),
  methodNotListed: honest({ authMethods: methods("none"), authMethod: some(DocumentAuthMethod.lit("private_key_jwt")) }),
  refreshTokenOnly: honest({ grantTypes: some(setLit(DocumentGrantType, DocumentGrantType.lit("refresh_token"))) }),
  tokenResponseOnly: honest({ responseTypes: some(setLit(DocumentResponseType, DocumentResponseType.lit("token"))) }),
  attacker: served("attacker_document", { redirectUris: uris(attackerCallback) }),
  attackerUsingCallback: served("attacker_document"),
  claimsRegistered: served("c1", { redirectUris: uris(attackerCallback) }),
  claimsUnregistered: served("cx"),
} as const;

export type DocumentSample = keyof typeof documentSamples;
export const documentSampleNames = Object.keys(documentSamples).filter((name): name is DocumentSample => name in documentSamples);

export const documentSet = (samples: readonly DocumentSample[]) => setLit(optionOf(DocumentResponse), ...samples.map((name) => documentSamples[name]));

export const discoverable = (client: ReturnType<typeof ClientId.lit>) =>
  clientIdMetadataDocuments.eq(ClientIdMetadataDocuments.of("Enabled"))
    .and(registeredClients.keys().contains(client).not())
    .and(setLit(ClientId, ...clientIdentifierTable.map(([label]) => ClientId.lit(label))).contains(client));
