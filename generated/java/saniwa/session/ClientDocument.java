// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

public record ClientDocument(
  Option<ClientId> clientId,
  ValueSet<RedirectUri> redirectUris,
  Option<ApplicationType> applicationType,
  Option<ValueSet<MetadataValue>> authMethods,
  Option<MetadataValue> authMethod,
  Option<ValueSet<GrantTypeParam>> grantTypes,
  Option<ValueSet<ResponseTypeParam>> responseTypes,
  ValueSet<DocumentCredential> credentials
) {
  public ClientDocument {
    Objects.requireNonNull(clientId, "clientId");
    Objects.requireNonNull(redirectUris, "redirectUris");
    Objects.requireNonNull(applicationType, "applicationType");
    Objects.requireNonNull(authMethods, "authMethods");
    Objects.requireNonNull(authMethod, "authMethod");
    Objects.requireNonNull(grantTypes, "grantTypes");
    Objects.requireNonNull(responseTypes, "responseTypes");
    Objects.requireNonNull(credentials, "credentials");
  }

  public ClientDocument withClientId(Option<ClientId> clientId) {
    return new ClientDocument(
      clientId,
      redirectUris,
      applicationType,
      authMethods,
      authMethod,
      grantTypes,
      responseTypes,
      credentials
    );
  }

  public ClientDocument withRedirectUris(ValueSet<RedirectUri> redirectUris) {
    return new ClientDocument(
      clientId,
      redirectUris,
      applicationType,
      authMethods,
      authMethod,
      grantTypes,
      responseTypes,
      credentials
    );
  }

  public ClientDocument withApplicationType(Option<ApplicationType> applicationType) {
    return new ClientDocument(
      clientId,
      redirectUris,
      applicationType,
      authMethods,
      authMethod,
      grantTypes,
      responseTypes,
      credentials
    );
  }

  public ClientDocument withAuthMethods(Option<ValueSet<MetadataValue>> authMethods) {
    return new ClientDocument(
      clientId,
      redirectUris,
      applicationType,
      authMethods,
      authMethod,
      grantTypes,
      responseTypes,
      credentials
    );
  }

  public ClientDocument withAuthMethod(Option<MetadataValue> authMethod) {
    return new ClientDocument(
      clientId,
      redirectUris,
      applicationType,
      authMethods,
      authMethod,
      grantTypes,
      responseTypes,
      credentials
    );
  }

  public ClientDocument withGrantTypes(Option<ValueSet<GrantTypeParam>> grantTypes) {
    return new ClientDocument(
      clientId,
      redirectUris,
      applicationType,
      authMethods,
      authMethod,
      grantTypes,
      responseTypes,
      credentials
    );
  }

  public ClientDocument withResponseTypes(Option<ValueSet<ResponseTypeParam>> responseTypes) {
    return new ClientDocument(
      clientId,
      redirectUris,
      applicationType,
      authMethods,
      authMethod,
      grantTypes,
      responseTypes,
      credentials
    );
  }

  public ClientDocument withCredentials(ValueSet<DocumentCredential> credentials) {
    return new ClientDocument(
      clientId,
      redirectUris,
      applicationType,
      authMethods,
      authMethod,
      grantTypes,
      responseTypes,
      credentials
    );
  }
}
