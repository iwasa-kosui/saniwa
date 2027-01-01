// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record StartParams(
  BrowserId browser,
  ClientId client,
  RedirectUri redirectUri,
  PromptParam prompt,
  Option<Duration> maxAge,
  Option<AccountId> idTokenHint,
  Option<CodeChallenge> codeChallenge,
  ChallengeMethodParam challengeMethod,
  Option<Nonce> nonce,
  Option<ClientState> clientState,
  ResponseTypeParam responseType,
  ScopeParam scope,
  RequestObjectUse requestObject,
  boolean malformed,
  Option<DocumentResponse> document
) {
  public StartParams {
    Objects.requireNonNull(browser, "browser");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(redirectUri, "redirectUri");
    Objects.requireNonNull(prompt, "prompt");
    Objects.requireNonNull(maxAge, "maxAge");
    Objects.requireNonNull(idTokenHint, "idTokenHint");
    Objects.requireNonNull(codeChallenge, "codeChallenge");
    Objects.requireNonNull(challengeMethod, "challengeMethod");
    Objects.requireNonNull(nonce, "nonce");
    Objects.requireNonNull(clientState, "clientState");
    Objects.requireNonNull(responseType, "responseType");
    Objects.requireNonNull(scope, "scope");
    Objects.requireNonNull(requestObject, "requestObject");
    Objects.requireNonNull(document, "document");
  }

  public StartParams withBrowser(BrowserId browser) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withClient(ClientId client) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withRedirectUri(RedirectUri redirectUri) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withPrompt(PromptParam prompt) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withMaxAge(Option<Duration> maxAge) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withIdTokenHint(Option<AccountId> idTokenHint) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withCodeChallenge(Option<CodeChallenge> codeChallenge) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withChallengeMethod(ChallengeMethodParam challengeMethod) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withNonce(Option<Nonce> nonce) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withClientState(Option<ClientState> clientState) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withResponseType(ResponseTypeParam responseType) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withScope(ScopeParam scope) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withRequestObject(RequestObjectUse requestObject) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withMalformed(boolean malformed) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }

  public StartParams withDocument(Option<DocumentResponse> document) {
    return new StartParams(
      browser,
      client,
      redirectUri,
      prompt,
      maxAge,
      idTokenHint,
      codeChallenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
      document
    );
  }
}
