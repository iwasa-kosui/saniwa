// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

public record ProviderMetadata(
  ServerUri issuer,
  ServerUri authorizationEndpoint,
  ServerUri tokenEndpoint,
  ServerUri userinfoEndpoint,
  ServerUri jwksUri,
  ValueSet<ScopeToken> scopesSupported,
  ValueSet<ClaimName> claimsSupported,
  ValueSet<ResponseTypeParam> responseTypesSupported,
  ValueSet<MetadataValue> responseModesSupported,
  ValueSet<GrantTypeParam> grantTypesSupported,
  ValueSet<MetadataValue> subjectTypesSupported,
  ValueSet<MetadataValue> idTokenSigningAlgValuesSupported,
  ValueSet<MetadataValue> tokenEndpointAuthMethodsSupported,
  ValueSet<ChallengeMethodParam> codeChallengeMethodsSupported,
  ValueSet<MetadataValue> promptValuesSupported,
  boolean requestParameterSupported,
  boolean requestUriParameterSupported,
  boolean authorizationResponseIssParameterSupported,
  boolean clientIdMetadataDocumentSupported,
  Option<ValueSet<AcrValue>> acrValuesSupported
) {
  public ProviderMetadata {
    Objects.requireNonNull(issuer, "issuer");
    Objects.requireNonNull(authorizationEndpoint, "authorizationEndpoint");
    Objects.requireNonNull(tokenEndpoint, "tokenEndpoint");
    Objects.requireNonNull(userinfoEndpoint, "userinfoEndpoint");
    Objects.requireNonNull(jwksUri, "jwksUri");
    Objects.requireNonNull(scopesSupported, "scopesSupported");
    Objects.requireNonNull(claimsSupported, "claimsSupported");
    Objects.requireNonNull(responseTypesSupported, "responseTypesSupported");
    Objects.requireNonNull(responseModesSupported, "responseModesSupported");
    Objects.requireNonNull(grantTypesSupported, "grantTypesSupported");
    Objects.requireNonNull(subjectTypesSupported, "subjectTypesSupported");
    Objects.requireNonNull(idTokenSigningAlgValuesSupported, "idTokenSigningAlgValuesSupported");
    Objects.requireNonNull(tokenEndpointAuthMethodsSupported, "tokenEndpointAuthMethodsSupported");
    Objects.requireNonNull(codeChallengeMethodsSupported, "codeChallengeMethodsSupported");
    Objects.requireNonNull(promptValuesSupported, "promptValuesSupported");
    Objects.requireNonNull(acrValuesSupported, "acrValuesSupported");
  }

  public ProviderMetadata withIssuer(ServerUri issuer) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withAuthorizationEndpoint(ServerUri authorizationEndpoint) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withTokenEndpoint(ServerUri tokenEndpoint) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withUserinfoEndpoint(ServerUri userinfoEndpoint) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withJwksUri(ServerUri jwksUri) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withScopesSupported(ValueSet<ScopeToken> scopesSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withClaimsSupported(ValueSet<ClaimName> claimsSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withResponseTypesSupported(ValueSet<ResponseTypeParam> responseTypesSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withResponseModesSupported(ValueSet<MetadataValue> responseModesSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withGrantTypesSupported(ValueSet<GrantTypeParam> grantTypesSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withSubjectTypesSupported(ValueSet<MetadataValue> subjectTypesSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withIdTokenSigningAlgValuesSupported(ValueSet<MetadataValue> idTokenSigningAlgValuesSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withTokenEndpointAuthMethodsSupported(ValueSet<MetadataValue> tokenEndpointAuthMethodsSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withCodeChallengeMethodsSupported(ValueSet<ChallengeMethodParam> codeChallengeMethodsSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withPromptValuesSupported(ValueSet<MetadataValue> promptValuesSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withRequestParameterSupported(boolean requestParameterSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withRequestUriParameterSupported(boolean requestUriParameterSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withAuthorizationResponseIssParameterSupported(boolean authorizationResponseIssParameterSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withClientIdMetadataDocumentSupported(boolean clientIdMetadataDocumentSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }

  public ProviderMetadata withAcrValuesSupported(Option<ValueSet<AcrValue>> acrValuesSupported) {
    return new ProviderMetadata(
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      userinfoEndpoint,
      jwksUri,
      scopesSupported,
      claimsSupported,
      responseTypesSupported,
      responseModesSupported,
      grantTypesSupported,
      subjectTypesSupported,
      idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported,
      promptValuesSupported,
      requestParameterSupported,
      requestUriParameterSupported,
      authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported,
      acrValuesSupported
    );
  }
}
