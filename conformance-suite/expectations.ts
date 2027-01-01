import { Expectation } from "./domain/expectation.ts";
import { ModuleName, Reason } from "./domain/values.ts";

export const expectations: readonly Expectation[] = [
  Expectation.of(
    ModuleName.from("oidcc-prompt-login"),
    "Review",
    Reason.from("試験が画面の目視確認を求める。prompt=login を含む2回目の要求でログイン画面が表示され、試験は auth_time が1回目より後であることを確認している"),
  ),
  Expectation.of(
    ModuleName.from("oidcc-max-age-1"),
    "Review",
    Reason.from("試験が画面の目視確認を求める。max_age=1 を含む2回目の要求でログイン画面が表示され、試験は auth_time が1回目より後であることを確認している"),
  ),
  Expectation.of(
    ModuleName.from("oidcc-ensure-registered-redirect-uri"),
    "Review",
    Reason.from("試験が画面の目視確認を求める。未登録の redirect_uri に対し、OP はリダイレクトせずに 400 のエラー画面を表示する"),
  ),
  Expectation.of(
    ModuleName.from("oidcc-ensure-request-object-with-redirect-uri"),
    "Review",
    Reason.from("試験が画面の目視確認を求める。request パラメーターがあっても、OP は未登録の redirect_uri を先に検出し、リダイレクトせずに 400 のエラー画面を表示する"),
  ),
  Expectation.of(
    ModuleName.from("oidcc-unsigned-request-object-supported-correctly-or-rejected-as-unsupported"),
    "Skipped",
    Reason.from("OP は request_not_supported を返す。OpenID Connect Core 6.1 は request パラメーターへの対応を任意とする"),
  ),
  Expectation.of(
    ModuleName.from("oidcc-refresh-token"),
    "Skipped",
    Reason.from("OP はリフレッシュトークンを発行しない。RFC 6749 1.5 はリフレッシュトークンの発行を任意とする"),
  ),
];
