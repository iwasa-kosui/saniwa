// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

public record AuthRequest(
  RequestBindingId binding,
  ClientId client,
  RedirectUri redirectUri,
  ValueSet<ScopeToken> scopes,
  ValueSet<Prompt> prompts,
  Option<Duration> maxAge,
  Option<AccountId> idTokenHint,
  Option<CodeChallenge> codeChallenge,
  Option<Nonce> nonce,
  Option<ClientState> clientState,
  RequestState state
) {
  public AuthRequest {
    Objects.requireNonNull(binding, "binding");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(redirectUri, "redirectUri");
    Objects.requireNonNull(scopes, "scopes");
    Objects.requireNonNull(prompts, "prompts");
    Objects.requireNonNull(maxAge, "maxAge");
    Objects.requireNonNull(idTokenHint, "idTokenHint");
    Objects.requireNonNull(codeChallenge, "codeChallenge");
    Objects.requireNonNull(nonce, "nonce");
    Objects.requireNonNull(clientState, "clientState");
    Objects.requireNonNull(state, "state");
  }

  public AuthRequest withBinding(RequestBindingId binding) {
    return new AuthRequest(
      binding,
      client,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      state
    );
  }

  public AuthRequest withClient(ClientId client) {
    return new AuthRequest(
      binding,
      client,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      state
    );
  }

  public AuthRequest withRedirectUri(RedirectUri redirectUri) {
    return new AuthRequest(
      binding,
      client,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      state
    );
  }

  public AuthRequest withScopes(ValueSet<ScopeToken> scopes) {
    return new AuthRequest(
      binding,
      client,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      state
    );
  }

  public AuthRequest withPrompts(ValueSet<Prompt> prompts) {
    return new AuthRequest(
      binding,
      client,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      state
    );
  }

  public AuthRequest withMaxAge(Option<Duration> maxAge) {
    return new AuthRequest(
      binding,
      client,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      state
    );
  }

  public AuthRequest withIdTokenHint(Option<AccountId> idTokenHint) {
    return new AuthRequest(
      binding,
      client,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      state
    );
  }

  public AuthRequest withCodeChallenge(Option<CodeChallenge> codeChallenge) {
    return new AuthRequest(
      binding,
      client,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      state
    );
  }

  public AuthRequest withNonce(Option<Nonce> nonce) {
    return new AuthRequest(
      binding,
      client,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      state
    );
  }

  public AuthRequest withClientState(Option<ClientState> clientState) {
    return new AuthRequest(
      binding,
      client,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      state
    );
  }

  public AuthRequest withState(RequestState state) {
    return new AuthRequest(
      binding,
      client,
      redirectUri,
      scopes,
      prompts,
      maxAge,
      idTokenHint,
      codeChallenge,
      nonce,
      clientState,
      state
    );
  }
}
