import { successStatus } from "../../../generated/typescript/session.ts";
import type { ProviderMetadata } from "../../../generated/typescript/session.ts";
import type { PublicJwk } from "../host/keys.ts";
import { jsonResponse } from "./responses.ts";

export const createDiscovery = (metadata: ProviderMetadata) => async (): Promise<Response> =>
  jsonResponse(successStatus, {
    issuer: metadata.issuer,
    authorization_endpoint: metadata.authorizationEndpoint,
    token_endpoint: metadata.tokenEndpoint,
    userinfo_endpoint: metadata.userinfoEndpoint,
    jwks_uri: metadata.jwksUri,
    scopes_supported: [...metadata.scopesSupported],
    claims_supported: [...metadata.claimsSupported],
    ...(metadata.acrValuesSupported.kind === "Some" ? { acr_values_supported: [...metadata.acrValuesSupported.value] } : {}),
    response_types_supported: [...metadata.responseTypesSupported],
    response_modes_supported: [...metadata.responseModesSupported],
    grant_types_supported: [...metadata.grantTypesSupported],
    subject_types_supported: [...metadata.subjectTypesSupported],
    id_token_signing_alg_values_supported: [...metadata.idTokenSigningAlgValuesSupported],
    token_endpoint_auth_methods_supported: [...metadata.tokenEndpointAuthMethodsSupported],
    code_challenge_methods_supported: [...metadata.codeChallengeMethodsSupported],
    prompt_values_supported: [...metadata.promptValuesSupported],
    request_parameter_supported: metadata.requestParameterSupported,
    request_uri_parameter_supported: metadata.requestUriParameterSupported,
    authorization_response_iss_parameter_supported: metadata.authorizationResponseIssParameterSupported,
    client_id_metadata_document_supported: metadata.clientIdMetadataDocumentSupported,
  });

export const createJwks = (key: PublicJwk) => async (): Promise<Response> => jsonResponse(successStatus, { keys: [key] });
