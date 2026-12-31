import { applies, byDecision, extern1, fn1, partial } from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import * as rq from "./requirements.ts";
import { AccessToken, AuthorizationCode, BrowserId, BrowserSecret, ClientSecret, CodeId, RequestBindingId, RequestSecret, SecretDigest, TokenId } from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

// ダイジェストは、値を ASCII のバイト列にし、SHA-256 を計算し、パディングなしの base64url で表した43文字とする
const runtime = "std.digest";

const digestCode = extern1(
  {
    name: "digestCode",
    summary: "認可コードのダイジェストを計算する",
    runtime,
    constraint: { id: "session/storage/code-digest", title: "認可コードは、ダイジェストで識別して保存する", basis: [byDecision(dec.storedDigests)] },
  },
  param("text", AuthorizationCode),
  CodeId,
);
const digestToken = extern1(
  {
    name: "digestToken",
    summary: "アクセストークンのダイジェストを計算する",
    runtime,
    constraint: {
      id: "session/storage/token-digest",
      title: "アクセストークンは、ダイジェストで識別して保存する",
      basis: [
        applies(rq.rfc9700NoPlaintext),
        partial(rq.rfcAccessTokenConfidential, "保存での秘密だけを扱う。通信での秘密は、エンドポイントを https に限ることで守る。"),
        byDecision(dec.storedDigests),
      ],
    },
  },
  param("text", AccessToken),
  TokenId,
);
const digestBrowser = extern1(
  {
    name: "digestBrowser",
    summary: "ブラウザを識別する Cookie の値のダイジェストを計算する",
    runtime,
    constraint: { id: "session/storage/browser-digest", title: "ブラウザは、Cookie の値のダイジェストで識別して保存する", basis: [byDecision(dec.storedDigests)] },
  },
  param("text", BrowserSecret),
  BrowserId,
);
const digestRequest = extern1(
  {
    name: "digestRequest",
    summary: "認可リクエストごとの Cookie の値のダイジェストを計算する",
    runtime,
    constraint: { id: "session/storage/request-cookie-digest", title: "認可リクエストは、Cookie の値のダイジェストで照合する", basis: [byDecision(dec.storedDigests)] },
  },
  param("text", RequestSecret),
  RequestBindingId,
);
const digestClientSecret = extern1(
  {
    name: "digestClientSecret",
    summary: "client_secret のダイジェストを計算する",
    runtime,
    constraint: { id: "session/storage/client-secret-digest", title: "client_secret は、ダイジェストだけを登録する", basis: [byDecision(dec.storedDigests)] },
  },
  param("text", ClientSecret),
  SecretDigest,
);

export const codeIdOf = fn1(spec("codeIdOf", "認可コードから、保存に使う識別子を求める"), param("code", AuthorizationCode), CodeId, (code) => digestCode.call(code));
export const tokenIdOf = fn1(spec("tokenIdOf", "アクセストークンから、保存に使う識別子を求める"), param("token", AccessToken), TokenId, (token) => digestToken.call(token));
export const browserIdOf = fn1(spec("browserIdOf", "Cookie の値から、ブラウザの識別子を求める"), param("secret", BrowserSecret), BrowserId, (secret) => digestBrowser.call(secret));
export const requestBindingOf = fn1(spec("requestBindingOf", "認可リクエストごとの Cookie の値から、照合に使う識別子を求める"), param("secret", RequestSecret), RequestBindingId, (secret) =>
  digestRequest.call(secret));
export const secretDigestOf = fn1(spec("secretDigestOf", "client_secret から、登録に使うダイジェストを求める"), param("secret", ClientSecret), SecretDigest, (secret) =>
  digestClientSecret.call(secret));

export const secretExterns = [digestCode, digestToken, digestBrowser, digestRequest, digestClientSecret] as const;
export const secretFns = [codeIdOf, tokenIdOf, browserIdOf, requestBindingOf, secretDigestOf] as const;
