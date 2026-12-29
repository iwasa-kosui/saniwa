import { defineDecision } from "../../src/dsl/core.ts";
import {
  coreHint,
  coreMaxAge,
  corePromptConsentCannot,
  corePromptDisplayConsent,
  corePromptDisplaySelectAccount,
  corePromptLoginCannot,
  corePromptSelectAccountCannot,
  corePromptUnknownValue,
  registrationCreate,
  rfcAccessDenied,
  rfcCodeExpire,
  rfcCodeLifetime,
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
    "規格は、認可コードを短時間で失効させること (RFC 6749 4.1.2) と、最長10分を推奨することだけを定め、具体的な値は定めない。モデル検査の論理時刻で期限切れに到達できるよう、10分以下の値として2秒 (論理時刻の2目盛り) と決めた。",
  relates: [rfcCodeExpire, rfcCodeLifetime],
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

export const cancelAccessDenied = defineDecision({
  id: "saniwa/cancel/access-denied",
  title: "利用者が取り消したら access_denied を返す",
  reason:
    "再認証、同意、選択を得られないときに返すエラーとして、Core 3.1.2.1 は login_required、consent_required、account_selection_required を typically と例示するだけで、特定のコードを義務づけない。利用者が操作を取り消したときは、RFC 6749 4.1.2.1 が資源所有者が要求を拒否したときのコードと定める access_denied を返すと、saniwa が決めた。",
  relates: [corePromptLoginCannot, corePromptConsentCannot, corePromptSelectAccountCannot, rfcAccessDenied],
});

export const rejectUnknownPrompt = defineDecision({
  id: "saniwa/prompt/reject-unknown-value",
  title: "理解できない prompt の値はエラーにする",
  reason:
    "Core 3.1.2.1 は、理解できない prompt の値に対して、エラーを返すか無視するかを MAY で選ばせている。無視すると、利用者が求めた画面の動作が黙って落ちるため、saniwa はエラー (invalid_request) を返すと決めた。",
  relates: [corePromptUnknownValue],
});

export const pendingOnly = defineDecision({
  id: "saniwa/request/pending-only",
  title: "操作の受け付け、取り消し、発行の完了は、操作待ちのリクエストだけに許す",
  reason:
    "発行済みか失敗のリクエストを、操作、取り消し、発行の完了で進める規定は、確認した節に見当たらない。saniwa は、操作待ちのリクエストだけを進めると決めた。",
});

export const grantWhenReady = defineDecision({
  id: "saniwa/authorize/grant-when-ready",
  title: "必要な操作が残っていなければコードを発行する",
  reason:
    "必要な操作が残っていなければコードを発行し、操作が残っていれば発行しない。ログアウトや認証の期限切れで操作が必要になったときに、発行せず操作待ちに戻す扱いも含む。この条件を定める規定は、確認した節に見当たらないため、saniwa が決めた。",
});

export const authorizationOutcome = defineDecision({
  id: "saniwa/request/authorization-outcome",
  title: "認可の結果をリクエストの状態に対応づける",
  reason:
    "認可の結果のうち、操作待ちは操作待ちの状態に、発行はコードの発行済みの状態に、拒否は失敗の状態に対応づける。結果と状態の対応を定める規定は、確認した節に見当たらないため、saniwa が決めた。",
});

export const candidatePriority = defineDecision({
  id: "saniwa/target/candidate-priority",
  title: "対象アカウントの候補を、選択済み、id_token_hint、ログイン済みの順に決める",
  reason:
    "対象アカウントの候補は、選択済みのアカウントがあればそれだけ、無ければ id_token_hint のアカウント、それも無ければログイン済みのアカウントとする。候補の優先順位を定める規定は、確認した節に見当たらないため、saniwa が決めた。",
  relates: [coreHint, corePromptDisplaySelectAccount],
});

export const absentParameter = defineDecision({
  id: "saniwa/parameter/absent-not-applied",
  title: "省略できるパラメーターが無いときは、それに基づく規則を適用しない",
  reason:
    "max_age や id_token_hint など省略できるパラメーターが無いときは、そのパラメーターに基づく規則を適用しない。規格は、パラメーターが指定された場合の挙動だけを定めているため。",
  relates: [coreMaxAge, coreHint],
});

export const undeterminedTarget = defineDecision({
  id: "saniwa/target/undetermined-needs-login",
  title: "対象アカウントが決まらないときは、認証と同意が必要な状態として扱う",
  reason:
    "対象アカウントが決まっていないときは、認証も同意も必要な状態として扱い、次に必要な操作は認証とする。対象が決まらない状態の扱いは、確認した節に見当たらないため、saniwa が決めた。",
});

export const loginSelectsAccount = defineDecision({
  id: "saniwa/login/selects-account",
  title: "選択済みのアカウントが無いままログインしたら、選択も済んだものとする",
  reason:
    "選択済みのアカウントが無いままログインしたときは、ログインしたアカウントを選択済みとして扱い、選択の操作も済んだことにする。ログインと選択の関係を定める規定は、確認した節に見当たらないため、saniwa が決めた。",
  relates: [corePromptDisplaySelectAccount],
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
  cancelAccessDenied,
  rejectUnknownPrompt,
  pendingOnly,
  grantWhenReady,
  authorizationOutcome,
  candidatePriority,
  absentParameter,
  undeterminedTarget,
  loginSelectsAccount,
] as const;
