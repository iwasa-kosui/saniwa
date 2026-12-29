import { defineDecision } from "../../src/dsl/core.ts";
import {
  coreMaxAge,
  corePromptDisplayConsent,
  corePromptDisplaySelectAccount,
  registrationCreate,
  rfcRedirectTls,
} from "./requirements.ts";

export const operationOrder = defineDecision({
  id: "saniwa/operation/order",
  title: "操作の順序",
  reason:
    "操作の順序は create、select_account、login、consent とする。確認した節 (Core 3.1.2.1 から 3.1.2.3 と prompt=create の仕様) に順序の規定が見当たらないため、saniwa が決めた。",
  relates: [registrationCreate, corePromptDisplaySelectAccount, corePromptDisplayConsent],
});

export const noCustomScheme = defineDecision({
  id: "saniwa/redirect-uri/no-custom-scheme",
  title: "独自スキームの redirect_uri を許さない",
  reason:
    "独自スキームの redirect_uri を禁じる要求は、取得した要求に無い。クライアントの種別 (ウェブとネイティブ) が未実装のため、saniwa は今のところ独自スキームを例外なく許さない。",
  relates: [rfcRedirectTls],
});

export const sameBrowser = defineDecision({
  id: "saniwa/request/same-browser",
  title: "開始元のブラウザだけが操作できる",
  reason:
    "操作をリクエストを開始したブラウザに限る規定は、確認した節に見当たらない。別のブラウザの操作でリクエストが進まないよう、saniwa が決めた。",
});

export const createAuthenticates = defineDecision({
  id: "saniwa/prompt-create/registration-authenticates",
  title: "登録は認証を兼ねる",
  reason:
    "create は登録したアカウントでログインした状態にする。登録は認証を兼ねるが、同意は別に必要とする。prompt=create の仕様に登録後のログイン状態と同意の扱いの規定が見当たらないため、saniwa が決めた。",
  relates: [registrationCreate],
});

export const noDuplicateAccount = defineDecision({
  id: "saniwa/prompt-create/no-duplicate-account",
  title: "登録済みのアカウントを再登録しない",
  reason: "登録済みのアカウントの再登録を扱う規定は、確認した節に見当たらないため、saniwa は拒否すると決めた。",
  relates: [registrationCreate],
});

export const selectRequired = defineDecision({
  id: "saniwa/account-selection/required-when-ambiguous",
  title: "対象が決まらないとき選択を必須とする",
  reason:
    "ログイン済みが複数あり対象が決まらないとき、prompt が無くても選択を必須とする。prompt が無いときの扱いは確認した節に見当たらないため、saniwa が決めた。",
  relates: [corePromptDisplaySelectAccount],
});

export const consentRequiredDecision = defineDecision({
  id: "saniwa/consent/required-without-record",
  title: "同意が無ければ同意を必須とする",
  reason:
    "同意が無ければ prompt が無くても同意を必須とする。prompt が無いときの同意の扱いは確認した節に見当たらないため、saniwa が決めた。",
  relates: [corePromptDisplayConsent],
});

export const maxAgeReauth = defineDecision({
  id: "saniwa/max-age/reauth-within-request",
  title: "リクエスト内の再認証で max_age を満たしたとみなす",
  reason:
    "そのリクエスト内で対象アカウントのログインが完了していれば、max_age を満たしたとみなす。確認した節 (Core 3.1.2.1) に、操作の途中で経過した時間の扱いの規定が見当たらなかったため、saniwa が決めた。",
  relates: [coreMaxAge],
});

export const logoutMidway = defineDecision({
  id: "saniwa/request/logout-midway",
  title: "途中のログアウトでは発行しない",
  reason: "操作の途中でログアウトされたら発行せず、再認証が必要な状態に戻る。途中のログアウトの扱いは確認した節に見当たらないため、saniwa が決めた。",
});

export const knownAccountOnly = defineDecision({
  id: "saniwa/login/known-account-only",
  title: "登録済みのアカウントだけがログインできる",
  reason: "未登録のアカウントのログインを扱う規定は、確認した節に見当たらないため、saniwa は拒否すると決めた。",
});

export const selectedAccountOnly = defineDecision({
  id: "saniwa/login/selected-account-only",
  title: "選択済みのアカウントだけが認証できる",
  reason: "選択済みのアカウント以外の認証を扱う規定は、確認した節に見当たらないため、saniwa は拒否すると決めた。",
});

export const codeLifetimeDecision = defineDecision({
  id: "saniwa/code/lifetime",
  title: "認可コードの有効期間を2秒とする",
  reason:
    "認可コードの有効期間を定める要求は、取得した要求のデータに含まれない。モデル検査の論理時刻で期限切れに到達できるよう、2秒 (論理時刻の2目盛り) と決めた。",
});

export const fixedRedirectUris = defineDecision({
  id: "saniwa/registration/fixed-redirect-uris",
  title: "登録済みの redirect_uri を検査用の固定値とする",
  reason:
    "クライアント c1 には https://client.example/callback を、c2 にはその末尾にスラッシュを足した値を登録する。末尾のスラッシュだけが違う値を、完全一致の検査が区別できるようにするため、saniwa が決めた。",
});

export const initialRequestState = defineDecision({
  id: "saniwa/request/initial-state",
  title: "リクエストの開始時は操作も選択も無い状態とする",
  reason: "リクエストの開始時は、選択済みのアカウントも完了した操作も認証の記録も無い状態とする。開始時の状態を定める要求は取得したデータに無いため、saniwa が決めた。",
});

export const durationRange = defineDecision({
  id: "saniwa/duration/range",
  title: "期間の範囲を0秒から86400秒とする",
  reason: "max_age と有効期間の範囲を定める要求は取得したデータに無い。モデルでは期間を有限の秒数にするため、0秒以上86400秒以下 (1日) と決めた。",
});

export const promptBounds = defineDecision({
  id: "saniwa/prompt/length-bound",
  title: "prompt の文字列の長さに上限を置く",
  reason: "prompt の文字列の長さの上限を定める要求は取得したデータに無い。検査する入力の大きさを抑えるため、全体を64文字、1つの値を16文字までと決めた。",
});

export const promptRepresentatives = defineDecision({
  id: "saniwa/model/prompt-representatives",
  title: "prompt の文字列を代表値で検査する",
  reason: "Quint は文字列の分解を直接表せないため、検査には代表値の入力と結果の対応表を使う。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。",
});

export const logicalTime = defineDecision({
  id: "saniwa/model/logical-time",
  title: "期間を論理時刻の目盛りとして扱う",
  reason: "Quint では期間を整数として扱う。秒の単位の換算と値の範囲は検査しない。",
});

export const decisions = [
  operationOrder,
  noCustomScheme,
  sameBrowser,
  createAuthenticates,
  noDuplicateAccount,
  selectRequired,
  consentRequiredDecision,
  maxAgeReauth,
  logoutMidway,
  knownAccountOnly,
  selectedAccountOnly,
  codeLifetimeDecision,
  fixedRedirectUris,
  initialRequestState,
  durationRange,
  promptBounds,
  promptRepresentatives,
  logicalTime,
] as const;
