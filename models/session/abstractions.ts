import {
  abstractFn1,
  abstractInteger,
  abstractRepresentatives,
  byDecision,
  err,
  ifElse,
  ok,
  partial,
  setLit,
  setOf,
} from "../../src/dsl/core.ts";
import { logicalTime, promptRepresentatives } from "./decisions.ts";
import { pkceS256, pkceVerifierFormat, rfc9700RedirectExact } from "./requirements.ts";
import { parsePrompt, s256Challenge } from "./rules.ts";
import { CodeChallenge, CodeVerifier, Duration, Prompt, PromptError, PromptParam, RedirectUri } from "./types.ts";

export const verifierRepresentatives = [
  ["verifier_rfc", "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"],
  ["verifier_a", "A".repeat(43)],
  ["verifier_b", "B-._~".repeat(9)],
] as const;

export const redirectRepresentatives = [
  ["uri_callback", "https://client.example/callback"],
  ["uri_callback_slash", "https://client.example/callback/"],
  ["uri_attacker", "https://attacker.example/callback"],
] as const;

export const challengeRepresentatives = [
  ["challenge_rfc", "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"],
  ["challenge_a", "DwBzhbb51LfusnSGBa_hqYSgo7-j8BTQnip4TOnlzRo"],
  ["challenge_b", "pOoFNs4Qje-pc0nZvxglrdYdw9CD46n7taP4WyEKbDU"],
] as const;

export const promptTable = [
  ["prompt_empty", "", []],
  ["prompt_none", "none", ["None"]],
  ["prompt_login", "login", ["Login"]],
  ["prompt_consent", "consent", ["Consent"]],
  ["prompt_select_account", "select_account", ["SelectAccount"]],
  ["prompt_create", "create", ["Create"]],
  ["prompt_none_login", "none login", ["None", "Login"]],
  ["prompt_create_login", "create login", ["Create", "Login"]],
  ["prompt_login_consent", "login consent", ["Login", "Consent"]],
  ["prompt_select_account_login", "select_account login", ["SelectAccount", "Login"]],
  ["prompt_select_account_login_consent", "select_account login consent", ["SelectAccount", "Login", "Consent"]],
  ["prompt_unknown", "bogus", undefined],
  ["prompt_double_space", "login  consent", undefined],
  ["prompt_upper", "LOGIN", undefined],
] as const;

export const typeAbstractions = [
  abstractRepresentatives(
    RedirectUri,
    redirectRepresentatives.map(([label, value]) => [label, value] as const),
    ["URI の正規化 (大文字小文字、パーセントエンコード、既定ポート) を伴う比較は検査していない。完全一致だけを扱う。"],
    {
      id: "session/model/redirect-uri-representatives",
      title: "redirect_uri を3つの代表値で検査する",
      basis: [partial(rfc9700RedirectExact, "完全一致の判定を、3つの代表値の同一性と相違で確認する。")],
    },
  ),
  abstractRepresentatives(
    CodeVerifier,
    verifierRepresentatives,
    ["code_verifier の形式の検査 (長さ 43 から 128、文字集合) は境界での検証として扱い、モデル検査では確認していない。"],
    {
      id: "session/model/code-verifier-representatives",
      title: "code_verifier を代表値で検査する",
      basis: [partial(pkceVerifierFormat, "形式の検査は境界での検証として扱い、検査には代表値だけを使う。")],
    },
  ),
  abstractRepresentatives(
    CodeChallenge,
    challengeRepresentatives,
    ["code_challenge の形式の検査は、モデル検査では確認していない。"],
    {
      id: "session/model/code-challenge-representatives",
      title: "code_challenge を代表値で検査する",
      basis: [partial(pkceS256, "計算結果の形式の検査は境界での検証として扱い、検査には代表値だけを使う。")],
    },
  ),
  abstractRepresentatives(
    PromptParam,
    promptTable.map(([label, value]) => [label, value] as const),
    ["prompt の文字列は、代表値以外の文字列と長さの上限をモデル検査では確認していない。"],
    {
      id: "session/model/prompt-param-representatives",
      title: "prompt の文字列を代表値で検査する",
      basis: [byDecision(promptRepresentatives)],
    },
  ),
  abstractInteger(Duration, ["期間の単位の換算と上限 (86400 秒) の検査は範囲外。モデルでは秒を論理時刻の目盛りとして扱う。"], {
    id: "session/model/duration-integer",
    title: "期間を整数の論理時刻で扱う",
    basis: [byDecision(logicalTime)],
  }),
];

export const fnAbstractions = [
  abstractFn1(
    s256Challenge,
    [
      "SHA-256 と base64url の計算の正しさは確認していない。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。",
      "代表値以外の code_verifier は存在しないものとして扱う。",
    ],
    {
      id: "session/model/s256-table",
      title: "S256 の計算を代表値の対応表に置き換える",
      basis: [partial(pkceS256, "SHA-256 と base64url の計算を、代表値の対応表に置き換える。")],
    },
    (verifier) =>
      ifElse(
        verifier.eq(CodeVerifier.lit(verifierRepresentatives[0][1])),
        CodeChallenge.lit(challengeRepresentatives[0][1]),
        ifElse(
          verifier.eq(CodeVerifier.lit(verifierRepresentatives[1][1])),
          CodeChallenge.lit(challengeRepresentatives[1][1]),
          CodeChallenge.lit(challengeRepresentatives[2][1]),
        ),
      ),
  ),
  abstractFn1(
    parsePrompt,
    [
      "空白区切りの分解の一般的な振る舞い (任意の長さと並び) は確認していない。代表値の入力だけを確認する。",
      "代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。",
    ],
    {
      id: "session/model/prompt-parse-table",
      title: "prompt の分解を代表値の対応表に置き換える",
      basis: [byDecision(promptRepresentatives)],
    },
    (raw) =>
      promptTable.reduceRight(
        (rest, [, value, members]) =>
          ifElse(
            raw.eq(PromptParam.lit(value)),
            members === undefined
              ? err(setOf(Prompt), PromptError.of("UnknownValue"))
              : ok(setLit(Prompt, ...members.map((m) => Prompt.of(m))), PromptError),
            rest,
          ),
        err(setOf(Prompt), PromptError.of("UnknownValue")),
      ),
  ),
];
