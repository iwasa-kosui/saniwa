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
  CodeId codeId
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
    Objects.requireNonNull(codeId, "codeId");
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
      codeId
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
      codeId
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
      codeId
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
      codeId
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
      codeId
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
      codeId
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
      codeId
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
      codeId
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
      codeId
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
      codeId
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
      codeId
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
      codeId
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
      codeId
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
      codeId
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
      codeId
    );
  }

  public StartRequestActionInput withCodeId(CodeId codeId) {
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
      codeId
    );
  }
}
