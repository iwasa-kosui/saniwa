import { none, some } from "../../generated/typescript/runtime.ts";
import { successStatus } from "../../generated/typescript/session.ts";
import type { ClientId, RedirectUri, ServerUri } from "../../generated/typescript/session.ts";
import { html } from "../typescript-op/host/html.ts";
import { createDispatcher } from "../typescript-op/http/dispatch.ts";
import type { Handler, Methods } from "../typescript-op/http/dispatch.ts";

export type PageDependencies = {
  readonly issuer: ServerUri;
  readonly client: ClientId;
  readonly redirectUri: RedirectUri;
  readonly script: string;
  readonly reportError: (error: unknown) => void;
};

export const createPage = ({ issuer, client, redirectUri, script, reportError }: PageDependencies): Handler => {
  const document = html`<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>CORS の確認</title>
</head>
<body data-issuer="${issuer}" data-client-id="${client}" data-redirect-uri="${redirectUri}">
<h1>CORS の確認</h1>
<button type="button" id="probe">応答の読み取り</button>
<button type="button" id="login">ログイン</button>
<ol id="results"></ol>
<script type="module" src="/app.js"></script>
</body>
</html>
`.toString();
  const contentSecurityPolicy = `default-src 'none'; script-src 'self'; connect-src ${issuer}; base-uri 'none'; frame-ancestors 'none'`;

  const file = (contentType: string, body: string): Methods => {
    const headers = {
      "content-type": contentType,
      "content-security-policy": contentSecurityPolicy,
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff",
    };
    return new Map([["GET", async () => new Response(body, { status: successStatus, headers })]]);
  };

  const page = file("text/html; charset=utf-8", document);
  const routes: ReadonlyMap<string, Methods> = new Map([
    ["/", page],
    [new URL(redirectUri).pathname, page],
    ["/app.js", file("text/javascript; charset=utf-8", script)],
  ]);
  return createDispatcher((path) => {
    const methods = routes.get(path);
    return methods === undefined ? none() : some(methods);
  }, reportError);
};
