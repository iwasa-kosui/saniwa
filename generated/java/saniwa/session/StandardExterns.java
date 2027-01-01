// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Result;
import saniwa.std.StandardFunctions;

/** 外部関数の標準の実装。JDK だけを使う */
public final class StandardExterns implements Externs {
  @Override
  public AsciiBytes asciiBytes(CodeVerifier text) {
    return AsciiBytes.of(StandardFunctions.asciiBytes(text.value()));
  }

  @Override
  public Digest sha256(AsciiBytes input) {
    return Digest.of(StandardFunctions.sha256(input.value()));
  }

  @Override
  public CodeChallenge base64url(Digest digest) {
    return CodeChallenge.of(StandardFunctions.base64url(digest.value()));
  }

  @Override
  public Result<UriParts, UriError> interpretUri(RedirectUri uri) {
    return switch (StandardFunctions.parseUri(uri.value())) {
      case Result.Ok(var found) -> Result.ok(
        new UriParts(
          UriScheme.of(found.scheme()),
          found.hasAuthority(),
          found.userinfo().map(UriUserinfo::of),
          UriHost.of(found.host()),
          found.port().map(UriPort::of),
          UriPath.of(found.path()),
          found.query().map(UriQuery::of),
          found.fragment().map(UriFragment::of)
        )
      );
      case Result.Err(var failure) -> Result.err(
        switch (failure) {
          case UNPARSEABLE -> UriError.UNPARSEABLE;
          case PERCENT_ENCODED_HOST -> UriError.PERCENT_ENCODED_HOST;
          case NOT_LOWERCASE -> UriError.NOT_LOWERCASE;
          case TRAILING_DOT_HOST -> UriError.TRAILING_DOT_HOST;
          case MISSING_HOST -> UriError.MISSING_HOST;
        }
      );
    };
  }

  @Override
  public Result<UriParts, UriError> interpretServerUri(ServerUri uri) {
    return switch (StandardFunctions.parseUri(uri.value())) {
      case Result.Ok(var found) -> Result.ok(
        new UriParts(
          UriScheme.of(found.scheme()),
          found.hasAuthority(),
          found.userinfo().map(UriUserinfo::of),
          UriHost.of(found.host()),
          found.port().map(UriPort::of),
          UriPath.of(found.path()),
          found.query().map(UriQuery::of),
          found.fragment().map(UriFragment::of)
        )
      );
      case Result.Err(var failure) -> Result.err(
        switch (failure) {
          case UNPARSEABLE -> UriError.UNPARSEABLE;
          case PERCENT_ENCODED_HOST -> UriError.PERCENT_ENCODED_HOST;
          case NOT_LOWERCASE -> UriError.NOT_LOWERCASE;
          case TRAILING_DOT_HOST -> UriError.TRAILING_DOT_HOST;
          case MISSING_HOST -> UriError.MISSING_HOST;
        }
      );
    };
  }

  @Override
  public CodeId digestCode(AuthorizationCode text) {
    return CodeId.of(StandardFunctions.digest(text.reveal()));
  }

  @Override
  public TokenId digestToken(AccessToken text) {
    return TokenId.of(StandardFunctions.digest(text.reveal()));
  }

  @Override
  public BrowserId digestBrowser(BrowserSecret text) {
    return BrowserId.of(StandardFunctions.digest(text.reveal()));
  }

  @Override
  public RequestBindingId digestRequest(RequestSecret text) {
    return RequestBindingId.of(StandardFunctions.digest(text.reveal()));
  }

  @Override
  public SecretDigest digestClientSecret(ClientSecret text) {
    return SecretDigest.of(StandardFunctions.digest(text.reveal()));
  }

  @Override
  public Result<UriParts, UriError> interpretClientIdentifier(ClientId client) {
    return switch (StandardFunctions.parseUri(client.value())) {
      case Result.Ok(var found) -> Result.ok(
        new UriParts(
          UriScheme.of(found.scheme()),
          found.hasAuthority(),
          found.userinfo().map(UriUserinfo::of),
          UriHost.of(found.host()),
          found.port().map(UriPort::of),
          UriPath.of(found.path()),
          found.query().map(UriQuery::of),
          found.fragment().map(UriFragment::of)
        )
      );
      case Result.Err(var failure) -> Result.err(
        switch (failure) {
          case UNPARSEABLE -> UriError.UNPARSEABLE;
          case PERCENT_ENCODED_HOST -> UriError.PERCENT_ENCODED_HOST;
          case NOT_LOWERCASE -> UriError.NOT_LOWERCASE;
          case TRAILING_DOT_HOST -> UriError.TRAILING_DOT_HOST;
          case MISSING_HOST -> UriError.MISSING_HOST;
        }
      );
    };
  }
}
