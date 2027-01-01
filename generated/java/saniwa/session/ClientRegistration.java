// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

public record ClientRegistration(
  Option<ApplicationType> applicationType,
  ValueSet<RedirectUri> redirectUris,
  ClientAuthentication authentication,
  ValueSet<Scope> scopes
) {
  public ClientRegistration {
    Objects.requireNonNull(applicationType, "applicationType");
    Objects.requireNonNull(redirectUris, "redirectUris");
    Objects.requireNonNull(authentication, "authentication");
    Objects.requireNonNull(scopes, "scopes");
  }

  public ClientRegistration withApplicationType(Option<ApplicationType> applicationType) {
    return new ClientRegistration(applicationType, redirectUris, authentication, scopes);
  }

  public ClientRegistration withRedirectUris(ValueSet<RedirectUri> redirectUris) {
    return new ClientRegistration(applicationType, redirectUris, authentication, scopes);
  }

  public ClientRegistration withAuthentication(ClientAuthentication authentication) {
    return new ClientRegistration(applicationType, redirectUris, authentication, scopes);
  }

  public ClientRegistration withScopes(ValueSet<Scope> scopes) {
    return new ClientRegistration(applicationType, redirectUris, authentication, scopes);
  }
}
