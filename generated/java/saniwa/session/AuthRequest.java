// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

public record AuthRequest(
  RequestBindingId binding,
  ClientId client,
  RegistrationSource source,
  RedirectUri redirectUri,
  ValueSet<ScopeToken> scopes,
  ValueSet<Prompt> prompts,
  Option<Duration> maxAge,
  Option<AccountId> idTokenHint,
  Option<CodeChallenge> codeChallenge,
  Option<Nonce> nonce,
  Option<ClientState> clientState,
  long expiresAt,
  RequestState state
) {
  public AuthRequest {
    Objects.requireNonNull(binding, "binding");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(source, "source");
    Objects.requireNonNull(redirectUri, "redirectUri");
    Objects.requireNonNull(scopes, "scopes");
    Objects.requireNonNull(prompts, "prompts");
    Objects.requireNonNull(maxAge, "maxAge");
    Objects.requireNonNull(idTokenHint, "idTokenHint");
    Objects.requireNonNull(codeChallenge, "codeChallenge");
    Objects.requireNonNull(nonce, "nonce");
    Objects.requireNonNull(clientState, "clientState");
    Ints.requireSafe(expiresAt, "expiresAt");
    Objects.requireNonNull(state, "state");
  }

  public AuthRequest withBinding(RequestBindingId binding) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withClient(ClientId client) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withSource(RegistrationSource source) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withRedirectUri(RedirectUri redirectUri) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withScopes(ValueSet<ScopeToken> scopes) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withPrompts(ValueSet<Prompt> prompts) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withMaxAge(Option<Duration> maxAge) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withIdTokenHint(Option<AccountId> idTokenHint) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withCodeChallenge(Option<CodeChallenge> codeChallenge) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withNonce(Option<Nonce> nonce) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withClientState(Option<ClientState> clientState) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withExpiresAt(long expiresAt) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }

  public AuthRequest withState(RequestState state) {
    return new AuthRequest(
      binding,
      client,
      source,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      expiresAt,
      state
    );
  }
}
