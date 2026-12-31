import type { ServerUri } from "../../../generated/typescript/session.ts";

const plain = (status: number, message: string, fields: Readonly<Record<string, string>> = {}): Response =>
  new Response(`${message}\n`, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...fields },
  });

export const undecided = {
  authorizeByGet: (authorizationEndpoint: ServerUri, encodedForm: string) =>
    new Response(null, { status: 303, headers: { location: `${authorizationEndpoint}?${encodedForm}`, "cache-control": "no-store" } }),
  notFound: () => plain(404, "ページが見つかりません。"),
  methodNotAllowed: (allowed: readonly string[]) => plain(405, "このメソッドには対応していません。", { allow: allowed.join(", ") }),
  untrustedOrigin: () => plain(403, "送信元を確認できません。"),
  tooLarge: () => plain(413, "リクエストの本文が上限を超えています。"),
  internalError: () => plain(500, "サーバーでエラーが発生しました。"),
};
