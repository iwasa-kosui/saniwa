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
    "SHOULD で OP が主体だが、TLS を使えないときの警告は、画面の表示であり、ヘッドレスなモデルの範囲外である。redirect_uri は型の制約で https だけに限る。",
  ),
  notApplied(
    rq.rfcTokenClientAuth,
    "クライアントが主体で、OP の動作ではない。モデルにクライアント認証が無い。",
  ),
  notApplied(
    rq.coreTokenRequestClientAuth,
    "RP が主体で、OP の動作ではない。モデルにクライアント認証が無い。",
  ),
  notApplied(
    rq.rfcInvalidClient,
    "invalid_client の定義であり、クライアント認証がモデルに無いため、このエラーを返す処理が無い。",
  ),
  notApplied(
    rq.rfcInvalidClient401May,
    "MAY で、HTTP の応答がモデルに無いため、401 を返す処理が無い。",
  ),
  notApplied(
    rq.coreTokenValidationRedirectUriOmitted,
    "MAY で、モデルの交換は redirect_uri を必ず持つため、未指定の場合を扱わない。",
  ),
  notApplied(
    rq.pkceMethodDefault,
    "OPTIONAL で RP が主体である。モデルは code_challenge_method を持たず、S256 だけを扱う。",
  ),
  notApplied(
    rq.pkceChallengeRequired,
    "RP が主体である。モデルの認可リクエストは code_challenge を必ず持つ。",
  ),
  notApplied(
    rq.pkceS256Required,
    "RP が主体である。モデルのクライアントは S256 の code_challenge だけを送る。",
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
] as const;
