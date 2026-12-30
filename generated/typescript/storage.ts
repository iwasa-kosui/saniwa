// session: DSL から生成した、状態を要素ごとに保存するための定義。手で編集しない。DSL を変更し、pnpm gen で再生成する。
import * as e from "./entries.ts";
import * as s from "./session.ts";
import { emptyState } from "./standard.ts";
import type { Store } from "./standard.ts";

const accountIdCodec = e.scalar<s.AccountId>(s.AccountId);

const browserIdCodec = e.scalar<s.BrowserId>(s.BrowserId);

const clientIdCodec = e.scalar<s.ClientId>(s.ClientId);

const scopeTokenCodec = e.scalar<s.ScopeToken>(s.ScopeToken);

const consentCodec = e.record<s.Consent>(s.Consent, {
  account: accountIdCodec,
  client: clientIdCodec,
  scope: scopeTokenCodec,
});

const requestIdCodec = e.scalar<s.RequestId>(s.RequestId);

const redirectUriCodec = e.scalar<s.RedirectUri>(s.RedirectUri);

const promptCodec = e.oneOf<s.Prompt>(s.Prompt);

const durationCodec = e.scalar<s.Duration>(s.Duration);

const codeChallengeCodec = e.scalar<s.CodeChallenge>(s.CodeChallenge);

const nonceCodec = e.scalar<s.Nonce>(s.Nonce);

const clientStateCodec = e.scalar<s.ClientState>(s.ClientState);

const operationCodec = e.oneOf<s.Operation>(s.Operation);

const authenticationCodec = e.record<s.Authentication>(s.Authentication, {
  account: accountIdCodec,
  at: e.int,
});

const pendingStateCodec = e.record<s.PendingState>(s.PendingState, {
  selected: e.option(accountIdCodec),
  done: e.set(operationCodec),
  authenticated: e.option(authenticationCodec),
});

const codeIdCodec = e.scalar<s.CodeId>(s.CodeId);

const redirectErrorCodec = e.oneOf<s.RedirectError>(s.RedirectError);

const noRedirectReasonCodec = e.oneOf<s.NoRedirectReason>(s.NoRedirectReason);

const failureCodec = e.sum<s.Failure>({
  Redirected: redirectErrorCodec,
  NotRedirected: noRedirectReasonCodec,
});

const requestStateCodec = e.sum<s.RequestState>({
  Pending: pendingStateCodec,
  Issued: codeIdCodec,
  Failed: failureCodec,
});

const authRequestCodec = e.record<s.AuthRequest>(s.AuthRequest, {
  browser: browserIdCodec,
  client: clientIdCodec,
  redirectUri: redirectUriCodec,
  scopes: e.set(scopeTokenCodec),
  prompts: e.set(promptCodec),
  maxAge: e.option(durationCodec),
  idTokenHint: e.option(accountIdCodec),
  codeChallenge: e.option(codeChallengeCodec),
  nonce: e.option(nonceCodec),
  clientState: e.option(clientStateCodec),
  state: requestStateCodec,
});

const tokenIdCodec = e.scalar<s.TokenId>(s.TokenId);

const codeStateCodec = e.sum<s.CodeState>({
  Issued: undefined,
  Used: tokenIdCodec,
});

const codeCodec = e.record<s.Code>(s.Code, {
  account: accountIdCodec,
  client: clientIdCodec,
  redirectUri: redirectUriCodec,
  codeChallenge: e.option(codeChallengeCodec),
  nonce: e.option(nonceCodec),
  scopes: e.set(scopeTokenCodec),
  authTime: e.int,
  expiresAt: e.int,
  state: codeStateCodec,
});

const serverUriCodec = e.scalar<s.ServerUri>(s.ServerUri);

const idTokenClaimsCodec = e.record<s.IdTokenClaims>(s.IdTokenClaims, {
  issuer: serverUriCodec,
  subject: accountIdCodec,
  audience: clientIdCodec,
  expiresAt: e.int,
  issuedAt: e.int,
  authTime: e.int,
  nonce: e.option(nonceCodec),
});

const tokenStateCodec = e.sum<s.TokenState>({
  Active: undefined,
  Revoked: undefined,
});

const tokenCodec = e.record<s.Token>(s.Token, {
  code: codeIdCodec,
  account: accountIdCodec,
  client: clientIdCodec,
  scopes: e.set(scopeTokenCodec),
  expiresAt: e.int,
  idToken: idTokenClaimsCodec,
  state: tokenStateCodec,
});

/** 状態変数ごとの表。集合は要素をキーとし、Map はキーごとに値を持つ */
export const tables = {
  accounts: { kind: "set", item: accountIdCodec },
  sessions: { kind: "map", key: browserIdCodec, value: e.map(accountIdCodec, e.int) },
  consents: { kind: "set", item: consentCodec },
  requests: { kind: "map", key: requestIdCodec, value: authRequestCodec },
  codes: { kind: "map", key: codeIdCodec, value: codeCodec },
  tokens: { kind: "map", key: tokenIdCodec, value: tokenCodec },
} as const satisfies Readonly<Record<string, e.Table>>;

/** 必要な要素だけを読み、変わった要素だけを書く保存先 */
export const entryStore = (db: e.EntryDb, given: Pick<s.SessionState, "settings">): Store =>
  e.entryStore<s.SessionState>(tables, db, (collections) =>
    s.SessionState.of({ ...emptyState(given), ...(collections as Pick<s.SessionState, "accounts" | "sessions" | "consents" | "requests" | "codes" | "tokens">) }));

/** 運用者が用意する値 (利用者のアカウントなど) を加える。既にある要素は書き換える */
export const seed = (store: Store, change: (state: s.SessionState) => s.SessionState): Promise<void> =>
  store.update((state) => ({ next: change(state), value: undefined }));
