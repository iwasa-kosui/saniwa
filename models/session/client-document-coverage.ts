import { notApplied, unaddressed } from "../../src/dsl/core.ts";
import type { RequirementHandle } from "../../src/dsl/core.ts";
import * as rq from "./requirements.ts";

const urlChecked = "client_id の URL の判定 (isClientIdentifierUrl) で確認する。この規則を認可の操作から呼ばないため、不変条件は無い。認可の操作につなぐ変更で、不変条件を加える。";
const documentChecked = "文書の検証 (documentRegistration) で確認する。この規則を認可の操作から呼ばないため、不変条件は無い。認可の操作につなぐ変更で、不変条件を加える。";

const withoutInvariant = (reason: string, requirements: readonly RequirementHandle[]) => requirements.map((r) => unaddressed(r, "不変条件", reason));
const outside = (requirement: RequirementHandle, reason: string) => unaddressed(requirement, "制約と不変条件", `${reason} この処理は外側の層の要求であり、規則では確認していない。`);
const later = (requirement: RequirementHandle, reason: string) => unaddressed(requirement, "制約と不変条件", `後の変更で扱う。${reason}`);

export const clientDocumentUnaddressed = [
  ...withoutInvariant(urlChecked, [rq.cimdUrlHttps, rq.cimdUrlNoUserinfo, rq.cimdUrlPath, rq.cimdUrlNoDotSegments, rq.cimdUrlNoFragment]),
  ...withoutInvariant(documentChecked, [
    rq.cimdUrlComparison,
    rq.cimdUrlNotNormalized,
    rq.cimdDocumentClientId,
    rq.cimdDocumentStatus,
    rq.cimdNoClientSecret,
    rq.cimdSharedSecretMethodsAny,
    rq.cimdNoPrivateKey,
    rq.cimdOneKeySource,
    rq.cimdRedirectRegistration,
    rq.cimdAuthNoneAssumed,
    rq.cimdAuthNoDefault,
    rq.cimdAuthRecognizesList,
    rq.cimdAuthMethodListed,
    rq.cimdAuthUnsupported,
    rq.cimdIntersection,
    rq.cimdEmptyIntersection,
    rq.cimdOtherStatus,
  ]),
  outside(rq.cimdDocumentFetchedUrl, "規則は、文書の client_id をリクエストの client_id と比べる。外側の層は、client_id の文字列を変えずに取得先の URL とする。"),
  outside(rq.cimdNoRedirectFollowing, "規則は、3xx を含む 200 以外の状態コードを拒否する。外側の層は、リダイレクトを追従せず、受け取った状態コードを規則に渡す。"),
  outside(rq.cimdCacheNoErrors, "外側の層は、documentRegistration が登録内容を返した応答だけをキャッシュする。"),
  outside(rq.cimdCacheNoInvalid, "外側の層は、documentRegistration が登録内容を返した応答だけをキャッシュする。"),
  outside(rq.cimdSpecialUseAddresses, "client_id の URL の判定 (isClientIdentifierUrl) は、ホストが IP アドレスの client_id も正しいと判定する。外側の層は、名前を解決した後に実際に接続するアドレスを確認し、特別用途の IP アドレスには接続しない。"),
  outside(rq.cimdLoopbackFetchProduction, "外側の層は、ループバックからの取得を許す開発用の例外を、本番の配備で使わない。"),
  outside(rq.rfc7591UnknownIgnored, "草案は、この要求を文書に適用すると書いていない。saniwa は、設計判断として同じ扱いを選ぶ。文書の型 (ClientDocument) は規則が使う項目だけを持ち、外側の層がほかの項目を除く。"),
  later(rq.cimdRedirectExact, "文書から作った登録内容を、認可リクエストの redirect_uri と照合する処理は、認可の操作につなぐ変更で加える。照合には、既存の redirectUriMatches を使う。"),
  later(rq.cimdAuthRejectCredentials, "文書で登録したクライアントのトークンリクエストの認証は、認可の操作につなぐ変更で加える。"),
  later(rq.cimdNoRedirectOnFailure, "documentRegistration は失敗の理由だけを返す。リダイレクトしない応答は、認可の操作につなぐ変更で加える。"),
  later(rq.cimdTokenEndpointFailure, "認可コードの交換では文書を取得しない設計とする。文書で登録したクライアントの交換の応答は、認可の操作につなぐ変更で決める。"),
  later(rq.cimdResponseIss, "認可応答は、既存の redirectOf が必ず iss を含める。文書で登録したクライアントへの応答は、認可の操作につなぐ変更で加える。"),
  later(rq.cimdMetadataSupport, "文書による登録を認可の操作で使えないため、対応していると示さない。メタデータの項目は、認可の操作につなぐ変更で加える。"),
  later(rq.cimdDecisionScope, "同意は、既存の規則がクライアントごとに記録する。文書で登録したクライアントの同意は、認可の操作につなぐ変更で加える。resource パラメーターには対応していない。"),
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
  notApplied(rq.cimdAbortOnFailure, "SHOULD で OP が主体である。後の変更で扱う。認可リクエストの中止は、認可の操作につなぐ変更で加える。"),
  notApplied(rq.cimdRedirectLoopback, "ポートの違いを許す例外である。後の変更で扱う。認可リクエストの redirect_uri との照合は、認可の操作につなぐ変更で加え、既存の redirectUriMatches の例外を使う。"),
  notApplied(rq.cimdHostnameDisplay, "SHOULD で OP が主体である。後の変更で扱う。画面に渡すホスト名は、認可の操作につなぐ変更で応答に加える。表示は外側の層の要求である。"),
  notApplied(rq.cimdCacheMaximum, "SHOULD で OP が主体である。後の変更で扱う。キャッシュの期限を決める規則で、上限を設ける。"),
  notApplied(rq.cimdCacheMinimum, "SHOULD で OP が主体である。後の変更で扱う。キャッシュの期限を決める規則で、下限を設ける。"),
];
