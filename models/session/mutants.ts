import { assign, stateVar } from "../../src/dsl/core.ts";
import type { Expr } from "../../src/ir/ir.ts";
import { rewriteExpr } from "../../src/ir/transform.ts";
import { constantFalse, constantTrue, replaceCalls, rewriteFnBody, rewriteMatchArm } from "../../src/mutate/mutate.ts";
import type { Mutation } from "../../src/mutate/mutate.ts";
import { revokeTokensOf } from "./rules.ts";
import { CodeId, CodeState, TokenId } from "./types.ts";
import { codes, tokens } from "./world.ts";

const codeIdRef = stateVar("codeId", CodeId);
const tokenIdRef = stateVar("tokenId", TokenId);

const first = (args: readonly Expr[]): Expr => args[0] ?? constantFalse;

const stub = (name: string, target: string, summary: string, fn: string, replacement: (args: readonly Expr[]) => Expr): Mutation => ({
  name,
  target,
  summary,
  apply: (m) => replaceCalls(m, fn, replacement),
});

const dropPartComparison = (name: string, part: string, summary: string, target: string): Mutation => ({
  name,
  target,
  summary,
  apply: (m) =>
    rewriteFnBody(m, "uriPartsEqualExceptPort", (e) =>
      e.kind === "binary" && e.op === "eq" && e.left.kind === "field" && e.left.name === part ? constantTrue : e),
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
  {
    name: "webPortException",
    target: "portVariesOnlyForNativeLoopback",
    summary:
      "ポート番号だけを無視する例外を、ネイティブクライアントに限らず web のクライアントにも適用する。登録時の規則を通らない登録として、web のクライアントに http のループバックの redirect_uri が登録されている",
    apply: (m) => {
      const excepted = rewriteFnBody(m, "redirectUriMatches", (e) =>
        e.kind === "binary" && e.op === "eq" && e.right.kind === "enumLit" && e.right.member === "Native" ? constantTrue : e);
      return {
        ...excepted,
        consts: excepted.consts.map((c) =>
          c.name === "registeredClients"
            ? {
                ...c,
                value: rewriteExpr(c.value, (e) =>
                  e.kind === "setLit" && e.items.length === 1 && e.items.every((i) => i.kind === "strLit" && i.value === "https://127.0.0.1:8443/callback")
                    ? { ...e, items: [...e.items, ...e.items.flatMap((i): Expr[] => (i.kind === "strLit" ? [{ ...i, value: "http://127.0.0.1:8080/callback" }] : []))] }
                    : e),
              }
            : c),
      };
    },
  },
  {
    name: "loopbackAnyScheme",
    target: "portVariesOnlyForNativeLoopback",
    summary: "ポート番号だけを無視する例外を、http に限らず、スキームに関係なくホストがループバックの URI に適用する",
    apply: (m) =>
      rewriteFnBody(m, "isHttpLoopbackUri", (e) =>
        e.kind === "binary" && e.op === "eq" && e.left.kind === "field" && e.left.name === "scheme" ? constantTrue : e),
  },
  dropPartComparison("ignoreHostDifference", "host", "ポート以外の照合で、ホストの違いを無視する", "redirectUriAllowed"),
  dropPartComparison("ignorePathDifference", "path", "ポート以外の照合で、パスの違いを無視する", "redirectUriAllowed"),
  {
    name: "exchangePortDifference",
    target: "exchangeBound",
    summary: "コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す",
    apply: (m) => {
      const callee = m.fns.find((f) => f.name === "redirectUriEqualExceptPort")?.name;
      return callee === undefined
        ? m
        : rewriteFnBody(m, "redirectMatches", (e) => (e.kind === "call" && e.fn === "uriExactMatch" ? { ...e, fn: callee } : e));
    },
  },
  {
    name: "registerWebHttp",
    target: "webSecureScheme",
    summary: "登録時の規則を通らない登録として、web のクライアントに http の redirect_uri が登録されている",
    apply: (m) => ({
      ...m,
      consts: m.consts.map((c) =>
        c.name === "registeredClients"
          ? {
              ...c,
              value: rewriteExpr(c.value, (e) =>
                e.kind === "setLit" && e.items.some((i) => i.kind === "strLit" && i.value === "https://client.example/callback")
                  ? { ...e, items: [...e.items, ...e.items.flatMap((i): Expr[] => (i.kind === "strLit" ? [{ ...i, value: "http://client.example/callback" }] : []))] }
                  : e),
            }
          : c),
    }),
  },
  stub("ignoreAuthMethodMatch", "confidentialAuthenticated", "提示した認証方法が登録と異なっていても、照合に成功すれば認証済みとする", "presentedMatches", () => constantTrue),
  {
    name: "acceptConfidentialUnauthenticated",
    target: "confidentialAuthenticated",
    summary: "機密クライアントが認証情報を提示しなくても、client_id の提示だけで識別して通す",
    apply: (m) =>
      rewriteFnBody(m, "authenticateClient", (e) =>
        e.kind === "binary" && e.op === "eq" && e.right.kind === "enumLit" && e.right.type === "ClientType" && e.right.member === "Public"
          ? constantTrue
          : e),
  },
  {
    name: "failureConsumesCode",
    target: "authFailureKeepsState",
    summary: "クライアント認証の失敗でも、コードを使用済みにする",
    apply: (m) =>
      rewriteMatchArm(m, "exchangeAction", "authenticateClient", "Err", (steps) => [
        ...steps,
        assign(codes, codes.put(codeIdRef, codes.at(codeIdRef).with({ state: CodeState.of("Used", tokenIdRef) }))),
      ]),
  },
  {
    name: "failureRevokesTokens",
    target: "authFailureKeepsState",
    summary: "クライアント認証の失敗でも、コードから発行したトークンを失効させる",
    apply: (m) =>
      rewriteMatchArm(m, "exchangeAction", "authenticateClient", "Err", (steps) => [
        ...steps,
        assign(tokens, revokeTokensOf.call(tokens, codeIdRef)),
      ]),
  },
  {
    name: "allowPublicWithoutPkce",
    target: "publicClientPkceVerified",
    summary: "公開クライアントのリクエストに、PKCE を必須としない",
    apply: (m) =>
      rewriteFnBody(m, "pkceRequiredFor", (e) =>
        e.kind === "if" && e.whenTrue.kind === "bool" && e.whenTrue.value ? { ...e, whenTrue: constantFalse } : e),
  },
  {
    name: "ignoreConfidentialPkcePolicy",
    target: "pkceRequiredEnforced",
    summary: "機密クライアントに PKCE を必須とする方針が真でも、PKCE を必須としない",
    apply: (m) =>
      rewriteFnBody(m, "pkceRequiredFor", (e) =>
        e.kind === "constraint" && e.constraint.id === "session/pkce/confidential-policy" ? { ...e, body: constantFalse } : e),
  },
  stub("skipDowngradeCheck", "pkceDowngradeRejected", "code_challenge を持たないコードの交換に code_verifier が含まれていても拒否しない", "noDowngrade", () => constantTrue),
  {
    name: "acceptPlainMethod",
    target: "pkceMethodS256Only",
    summary: "code_challenge_method が S256 以外でも、code_challenge を受け付ける",
    apply: (m) =>
      rewriteFnBody(m, "validatePkce", (e) =>
        e.kind === "binary" && e.op === "eq" && e.right.kind === "strLit" && e.right.value === "S256" ? constantTrue : e),
  },
];
