import { int } from "../../../generated/typescript/runtime.ts";
import type { ServerUri } from "../../../generated/typescript/session.ts";
import type { ThrottlePeriod } from "../domain/login-throttle.ts";
import type { Html } from "../host/html.ts";
import { browserHeaders, htmlResponse } from "./responses.ts";

const plain = (status: number, message: string, fields: Readonly<Record<string, string>> = {}): Response =>
  new Response(`${message}\n`, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...fields },
  });

export const undecided = {
  authorizeByGet: (authorizationEndpoint: ServerUri, encodedForm: string) =>
    new Response(null, { status: 303, headers: { location: `${authorizationEndpoint}?${encodedForm}`, "cache-control": "no-store" } }),
  seeOther: (location: string, cookies: readonly string[] = []) => new Response(null, { status: 303, headers: browserHeaders(cookies, { location }) }),
  loginRejected: (body: Html, cookies: readonly string[]) => htmlResponse(int(400), body, cookies),
  providerUnavailable: (body: Html, cookies: readonly string[]) => htmlResponse(int(502), body, cookies),
  tooManyAttempts: (body: Html, retryAfter: ThrottlePeriod) => htmlResponse(int(429), body, [], { "retry-after": String(retryAfter) }),
  unreadableRequest: () => plain(400, "リクエストを解釈できません。"),
  notFound: () => plain(404, "ページが見つかりません。"),
  methodNotAllowed: (allowed: readonly string[]) => plain(405, "このメソッドには対応していません。", { allow: allowed.join(", ") }),
  untrustedOrigin: () => plain(403, "送信元を確認できません。"),
  embeddedAuthorization: () => plain(403, "この方法では認可リクエストを開始できません。"),
  tooLarge: () => plain(413, "リクエストの本文が上限を超えています。"),
  tooManyAuthorizations: (retryAfter: ThrottlePeriod) =>
    plain(429, "認可リクエストの回数が上限に達しました。しばらく時間をおいてから、もう一度操作してください。", { "retry-after": String(retryAfter) }),
  overCapacity: () => plain(503, "サーバーが混雑しています。しばらく時間をおいてから、もう一度操作してください。", { "retry-after": "60" }),
  queryTooLarge: () => plain(414, "認可リクエストのパラメーターが上限を超えています。"),
  formTooLarge: () => plain(413, "認可リクエストのパラメーターが上限を超えています。"),
  internalError: () => plain(500, "サーバーでエラーが発生しました。"),
};
