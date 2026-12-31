// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record StartRequestActionInput(
  RequestId rid,
  BrowserId browser,
  ClientId client,
  RedirectUri uri,
  PromptParam raw,
  Option<Duration> maxAge,
  Option<AccountId> hint,
  Option<CodeChallenge> challenge,
  Option<Nonce> nonce,
  Option<ClientState> clientState,
  ChallengeMethodParam challengeMethod,
  ResponseTypeParam responseType,
  ScopeParam scope,
  RequestObjectUse requestObject,
  boolean malformed,
  AuthorizationCode authorizationCode
) {
  public StartRequestActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(browser, "browser");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(uri, "uri");
    Objects.requireNonNull(raw, "raw");
    Objects.requireNonNull(maxAge, "maxAge");
    Objects.requireNonNull(hint, "hint");
    Objects.requireNonNull(challenge, "challenge");
    Objects.requireNonNull(nonce, "nonce");
    Objects.requireNonNull(clientState, "clientState");
    Objects.requireNonNull(challengeMethod, "challengeMethod");
    Objects.requireNonNull(responseType, "responseType");
    Objects.requireNonNull(scope, "scope");
    Objects.requireNonNull(requestObject, "requestObject");
    Objects.requireNonNull(authorizationCode, "authorizationCode");
  }

  public StartRequestActionInput withRid(RequestId rid) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withBrowser(BrowserId browser) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withClient(ClientId client) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withUri(RedirectUri uri) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withRaw(PromptParam raw) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withMaxAge(Option<Duration> maxAge) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withHint(Option<AccountId> hint) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withChallenge(Option<CodeChallenge> challenge) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withNonce(Option<Nonce> nonce) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withClientState(Option<ClientState> clientState) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withChallengeMethod(ChallengeMethodParam challengeMethod) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withResponseType(ResponseTypeParam responseType) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withScope(ScopeParam scope) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withRequestObject(RequestObjectUse requestObject) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withMalformed(boolean malformed) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }

  public StartRequestActionInput withAuthorizationCode(AuthorizationCode authorizationCode) {
    return new StartRequestActionInput(
      rid,
      browser,
      client,
      uri,
      raw,
      maxAge,
      hint,
      challenge,
      nonce,
      clientState,
      challengeMethod,
      responseType,
      scope,
      requestObject,
      malformed,
      authorizationCode
    );
  }
}
