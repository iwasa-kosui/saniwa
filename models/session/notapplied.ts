import { notApplied } from "../../src/dsl/core.ts";
import * as rq from "./requirements.ts";

export const notAppliedRequirements = [
  notApplied(
    rq.rfc9110UserinfoSender,
    "主体が送信者で、OP への要求ではない。OP は redirect_uri を受け取る側であり、登録と照合で userinfo を拒否する。この拒否は、userinfo を拒否する設計判断が扱う。",
  ),
  notApplied(
    rq.rfcRedirectErrorInform,
    "SHOULD で OP が主体だが、資源所有者にエラーを知らせる画面の表示は、画面を持たないヘッドレスなモデルの範囲外である。リダイレクトを伴わない失敗は、失敗の状態として呼び出し側に返す。",
  ),
  notApplied(
    rq.rfcRedirectTlsWarn,
    "SHOULD で OP が主体だが、TLS を使えないときの警告は、画面の表示であり、ヘッドレスなモデルの範囲外である。redirect_uri は、web クライアントには https だけを許す。ネイティブクライアントには、https のほか、http のループバックと独自スキームも許し、この2つは TLS を使わない。いずれの場合も警告は出さない。",
  ),
  notApplied(
    rq.rfcTokenClientAuth,
    "クライアントが主体で、OP の動作ではない。OP が認証を求めることは、rfc6749/token-request/require-client-auth で扱う。",
  ),
  notApplied(
    rq.coreTokenValidationRedirectUriOmitted,
    "MAY で、redirect_uri の無い交換を受け付けない。checkTokenRequest が invalid_request で拒否する。",
  ),
  notApplied(
    rq.pkceChallengeRequired,
    "RP が主体である。OP が code_challenge の無いリクエストを拒否する条件は、rfc7636/code-challenge/missing-error と設定が扱う。",
  ),
  notApplied(
    rq.pkceS256Required,
    "RP が主体である。モデルのクライアントは、code_challenge を送るときは S256 だけを使う。",
  ),
  notApplied(
    rq.pkceVerifierEntropy,
    "SHOULD で RP が主体である。code_verifier の生成はモデルに無く、代表値だけで検査する。",
  ),
  notApplied(
    rq.coreRedirectUriRequired,
    "RP が主体である。モデルの認可リクエストは redirect_uri を必ず持つ。",
  ),
  notApplied(
    rq.rfc8252LoopbackIpVersion,
    "SHOULD NOT で RP が主体である。クライアントが IP のバージョンを仮定しないことはクライアントの動作で、OP の動作ではない。",
  ),
  notApplied(
    rq.rfc8252LoopbackBind,
    "RECOMMENDED で RP が主体である。ループバックへの束縛はクライアントの動作で、OP の動作ではない。",
  ),
  notApplied(
    rq.rfc8252LoopbackListen,
    "語なしで RP が主体である。ループバックのインターフェースだけで待ち受けることはクライアントの動作で、OP の動作ではない。",
  ),
  notApplied(
    rq.rfc8252PlatformInfo,
    "MAY で OP が主体だが、OS 固有の識別情報の登録はモデルに無い。",
  ),
  notApplied(
    rq.dcrWebNoLocalhost,
    "Implicit Grant を使う web クライアントに限る要求で、RP が主体である。モデルにグラント種別が無いため適用しない。web クライアントのホスト名の localhost は、設計判断により制限しない。",
  ),
  notApplied(
    rq.rfcUnauthenticatedClientId,
    "RP が主体である。モデルの交換は client_id を必ず持つ。",
  ),
  notApplied(
    rq.coreClientAuthDefault,
    "登録の入力で認証の方法を省略した場合の既定値である。モデルの登録内容は認証の方法を必ず持ち、省略を表さない。",
  ),
  notApplied(
    rq.bearerHeader,
    "RP が主体である。OP は、Authorization ヘッダーのアクセストークンを受け付ける。",
  ),
  notApplied(
    rq.bearerForm,
    "MAY で RP が主体である。OP は、POST の本文のアクセストークンも受け付ける。",
  ),
  notApplied(
    rq.coreUserInfoCors,
    "モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで UserInfo エンドポイントの CORS に対応し、tests/example-cors.test.ts がその動作を確認している。生成するコードは CORS に対応しない。",
  ),
  notApplied(
    rq.coreUserInfoOmit,
    "モデルにクレームの値が無いため、制約が無い。値の無いクレームを応答から除くことは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。",
  ),
  notApplied(
    rq.rfcGrantTypeCode,
    "RP が主体である。authorization_code 以外の grant_type は、checkTokenRequest が unsupported_grant_type で拒否する。",
  ),
  notApplied(
    rq.coreIdTokenAcrRegisteredMeaning,
    "OP は登録名を受け付けないため、登録名を別の意味で使うことは無い。組み込む側が IANA に登録済みの URI を設定する場合は、登録された意味を満たす責任が組み込む側にある。",
  ),
  notApplied(
    rq.rfc9470AcrNecessary,
    "SHOULD で OP が主体だが、対象はアクセストークンで、saniwa のアクセストークンは acr を運ばない。エラーにすると、acr_values を希望として送る既存のクライアントのログインが失敗する。",
  ),
  notApplied(
    rq.rfc9470MetadataSignal,
    "saniwa は RFC 9470 に対応していない。acr_values_supported の公開は、Discovery の任意の項目として行う。",
  ),
] as const;
