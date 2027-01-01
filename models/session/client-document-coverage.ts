import { notApplied, unaddressed } from "../../src/dsl/core.ts";
import type { RequirementHandle } from "../../src/dsl/core.ts";
import * as rq from "./requirements.ts";

const urlChecked = "client_id の URL の判定 (isClientIdentifierUrl) で確認し、認可の開始がこの規則を使う。検査用の対応表は正しい URL の代表値だけを持つため、不変条件では確認していない。評価器の単体テストで確認する。";

const withoutInvariant = (reason: string, requirements: readonly RequirementHandle[]) => requirements.map((r) => unaddressed(r, "不変条件", reason));
const outside = (requirement: RequirementHandle, reason: string) => unaddressed(requirement, "制約と不変条件", `${reason} この処理は外側の層の要求であり、規則では確認していない。`);

export const clientDocumentUnaddressed = [
  ...withoutInvariant(urlChecked, [rq.cimdUrlHttps, rq.cimdUrlNoUserinfo, rq.cimdUrlPath, rq.cimdUrlNoDotSegments, rq.cimdUrlNoFragment]),
  ...withoutInvariant("規則は、client_id を正規化せずに文字列として比べる。表記だけが異なる client_id は代表値に無いため、不変条件では確認していない。評価器の単体テストで確認する。", [rq.cimdUrlNotNormalized]),
  ...withoutInvariant("認可コードの交換では文書を取得しないため、取得の失敗は起きない。文書で登録できない client_id の交換は、discoveredClientAuthenticated が失敗とし、invalid_client を返す。取得の失敗を表す入力がモデルに無いため、不変条件は無い。", [rq.cimdTokenEndpointFailure]),
  outside(rq.cimdDocumentFetchedUrl, "規則は、文書の client_id をリクエストの client_id と比べる。外側の層は、client_id の文字列を変えずに取得先の URL とする。"),
  outside(rq.cimdNoRedirectFollowing, "規則は、3xx を含む 200 以外の状態コードを拒否する。外側の層は、リダイレクトを追従せず、受け取った状態コードを規則に渡す。"),
  outside(rq.cimdCacheNoErrors, "外側の層は、documentRegistration が登録内容を返した応答だけをキャッシュする。"),
  outside(rq.cimdCacheNoInvalid, "外側の層は、documentRegistration が登録内容を返した応答だけをキャッシュする。"),
  outside(rq.cimdSpecialUseAddresses, "client_id の URL の判定 (isClientIdentifierUrl) は、ホストが IP アドレスの client_id も正しいと判定する。外側の層は、名前を解決した後に実際に接続するアドレスを確認し、特別用途の IP アドレスには接続しない。"),
  outside(rq.cimdLoopbackFetchProduction, "外側の層は、ループバックからの取得を許す開発用の例外を、本番の配備で使わない。"),
  outside(rq.rfc7591UnknownIgnored, "草案は、この要求を文書に適用すると書いていない。saniwa は、設計判断として同じ扱いを選ぶ。文書の型 (ClientDocument) は規則が使う項目だけを持ち、外側の層がほかの項目を除く。"),
];

const hostLayer = "文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。";

export const clientDocumentNotApplied = [
  notApplied(rq.cimdUrlClientNormalizes, "SHOULD で RP が主体である。OP は、client_id を正規化せずに文字列として比べる。"),
  notApplied(rq.cimdFetch, `SHOULD で OP が主体だが、${hostLayer}`),
  notApplied(rq.cimdAcceptHeader, `SHOULD で OP が主体だが、${hostLayer}`),
  notApplied(rq.cimdRefetch, `SHOULD で OP が主体だが、${hostLayer}`),
  notApplied(rq.cimdFetchPrivacy, `SHOULD で OP が主体だが、${hostLayer}`),
  notApplied(rq.cimdRateLimit, `MAY で OP が主体だが、${hostLayer}`),
  notApplied(rq.cimdKeepCached, `SHOULD NOT で OP が主体だが、キャッシュの保存は外側の層の要求である。${hostLayer}`),
  notApplied(rq.cimdCacheHeaders, `SHOULD で OP が主体だが、HTTP のヘッダーの読み取りは外側の層の要求である。${hostLayer}`),
  notApplied(rq.cimdInformUser, "SHOULD で OP が主体だが、利用者にエラーを知らせる画面の表示は、画面を持たないヘッドレスなモデルの範囲外である。"),
  notApplied(rq.cimdCacheMaximum, "SHOULD で OP が主体である。後の変更で扱う。キャッシュの期限を決める規則で、上限を設ける。"),
  notApplied(rq.cimdCacheMinimum, "SHOULD で OP が主体である。後の変更で扱う。キャッシュの期限を決める規則で、下限を設ける。"),
];
