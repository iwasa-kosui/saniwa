import { evaluateFn, key, referenceExterns } from "../../src/eval/eval.ts";
import type { Value } from "../../src/eval/eval.ts";
import { digestOf } from "../../generated/typescript/std.ts";
import type { Module } from "../../src/ir/ir.ts";
import type { Case } from "./wire.ts";

export type ScenarioStep = Case & { readonly label: string; readonly expected: string };

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const none = tag("None");
const some = (v: Value): Value => tag("Some", v);
const field = (v: Value | undefined, name: string): Value => {
  const found = typeof v === "object" && "kind" in v && v.kind === "record" ? v.fields[name] : undefined;
  if (found === undefined) throw new Error(`フィールド ${name} がありません`);
  return found;
};
const entry = (v: Value, wanted: Value): Value => {
  const found = typeof v === "object" && "kind" in v && v.kind === "map" ? v.entries.find(([k]) => key(k) === key(wanted))?.[1] : undefined;
  if (found === undefined) throw new Error(`キー ${key(wanted)} がありません`);
  return found;
};

const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"; // RFC 7636 Appendix B
const uri = "https://client.example/callback";

// 未ログインのブラウザが、ログインと同意を経てコードを受け取り、交換し、同じコードを再び提示する。
// 各手順は、直前の手順が返した状態から始まる
export const scenarioOf = (m: Module): readonly ScenarioStep[] => {
  const steps: ScenarioStep[] = [];
  let state: Value = record({
    accounts: { kind: "set", items: ["a1"] },
    sessions: { kind: "map", entries: [["b1", { kind: "map", entries: [] }]] },
    consents: { kind: "set", items: [] },
    requests: { kind: "map", entries: [] },
    codes: { kind: "map", entries: [] },
    tokens: { kind: "map", entries: [] },
    clock: 0,
    settings: record({ pkce: tag("AllClients") }),
  });
  const step = (label: string, fn: string, params: Readonly<Record<string, Value>>, expected: string): void => {
    const args = [state, record(params)];
    steps.push({ label, fn, args, expected });
    const r = evaluateFn(m, referenceExterns, fn, args);
    if (!r.ok) throw new Error(`${label}: ${r.error.message}`);
    const v = r.value;
    if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant" || v.payload === undefined) return;
    if (v.tag === "Applied") state = typeof v.payload === "object" && "kind" in v.payload && v.payload.kind === "record" ? (v.payload.fields["state"] ?? v.payload) : v.payload;
    if (v.tag === "AppliedWithError") state = field(v.payload, "state");
  };
  const authorizationCode = "code-1".padEnd(43, "x");
  const requestSecret = "request-1".padEnd(43, "x");
  const own = some(digestOf(requestSecret));
  const other = some(digestOf("request-2".padEnd(43, "x")));
  const browserSecret = "browser-1".padEnd(43, "x");
  const renewed = digestOf(browserSecret);
  const start = { browser: "b1", requestCookies: { kind: "map", entries: [] } as const, client: "c1", uri, raw: "", maxAge: none, hint: none, nonce: some("n-0S6_WzA2Mj"), clientState: tag("None"), challengeMethod: "S256", responseType: "code", scope: "openid", requestObject: tag("Absent"), malformed: false, document: none, authorizationCode, requestSecret };
  const exchange = { codeId: digestOf(authorizationCode), client: "c1", credentials: tag("BasicCredentials", "secret-of-client-1-abcdefghijklmnopqrstuvwx"), uri, verifier: some(verifier), accessToken: "token-1".padEnd(43, "x") };

  step("認可リクエストを始める", "startRequestAction", { ...start, rid: "r1", challenge: some(challenge) }, "Applied");
  step("同じリクエストの識別子は使えない", "startRequestAction", { ...start, rid: "r1", challenge: some(challenge) }, "NotApplicable");
  const login = { rid: "r1", actor: "b1", presented: own, account: "a1", browserSecret };
  step("リクエストの Cookie が無いブラウザはログインできない", "loginAction", { ...login, actor: "b2", presented: none }, "Refused");
  step("別のリクエストの Cookie ではログインできない", "loginAction", { ...login, presented: other }, "Refused");
  step("移し先が今の Cookie の値と同じログインは適用しない", "loginAction", { ...login, actor: renewed }, "NotApplicable");
  step("ログインする", "loginAction", login, "Applied");
  step("同じ Cookie の値で呼び直したログインは適用しない", "loginAction", login, "NotApplicable");
  steps.push({
    label: "表示したアカウントと異なる対象の同意は受け付けない",
    fn: "giveConsent",
    args: [
      entry(field(state, "requests"), "r1"), own, "a2",
      record({ accounts: field(state, "accounts"), session: entry(field(state, "sessions"), renewed), consents: field(state, "consents") }),
      field(state, "clock"),
    ],
    expected: "Err",
  });
  step("同意する", "consentAction", { rid: "r1", actor: renewed, presented: own, account: "a1" }, "Applied");
  step("別のリクエストの Cookie ではコードの発行を完了できない", "completeAction", { rid: "r1", actor: renewed, presented: other, authorizationCode }, "Refused");
  step("コードを発行する", "completeAction", { rid: "r1", actor: renewed, presented: own, authorizationCode }, "Applied");
  step("誤った秘密では交換できない", "exchangeAction", { ...exchange, credentials: tag("BasicCredentials", "w".repeat(43)) }, "Refused");
  step("code_verifier が無ければ交換できない", "exchangeAction", { ...exchange, verifier: none }, "Refused");
  step("コードを交換する", "exchangeAction", exchange, "Applied");
  step("コードを再び提示する", "exchangeAction", { ...exchange, accessToken: "token-2".padEnd(43, "x") }, "AppliedWithError");
  step("prompt=select_account の認可リクエストを始める", "startRequestAction", { ...start, rid: "r4", browser: renewed, raw: "select_account", challenge: some(challenge) }, "Applied");
  step("ログイン済みのアカウントを選択する", "selectAccountAction", { rid: "r4", actor: renewed, presented: own, account: "a1" }, "Applied");
  step("ログアウトする", "logoutAction", { browser: renewed, account: "a1" }, "Applied");
  step("none を他の値と併用したリクエストは、失敗として記録する", "startRequestAction", { ...start, rid: "r2", raw: "none login", challenge: some(challenge) }, "Applied");
  step("plain の code_challenge_method は、失敗として記録する", "startRequestAction", { ...start, rid: "r3", challenge: some(challenge), challengeMethod: "plain" }, "Applied");
  step("prompt=create の認可リクエストを始める", "startRequestAction", { ...start, rid: "r5", raw: "create", challenge: some(challenge) }, "Applied");
  step("新規登録する", "registerAction", { rid: "r5", actor: "b1", presented: own, account: "a2", browserSecret: "browser-2".padEnd(43, "x") }, "Applied");
  step("登録内容に無い scope を含むリクエストは、その scope を除いて受け付ける", "startRequestAction", { ...start, rid: "r9", client: "c2", uri: `${uri}/`, scope: "openid profile email", challenge: some(challenge) }, "Applied");
  const client = "https://client.example/client.json";
  const document = some(record({
    status: 200,
    document: some(record({
      clientId: some(client), redirectUris: { kind: "set", items: [uri] }, applicationType: none, authMethods: none, authMethod: none, grantTypes: none, responseTypes: none,
      credentials: { kind: "set", items: [] },
    })),
  }));
  const discovered = { ...start, client, document, authorizationCode: "code-2".padEnd(43, "x") };
  const documentBrowser = "browser-3".padEnd(43, "x");
  const documentOperation = { rid: "r6", actor: digestOf(documentBrowser), presented: own };
  const documentExchange = { ...exchange, codeId: digestOf(discovered.authorizationCode), client, credentials: tag("NoCredentials"), accessToken: "token-3".padEnd(43, "x") };
  step("文書で登録したクライアントの認可リクエストを始める", "startRequestAction", { ...discovered, rid: "r6", challenge: some(challenge) }, "Applied");
  step("文書の無い認可リクエストは、失敗として記録する", "startRequestAction", { ...discovered, rid: "r7", document: none, challenge: some(challenge) }, "Applied");
  step("code_challenge の無い、文書で登録したクライアントのリクエストは、失敗として記録する", "startRequestAction", { ...discovered, rid: "r8", challenge: none }, "Applied");
  step("文書で登録したクライアントのリクエストでログインする", "loginAction", { rid: "r6", actor: "b1", presented: own, account: "a1", browserSecret: documentBrowser }, "Applied");
  step("文書で登録したクライアントに同意する", "consentAction", { ...documentOperation, account: "a1" }, "Applied");
  step("文書で登録したクライアントのコードを発行する", "completeAction", { ...documentOperation, authorizationCode: discovered.authorizationCode }, "Applied");
  step("文書で登録したクライアントは、認証情報を付けると交換できない", "exchangeAction", { ...documentExchange, credentials: exchange.credentials }, "Refused");
  step("文書で登録した別のクライアントは、コードを交換できない", "exchangeAction", { ...documentExchange, client: "https://attacker.example/client.json" }, "Refused");
  step("文書で登録したクライアントは、認証情報なしでコードを交換する", "exchangeAction", documentExchange, "Applied");
  return steps;
};
