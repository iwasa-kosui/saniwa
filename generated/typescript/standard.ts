// session: DSL から生成した外部関数の標準の実装。手で編集しない。DSL を変更し、pnpm gen で再生成する。
import * as $ from "./runtime.ts";
import * as s from "./session.ts";
import * as std from "./std.ts";

/** 外部関数の標準の実装 */
export const standardExterns: s.Externs = {
  asciiBytes: (text) => s.AsciiBytes.from(std.asciiBytes(text)),
  sha256: (input) => s.Digest.from(std.sha256(input)),
  base64url: (digest) => s.CodeChallenge.from(std.base64url(digest)),
  interpretUri: (uri) => {
    const r = std.parseUri(uri);
    if (r.kind === "Err") return $.err<s.UriParts, s.UriError>(s.UriError[r.value]);
    return $.ok<s.UriParts, s.UriError>(s.UriParts.of({
      scheme: s.UriScheme.from(r.value.scheme),
      hasAuthority: r.value.hasAuthority,
      userinfo: r.value.userinfo.kind === "Some" ? $.some<s.UriUserinfo>(s.UriUserinfo.from(r.value.userinfo.value)) : $.none<s.UriUserinfo>(),
      host: s.UriHost.from(r.value.host),
      port: r.value.port.kind === "Some" ? $.some<s.UriPort>(s.UriPort.from(r.value.port.value)) : $.none<s.UriPort>(),
      path: s.UriPath.from(r.value.path),
      query: r.value.query.kind === "Some" ? $.some<s.UriQuery>(s.UriQuery.from(r.value.query.value)) : $.none<s.UriQuery>(),
      fragment: r.value.fragment.kind === "Some" ? $.some<s.UriFragment>(s.UriFragment.from(r.value.fragment.value)) : $.none<s.UriFragment>(),
    }));
  },
  interpretServerUri: (uri) => {
    const r = std.parseUri(uri);
    if (r.kind === "Err") return $.err<s.UriParts, s.UriError>(s.UriError[r.value]);
    return $.ok<s.UriParts, s.UriError>(s.UriParts.of({
      scheme: s.UriScheme.from(r.value.scheme),
      hasAuthority: r.value.hasAuthority,
      userinfo: r.value.userinfo.kind === "Some" ? $.some<s.UriUserinfo>(s.UriUserinfo.from(r.value.userinfo.value)) : $.none<s.UriUserinfo>(),
      host: s.UriHost.from(r.value.host),
      port: r.value.port.kind === "Some" ? $.some<s.UriPort>(s.UriPort.from(r.value.port.value)) : $.none<s.UriPort>(),
      path: s.UriPath.from(r.value.path),
      query: r.value.query.kind === "Some" ? $.some<s.UriQuery>(s.UriQuery.from(r.value.query.value)) : $.none<s.UriQuery>(),
      fragment: r.value.fragment.kind === "Some" ? $.some<s.UriFragment>(s.UriFragment.from(r.value.fragment.value)) : $.none<s.UriFragment>(),
    }));
  },
  digestCode: (text) => s.CodeId.from(std.digestOf(text.reveal())),
  digestToken: (text) => s.TokenId.from(std.digestOf(text.reveal())),
  digestBrowser: (text) => s.BrowserId.from(std.digestOf(text.reveal())),
  digestRequest: (text) => s.RequestBindingId.from(std.digestOf(text.reveal())),
  digestClientSecret: (text) => s.SecretDigest.from(std.digestOf(text.reveal())),
  interpretClientIdentifier: (client) => {
    const r = std.parseUri(client);
    if (r.kind === "Err") return $.err<s.UriParts, s.UriError>(s.UriError[r.value]);
    return $.ok<s.UriParts, s.UriError>(s.UriParts.of({
      scheme: s.UriScheme.from(r.value.scheme),
      hasAuthority: r.value.hasAuthority,
      userinfo: r.value.userinfo.kind === "Some" ? $.some<s.UriUserinfo>(s.UriUserinfo.from(r.value.userinfo.value)) : $.none<s.UriUserinfo>(),
      host: s.UriHost.from(r.value.host),
      port: r.value.port.kind === "Some" ? $.some<s.UriPort>(s.UriPort.from(r.value.port.value)) : $.none<s.UriPort>(),
      path: s.UriPath.from(r.value.path),
      query: r.value.query.kind === "Some" ? $.some<s.UriQuery>(s.UriQuery.from(r.value.query.value)) : $.none<s.UriQuery>(),
      fragment: r.value.fragment.kind === "Some" ? $.some<s.UriFragment>(s.UriFragment.from(r.value.fragment.value)) : $.none<s.UriFragment>(),
    }));
  },
};
