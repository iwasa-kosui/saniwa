// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Result;

/** 配備ごとに実装を渡す外部関数 */
public interface Externs {
  /** 文字列を ASCII のバイト列に変換する (std.ascii) */
  AsciiBytes asciiBytes(CodeVerifier text);

  /** SHA-256 のダイジェストを計算する (std.sha256) */
  Digest sha256(AsciiBytes input);

  /** パディングなしの base64url に符号化する (std.base64url) */
  CodeChallenge base64url(Digest digest);

  /** redirect_uri を、スキーム、権限部の有無、userinfo、ホスト、ポート、パス、クエリ、フラグメントに分ける。構文に合わないか、ホストがパーセントエンコードを含むか、スキームかホストに大文字を含むか、ホストが末尾のドットで終わるか、http と https でホストが無ければ、失敗を返す (std.uri.parse)。契約のテストベクター: tests/vectors/uri-interpretation.json */
  Result<UriParts, UriError> interpretUri(RedirectUri uri);

  /** 発行者の識別子とエンドポイントの URI を部品に分ける。契約は redirect_uri の解釈と同じである (std.uri.parse) */
  Result<UriParts, UriError> interpretServerUri(ServerUri uri);

  /** 認可コードのダイジェストを計算する (std.digest) */
  CodeId digestCode(AuthorizationCode text);

  /** アクセストークンのダイジェストを計算する (std.digest) */
  TokenId digestToken(AccessToken text);

  /** ブラウザを識別する Cookie の値のダイジェストを計算する (std.digest) */
  BrowserId digestBrowser(BrowserSecret text);

  /** 認可リクエストごとの Cookie の値のダイジェストを計算する (std.digest) */
  RequestBindingId digestRequest(RequestSecret text);

  /** client_secret のダイジェストを計算する (std.digest) */
  SecretDigest digestClientSecret(ClientSecret text);

  /** client_id を URL として部品に分ける。契約は redirect_uri の解釈と同じである (std.uri.parse) */
  Result<UriParts, UriError> interpretClientIdentifier(ClientId client);
}
