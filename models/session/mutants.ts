import type { Expr } from "../../src/ir/ir.ts";
import { constantFalse, constantTrue, replaceCalls, rewriteFnBody } from "../../src/mutate/mutate.ts";
import type { Mutation } from "../../src/mutate/mutate.ts";

const first = (args: readonly Expr[]): Expr => args[0] ?? constantFalse;

const stub = (name: string, target: string, summary: string, fn: string, replacement: (args: readonly Expr[]) => Expr): Mutation => ({
  name,
  target,
  summary,
  apply: (m) => replaceCalls(m, fn, replacement),
});

export const mutants: readonly Mutation[] = [
  stub("skipConsentCheck", "consentRequired", "既存の同意が無くても同意を求めない", "consentMissing", () => constantFalse),
  stub("skipLoginPrompt", "loginPromptHonored", "prompt=login でもリクエスト内の認証を求めない", "promptedLogin", () => constantFalse),
  {
    name: "skipSelectPrompt",
    target: "selectPromptHonored",
    summary: "prompt=select_account でも選択を求めない。候補が複数のときだけ選択を求める",
    apply: (m) => {
      const callee = m.fns.find((f) => f.name === "needsSelect")?.name;
      return callee === undefined
        ? m
        : replaceCalls(m, "needsSelect", (args) => ({
            kind: "call",
            fn: callee,
            args: [{ kind: "exclude", left: args[0] ?? constantFalse, right: args[0] ?? constantFalse }, ...args.slice(1)],
          }));
    },
  },
  stub("skipConsentPrompt", "consentPromptHonored", "prompt=consent でもリクエスト内の同意を求めない", "consentPrompted", () => constantFalse),
  stub("skipCreate", "createPromptHonored", "prompt=create でも登録を求めない", "needsCreate", () => constantFalse),
  {
    name: "pendingForNone",
    target: "nonePendingNever",
    summary: "prompt=none でも操作が必要なら操作待ちにする",
    apply: (m) =>
      rewriteFnBody(m, "authorize", (e) =>
        e.kind === "contains" && e.item.kind === "enumLit" && e.item.member === "None" ? constantFalse : e),
  },
  stub("skipMaxAge", "maxAgeHonored", "max_age の超過を判定しない", "authStale", () => constantFalse),
  stub("ignoreHint", "hintHonored", "id_token_hint と異なるアカウントを拒否しない", "hintMismatch", () => constantFalse),
  stub("ignoreLogout", "sessionAtIssuance", "対象アカウントがログインしていなくても発行する", "sessionMissing", () => constantFalse),
  stub("acceptForeignBrowser", "foreignBrowserDenied", "開始元と異なるブラウザの操作も受け付ける", "originMatches", () => constantTrue),
  stub("allowCodeReuse", "singleExchange", "使用済みコードの再提示を拒否しない", "replayDetected", () => constantFalse),
  stub("keepTokensOnReplay", "replayRevokesTokens", "再提示でもトークンを失効させない", "revokeTokensOf", first),
  stub("ignoreClientBinding", "exchangeBound", "交換の client_id の一致を照合しない", "clientMatches", () => constantTrue),
  stub("ignoreRedirectBinding", "exchangeBound", "交換の redirect_uri の一致を照合しない", "redirectMatches", () => constantTrue),
  stub("ignoreVerifier", "exchangeBound", "交換の code_verifier を照合しない", "verifierMatches", () => constantTrue),
  stub("ignoreExpiry", "exchangeBound", "コードの有効期限を照合しない", "notExpired", () => constantTrue),
  stub("maxAgeZeroIgnored", "maxAgeZeroAuthenticated", "max_age=0 を prompt=login と同じ扱いにしない", "effectivePrompts", first),
  stub("acceptConflict", "conflictRejected", "none や create と他の値の併用を拒否しない", "hasPromptConflict", () => constantFalse),
  stub("looseRedirectMatch", "invalidDestinationNotRedirected", "redirect_uri が登録値と異なっていても受理する", "uriExactMatch", () => constantTrue),
];
