import { digestOf } from "../../generated/typescript/std.ts";
import { evaluateFn, key, referenceExterns } from "../../src/eval/eval.ts";
import type { Value } from "../../src/eval/eval.ts";
import type { Module } from "../../src/ir/ir.ts";
import type { Case } from "./wire.ts";

export type ResponseStep = Case & { readonly label: string; readonly expected: string };

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const set = (...items: readonly Value[]): Value => ({ kind: "set", items: [...items] });
const map = (...entries: readonly (readonly [Value, Value])[]): Value => ({ kind: "map", entries: entries.map(([k, v]) => [k, v]) });
const none = tag("None");
const some = (v: Value): Value => tag("Some", v);

const uri = "https://client.example/callback";
const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
export const authorizationCode = "code-1".padEnd(43, "x");
const silentCode = "code-2".padEnd(43, "x");
const requestSecret = "request-1".padEnd(43, "x");
const silentSecret = "request-2".padEnd(43, "x");
const browserSecret = "browser-1".padEnd(43, "x");
const otherBrowserSecret = "browser-2".padEnd(43, "x");
const registrationSecret = "browser-3".padEnd(43, "x");

const complete = (discovered: Value = none): Value => tag("Complete", record({ discovered }));
const interact = (screen: Value, refusal: Value = none): Value => tag("Interact", record({ status: 200, client: "c1", discovered: none, screen, refusal }));
const errorPage = (reason: string): Value => tag("ShowError", record({ status: 400, reason: tag(reason) }));
const login = tag("Login", tag("AnyAccount"));
const loginAgain = tag("Login", tag("Required", "a1"));
const consent = tag("Consent", record({ account: some("a1"), scopes: set(tag("Openid")) }));
const started = (page: Value, requestCookie: Value = none, ...removed: readonly string[]): Value => record({ page, requestCookie, removedCookies: set(...removed) });
const requestCookie = (secret: string, maxAge: number): Value => some(record({ secret, maxAge }));
const signedIn = (page: Value, loginCookie: Value = none): Value => record({ page, loginCookie });
const redirectWith = (result: Value): Value =>
  tag("Redirect", record({ status: 303, destination: uri, result, clientState: some("s1"), issuer: "https://op.example" }));
const redirect = (code: string): Value => redirectWith(tag("CodeIssued", code));
export const unknownClientStart = "未登録の client_id の開始は、UnknownClient の画面を返し、リクエストの Cookie の値を返さない";

type Expectation =
  | { readonly tag: "Applied"; readonly response: Value }
  | { readonly tag: "Refused"; readonly error: string; readonly response: Value }
  | { readonly tag: "NotApplicable"; readonly response: Value };

const stateIn = (outcome: Value): Value => {
  const payload = typeof outcome === "object" && "kind" in outcome && outcome.kind === "variant" && outcome.tag === "Applied" ? outcome.payload : undefined;
  if (payload === undefined) throw new Error(`状態を変えない結果です: ${key(outcome)}`);
  return payload;
};

export const responseScenarioOf = (m: Module): readonly ResponseStep[] => {
  const steps: ResponseStep[] = [];
  let state: Value = record({
    accounts: set("a1"),
    sessions: { kind: "map", entries: [["b1", { kind: "map", entries: [] }]] },
    consents: set(),
    requests: { kind: "map", entries: [] },
    codes: { kind: "map", entries: [] },
    tokens: { kind: "map", entries: [] },
    clock: 0,
    settings: record({ pkce: tag("AllClients") }),
  });
  const step = (label: string, fn: string, params: Readonly<Record<string, Value>>, expectation: Expectation): void => {
    const args = [state, record(params)];
    const r = evaluateFn(m, referenceExterns, fn, args);
    if (!r.ok) throw new Error(`${label}: ${r.error.message}`);
    const payload = typeof r.value === "object" && "kind" in r.value && r.value.kind === "variant" ? r.value.payload : undefined;
    const fields = payload !== undefined && typeof payload === "object" && "kind" in payload && payload.kind === "record" ? payload.fields : {};
    if (expectation.tag === "Applied") state = fields["state"] ?? payload ?? state;
    const expected =
      expectation.tag === "Applied"
        ? tag("Applied", record({ state, response: expectation.response }))
        : expectation.tag === "Refused"
          ? tag("Refused", record({ error: tag(expectation.error), response: expectation.response }))
          : tag("NotApplicable", expectation.response);
    steps.push({ label, fn, args, expected: key(expected) });
  };
  const logout = (label: string, browser: Value, account: string): void => {
    const args = [state, record({ browser, account })];
    const r = evaluateFn(m, referenceExterns, "logoutAction", args);
    if (!r.ok) throw new Error(`${label}: ${r.error.message}`);
    state = stateIn(r.value);
    steps.push({ label, fn: "logoutAction", args, expected: key(tag("Applied", state)) });
  };
  const start = {
    rid: "r1", browser: "b1", requestCookies: map(), client: "c1", uri, raw: "", maxAge: none, hint: none, challenge: some(challenge), nonce: some("n-0S6_WzA2Mj"),
    clientState: some("s1"), challengeMethod: "S256", responseType: "code", scope: "openid", requestObject: tag("Absent"), malformed: false, document: none, authorizationCode,
    requestSecret,
  };
  const presented = some(digestOf(requestSecret));
  const operation = { rid: "r1", actor: "b1", presented, account: "a1" };
  const signIn = { ...operation, browserSecret };
  const renewed = digestOf(browserSecret);
  const completion = { rid: "r1", actor: renewed, presented, authorizationCode };

  step("開始すると、ログインの画面と、リクエストの Cookie の値を返す", "startRequestAction", start, { tag: "Applied", response: started(interact(login), requestCookie(requestSecret, 4)) });
  step("操作待ちのまま同じ秘密の値で開始をもう一度呼ぶと、ログインの画面と、リクエストの Cookie の値を返す", "startRequestAction", start, { tag: "NotApplicable", response: started(interact(login), requestCookie(requestSecret, 4)) });
  step("異なる秘密の値で同じ識別子の開始を呼ぶと、Cookie の値を返さず、固定のエラー画面を返す", "startRequestAction", { ...start, requestSecret: silentSecret }, { tag: "NotApplicable", response: started(errorPage("UnknownRequest")) });
  step("リクエストの Cookie が無い操作には、固定のエラー画面を返す", "loginAction", { ...signIn, actor: "b2", presented: none }, { tag: "Refused", error: "WrongBrowser", response: signedIn(errorPage("UnknownRequest")) });
  step("別のリクエストの Cookie を示す操作には、同じ固定のエラー画面を返す", "loginAction", { ...signIn, presented: some(digestOf(silentSecret)) }, { tag: "Refused", error: "WrongBrowser", response: signedIn(errorPage("UnknownRequest")) });
  step("存在しないリクエストの識別子にも、同じ固定のエラー画面を返す", "loginAction", { ...signIn, rid: "r9" }, { tag: "NotApplicable", response: signedIn(errorPage("UnknownRequest")) });
  step("次に必要な操作と異なる操作には、拒否の理由を含む次の画面を返す", "consentAction", operation, { tag: "Refused", error: "NotNextOperation", response: interact(login, some(tag("NotNextOperation"))) });
  step("移し先が今の Cookie の値と同じログインは適用せず、値を返さない", "loginAction", { ...signIn, actor: renewed }, { tag: "NotApplicable", response: signedIn(interact(login)) });
  step("ログインすると、同意の画面と、新しい Cookie の値を返す", "loginAction", signIn, { tag: "Applied", response: signedIn(interact(consent), some(browserSecret)) });
  step("同じ秘密の値でログインを呼び直すと、適用せず、同意の画面と、新しい Cookie の値を返す", "loginAction", signIn, { tag: "NotApplicable", response: signedIn(interact(consent), some(browserSecret)) });
  step("次に必要な操作がログインでなければ、異なる秘密の値で呼んでも、Cookie の値を返さない", "loginAction", { ...signIn, actor: renewed, browserSecret: otherBrowserSecret }, { tag: "Refused", error: "NotNextOperation", response: signedIn(interact(consent, some(tag("NotNextOperation")))) });
  step("必要な操作が済むと、発行の完了を求める", "consentAction", { ...operation, actor: renewed }, { tag: "Applied", response: complete() });
  step("完了すると、認可コードを含むリダイレクトを返す", "completeAction", completion, { tag: "Applied", response: redirect(authorizationCode) });
  step("もう一度完了すると、認可コードを含まない応答を返す", "completeAction", completion, { tag: "Refused", error: "NotPending", response: errorPage("AlreadyCompleted") });
  const silent = { ...start, browser: renewed, rid: "r2", raw: "none", authorizationCode: silentCode, requestSecret: silentSecret };
  step("prompt=none の開始は、認可コードを含むリダイレクトを返し、リクエストの Cookie の値を返さない", "startRequestAction", silent, { tag: "Applied", response: started(redirect(silentCode)) });
  step("同じ開始をもう一度呼ぶと、認可コードを含まない応答を返す", "startRequestAction", silent, { tag: "NotApplicable", response: started(errorPage("AlreadyCompleted")) });
  const registering = { ...start, rid: "r3", raw: "create" };
  const registration = { rid: "r3", actor: "b1", presented, account: "a2", browserSecret: registrationSecret };
  const registered = tag("Consent", record({ account: some("a2"), scopes: set(tag("Openid")) }));
  step("prompt=create の開始は、新規登録の画面を返す", "startRequestAction", registering, { tag: "Applied", response: started(interact(tag("Create")), requestCookie(requestSecret, 4)) });
  step("新規登録すると、同意の画面と、新しい Cookie の値を返す", "registerAction", registration, { tag: "Applied", response: signedIn(interact(registered), some(registrationSecret)) });
  step("同じ秘密の値で新規登録を呼び直すと、拒否し、同意の画面と、新しい Cookie の値を返す", "registerAction", registration, { tag: "Refused", error: "NotNextOperation", response: signedIn(interact(registered, some(tag("NotNextOperation"))), some(registrationSecret)) });
  const relogin = { ...start, raw: "login" };
  const afterLogout = "browser-4".padEnd(43, "x");
  const logoutRetried = { rid: "r4", actor: digestOf(registrationSecret), presented, account: "a1", browserSecret: afterLogout };
  step("prompt=login の開始は、ログインの画面を返す", "startRequestAction", { ...relogin, rid: "r4" }, { tag: "Applied", response: started(interact(login), requestCookie(requestSecret, 4)) });
  step("prompt=login のログインは、発行の完了の要求と、新しい Cookie の値を返す", "loginAction", logoutRetried, { tag: "Applied", response: signedIn(complete(), some(afterLogout)) });
  logout("新しい値で1つ目のアカウントがログアウトする", digestOf(afterLogout), "a1");
  logout("新しい値で2つ目のアカウントがログアウトする", digestOf(afterLogout), "a2");
  step("ログアウトの後に届いた同じログインは適用せず、Cookie の値を返さない", "loginAction", logoutRetried, { tag: "NotApplicable", response: signedIn(interact(loginAgain)) });
  const first = "browser-5".padEnd(43, "x");
  const second = "browser-6".padEnd(43, "x");
  const firstLogin = { rid: "r5", actor: digestOf(afterLogout), presented, account: "a1", browserSecret: first };
  step("別の prompt=login の開始は、ログインの画面を返す", "startRequestAction", { ...relogin, browser: digestOf(afterLogout), rid: "r5" }, { tag: "Applied", response: started(interact(login), requestCookie(requestSecret, 4)) });
  step("先のログインは、発行の完了の要求と、新しい Cookie の値を返す", "loginAction", firstLogin, { tag: "Applied", response: signedIn(complete(), some(first)) });
  step("ログイン済みの値からの prompt=login の開始は、アカウントを候補にしたログインの画面を返す", "startRequestAction", { ...relogin, browser: digestOf(first), rid: "r6" }, { tag: "Applied", response: started(interact(tag("Login", tag("Suggested", "a1"))), requestCookie(requestSecret, 4)) });
  step("次のログインは、発行の完了の要求と、さらに新しい Cookie の値を返す", "loginAction", { ...firstLogin, rid: "r6", actor: digestOf(first), browserSecret: second }, { tag: "Applied", response: signedIn(complete(), some(second)) });
  step("次のログインの後に届いた先のログインは適用せず、Cookie の値を返さない", "loginAction", firstLogin, { tag: "NotApplicable", response: signedIn(interact(loginAgain)) });
  const clockAt = (now: number): void => {
    if (typeof state !== "object" || !("kind" in state) || state.kind !== "record") throw new Error("状態がレコードではありません");
    state = record({ ...state.fields, clock: now });
  };
  const expiring = { ...start, browser: digestOf(second), rid: "r8", raw: "login consent" };
  const beforeExpiry = "browser-7".padEnd(43, "x");
  const expiringLogin = { rid: "r8", actor: digestOf(second), presented, account: "a1", browserSecret: beforeExpiry };
  const expiringOperation = { rid: "r8", actor: digestOf(beforeExpiry), presented, account: "a1" };
  const expiringConsent = tag("Consent", record({ account: some("a1"), scopes: set(tag("Openid")) }));
  clockAt(10);
  step("時刻 10 の開始は、有効期間の全体を Max-Age として返す", "startRequestAction", expiring, { tag: "Applied", response: started(interact(tag("Login", tag("Suggested", "a1"))), requestCookie(requestSecret, 4)) });
  clockAt(13);
  step("期限の1秒前の開始の呼び直しは、残りの1秒を Max-Age として返す", "startRequestAction", expiring, { tag: "NotApplicable", response: started(interact(tag("Login", tag("Suggested", "a1"))), requestCookie(requestSecret, 1)) });
  step("期限の1秒前のログインは、同意の画面と、新しい Cookie の値を返す", "loginAction", expiringLogin, { tag: "Applied", response: signedIn(interact(expiringConsent), some(beforeExpiry)) });
  clockAt(14);
  const unknown = errorPage("UnknownRequest");
  step("期限をまたいだログインの呼び直しには、固定の画面を返し、新しい Cookie の値を返さない", "loginAction", expiringLogin, { tag: "Refused", error: "NotPending", response: signedIn(unknown) });
  step("期限ちょうどの開始の呼び直しには、固定の画面を返し、リクエストの Cookie の値を返さない", "startRequestAction", expiring, { tag: "NotApplicable", response: started(unknown) });
  step("期限ちょうどの選択には、固定の画面を返す", "selectAccountAction", expiringOperation, { tag: "Refused", error: "NotPending", response: unknown });
  step("期限ちょうどの同意には、固定の画面を返す", "consentAction", expiringOperation, { tag: "Refused", error: "NotPending", response: unknown });
  step("期限ちょうどの新規登録には、固定の画面を返す", "registerAction", { ...expiringLogin, browserSecret: "browser-8".padEnd(43, "x") }, { tag: "Refused", error: "NotPending", response: signedIn(unknown) });
  step("期限ちょうどの取り消しには、リダイレクトせず固定の画面を返す", "cancelAction", { rid: "r8", actor: digestOf(beforeExpiry), presented }, { tag: "Refused", error: "NotPending", response: unknown });
  step("期限ちょうどの完了には、固定の画面を返す", "completeAction", { rid: "r8", actor: digestOf(beforeExpiry), presented, authorizationCode: "code-3".padEnd(43, "x") }, { tag: "Refused", error: "NotPending", response: unknown });
  step("発行済みのリクエストの期限後の完了には、完了の画面ではなく固定の画面を返す", "completeAction", completion, { tag: "Refused", error: "NotPending", response: unknown });
  const returns = (label: string, fn: string, args: readonly Value[], expected: Value): void => {
    steps.push({ label, fn, args, expected: key(expected) });
  };
  const unreadable = (label: string, client: Value, redirectUri: Value, reason: string): void => {
    returns(label, "readDestination", [client, redirectUri], tag("Err", tag(reason)));
  };
  returns("client_id と redirect_uri を読み取れたら、宛先を返す", "readDestination", [some("c1"), some(uri)], tag("Ok", record({ client: "c1", redirectUri: uri })));
  unreadable("client_id だけを読み取れなければ、UnknownClient を返す", none, some(uri), "UnknownClient");
  unreadable("redirect_uri だけを読み取れなければ、MismatchedRedirectUri を返す", some("c1"), none, "MismatchedRedirectUri");
  unreadable("両方とも読み取れなければ、UnknownClient を返す", none, none, "UnknownClient");
  for (const reason of ["UnknownClient", "MismatchedRedirectUri", "ClientDocumentUnavailable", "ClientDocumentRejected", "UntrustedDestination"]) {
    returns(`読み取れない理由 ${reason} の画面は、HTTP 400 とする`, "errorPage", [tag(reason)], record({ status: 400, reason: tag(reason) }));
  }
  returns("未登録の client_id も、宛先として読み取る", "readDestination", [some("cx"), some(uri)], tag("Ok", record({ client: "cx", redirectUri: uri })));
  step(unknownClientStart, "startRequestAction", { ...start, rid: "r7", client: "cx" }, { tag: "Applied", response: started(errorPage("UnknownClient")) });
  const guest = { ...start, browser: "b9" };
  const sent = (...rids: readonly string[]) => rids.map((rid) => [rid, presented] as const);
  const opened = (maxAge: number, ...removed: readonly string[]) => started(interact(login), requestCookie(requestSecret, maxAge), ...removed);
  clockAt(20);
  step("上限より少ない Cookie を送る開始は、記録の無い Cookie、期限を過ぎた Cookie、値を読み取れない Cookie だけを削除させる", "startRequestAction",
    { ...guest, rid: "s1", requestCookies: map(["r8", presented], ["r99", presented], ["r1", none]) }, { tag: "Applied", response: opened(4, "r1", "r8", "r99") });
  clockAt(21);
  step("上限ちょうどになる開始は、Cookie を削除させない", "startRequestAction", { ...guest, rid: "s2", requestCookies: map(...sent("s1")) }, { tag: "Applied", response: opened(4) });
  const third = { ...guest, rid: "s3", requestCookies: map(...sent("s1", "s2")) };
  clockAt(22);
  step("上限を超える開始は、期限の最も早い Cookie だけを削除させる", "startRequestAction", third, { tag: "Applied", response: opened(4, "s1") });
  step("同じ開始の呼び直しは、発行した Cookie を削除の対象から除く", "startRequestAction", { ...third, requestCookies: map(...sent("s1", "s2", "s3")) }, { tag: "NotApplicable", response: opened(4, "s1") });
  const failing = { ...guest, raw: "none", requestCookies: map(...sent("s2", "s3")) };
  const loginRequired = redirectWith(tag("ErrorReturned", "login_required"));
  step("Cookie を発行しない開始は、上限ちょうどの Cookie を残す", "startRequestAction", { ...failing, rid: "s4" }, { tag: "Applied", response: started(loginRequired) });
  step("Cookie を発行しない開始も、上限を超える Cookie と失敗したリクエストの Cookie を削除させる", "startRequestAction",
    { ...failing, rid: "s5", requestCookies: map(...sent("s1", "s2", "s3", "s4")) }, { tag: "Applied", response: started(loginRequired, none, "s1", "s4") });
  step("一致しない値の Cookie は本数に数えず、正規の手続きの Cookie を残す", "startRequestAction",
    { ...guest, rid: "s6", requestCookies: map(["s2", some(digestOf(silentSecret))], ...sent("s3")) }, { tag: "Applied", response: opened(4, "s2") });
  step("期限が同じ Cookie は、残せる本数を超えると、どちらも削除させる", "startRequestAction",
    { ...guest, rid: "s7", requestCookies: map(...sent("s3", "s6")) }, { tag: "Applied", response: opened(4, "s3", "s6") });
  const discoveredClient = "https://client.example/client.json";
  const documentResponse = (client: string, redirectUri: string, status = 200): Value =>
    some(record({
      status,
      document: some(record({
        clientId: some(client), redirectUris: set(redirectUri), applicationType: none, authMethods: none, authMethod: none, grantTypes: none, responseTypes: none, credentials: set(),
      })),
    }));
  const presentation = (redirectHost: string, redirectScheme: string, mayReachLocalApp: boolean, redirectPort: Value = none): Value =>
    some(record({ host: "client.example", port: none, redirectHost, redirectPort, redirectScheme, mayReachLocalApp }));
  const interactWith = (discovered: Value, screen: Value): Value => tag("Interact", record({ status: 200, client: discoveredClient, discovered, screen, refusal: none }));
  const ownHost = presentation("client.example", "https", false);
  const documentStart = { ...guest, client: discoveredClient, document: documentResponse(discoveredClient, uri) };
  const refusedStart = (label: string, rid: string, changed: Readonly<Record<string, Value>>, reason: string): void =>
    step(label, "startRequestAction", { ...documentStart, rid, ...changed }, { tag: "Applied", response: started(errorPage(reason)) });
  step("文書で登録したクライアントの開始は、client_id と redirect_uri のホスト名を含むログインの画面を返す", "startRequestAction", { ...documentStart, rid: "d1" },
    { tag: "Applied", response: started(interactWith(ownHost, login), requestCookie(requestSecret, 4)) });
  refusedStart("文書で登録する client_id の文書が無ければ、ClientDocumentUnavailable の画面を返す", "d2", { document: none }, "ClientDocumentUnavailable");
  refusedStart("文書の応答が 404 なら、ClientDocumentRejected の画面を返す", "d3", { document: documentResponse(discoveredClient, uri, 404) }, "ClientDocumentRejected");
  refusedStart("文書の client_id が異なれば、ClientDocumentRejected の画面を返す", "d4", { document: documentResponse("https://attacker.example/client.json", uri) }, "ClientDocumentRejected");
  refusedStart("redirect_uri が文書に無ければ、MismatchedRedirectUri の画面を返す", "d5", { uri: "https://client.example/other" }, "MismatchedRedirectUri");
  refusedStart("client_id が文書の URL として正しくなければ、文書があっても UnknownClient の画面を返す", "d6",
    { client: "http://client.example/client.json", document: documentResponse("http://client.example/client.json", uri) }, "UnknownClient");
  refusedStart("登録済みの client_id では、渡された文書の redirect_uri を受け付けない", "d7",
    { client: "c1", uri: "https://attacker.example/callback", document: documentResponse("c1", "https://attacker.example/callback") }, "MismatchedRedirectUri");
  step("登録済みの client_id では、渡された文書によらず登録内容で開始し、画面に文書の値を含めない", "startRequestAction",
    { ...guest, rid: "d8", document: documentResponse("c1", "https://attacker.example/callback") }, { tag: "Applied", response: opened(4) });
  step("ループバックの redirect_uri は、文書とポートが異なっても開始し、端末のアプリに届く可能性があると示す", "startRequestAction",
    { ...documentStart, rid: "d9", uri: "http://127.0.0.1:9090/callback", document: documentResponse(discoveredClient, "http://127.0.0.1:8080/callback") },
    { tag: "Applied", response: started(interactWith(presentation("127.0.0.1", "http", true, some("9090")), login), requestCookie(requestSecret, 4)) });
  refusedStart("文書で登録するクライアントの未認証の prompt=none は、リダイレクトせず、UntrustedDestination の画面を返す", "u1", { raw: "none" }, "UntrustedDestination");
  refusedStart("文書で登録するクライアントの誤った scope も、リダイレクトせずに画面を返す", "u2", { scope: "" }, "UntrustedDestination");
  refusedStart("文書で登録するクライアントの対応しない response_type も、リダイレクトせずに画面を返す", "u3", { responseType: "token" }, "UntrustedDestination");
  refusedStart("文書で登録するクライアントの理解できない prompt も、リダイレクトせずに画面を返す", "u4", { raw: "bogus" }, "UntrustedDestination");
  refusedStart("文書で登録するクライアントの併用できない prompt も、リダイレクトせずに画面を返す", "u5", { raw: "none login" }, "UntrustedDestination");
  refusedStart("文書で登録するクライアントの code_challenge の無いリクエストも、リダイレクトせずに画面を返す", "u6", { challenge: none }, "UntrustedDestination");
  step("登録済みのクライアントの誤った scope は、エラーをリダイレクトで返す", "startRequestAction", { ...guest, rid: "u7", scope: "" }, { tag: "Applied", response: started(redirectWith(tag("ErrorReturned", "invalid_scope"))) });
  step("文書で登録するクライアントのリクエストを利用者が取り消すと、エラーをリダイレクトで返す", "cancelAction", { rid: "d9", actor: "b9", presented },
    { tag: "Applied", response: tag("Redirect", record({ status: 303, destination: "http://127.0.0.1:9090/callback", result: tag("ErrorReturned", "access_denied"), clientState: some("s1"), issuer: "https://op.example" })) });
  const documentBrowser = "browser-9".padEnd(43, "x");
  step("文書で登録したクライアントの同意の画面も、ホスト名を含む", "loginAction", { rid: "d1", actor: "b9", presented, account: "a1", browserSecret: documentBrowser },
    { tag: "Applied", response: signedIn(interactWith(ownHost, consent), some(documentBrowser)) });
  refusedStart("文書で登録するクライアントの同意の無い scope の prompt=none は、リダイレクトせずに画面を返す", "u9", { browser: digestOf(documentBrowser), raw: "none", scope: "openid email" }, "UntrustedDestination");
  step("文書で登録したクライアントへの同意が済むと、発行の完了を求める", "consentAction", { rid: "d1", actor: digestOf(documentBrowser), presented, account: "a1" }, { tag: "Applied", response: complete(ownHost) });
  const documentSilent = { ...documentStart, browser: digestOf(documentBrowser), raw: "none" };
  const documentCode = "code-4".padEnd(43, "x");
  step("文書で登録するクライアントでも、ログイン済みで同意済みの prompt=none は、認可コードをリダイレクトで返す", "startRequestAction", { ...documentSilent, rid: "u8", authorizationCode: documentCode }, { tag: "Applied", response: started(redirect(documentCode)) });
  const basicSecret = "secret-of-client-1-abcdefghijklmnopqrstuvwx";
  const postSecret = "secret-of-client-2-abcdefghijklmnopqrstuvwx";
  const basicHeader = tag("BasicHeader", record({ client: "c1", secret: basicSecret }));
  const noHeader = tag("NoHeader");
  const unusableHeader = tag("UnusableHeader");
  const noSecret = tag("NoSecret");
  const unreadableSecret = tag("UnreadableSecret");
  const tokenRequest = (label: string, client: Value, header: Value, bodySecret: Value, expected: Value, grantType = "authorization_code"): void => {
    returns(label, "checkTokenRequest", [record({
      malformed: false, grantType, code: some(authorizationCode), redirectUri: some(uri), verifier: none, client, header, bodySecret,
    })], expected);
  };
  const exchangeOf = (client: string, credentials: Value): Value =>
    tag("Ok", record({ code: digestOf(authorizationCode), input: record({ client, credentials, redirectUri: uri, verifier: none }) }));
  const tokenError = (name: string): Value => tag("Err", tag(name));
  tokenRequest("Basic の認証情報は、交換の入力にする", some("c1"), basicHeader, noSecret, exchangeOf("c1", tag("BasicCredentials", basicSecret)));
  tokenRequest("本文の client_secret は、交換の入力にする", some("c2"), noHeader, tag("ReadableSecret", postSecret), exchangeOf("c2", tag("PostCredentials", postSecret)));
  tokenRequest("認証情報の無い公開クライアントは、交換の入力にする", some("c3"), noHeader, noSecret, exchangeOf("c3", tag("NoCredentials")));
  tokenRequest("認証情報の無い、文書で登録するクライアントは、交換の入力にする", some(discoveredClient), noHeader, noSecret, exchangeOf(discoveredClient, tag("NoCredentials")));
  tokenRequest("本文の client_secret を送る、文書で登録するクライアントは、invalid_client にする", some(discoveredClient), noHeader, tag("ReadableSecret", postSecret), tokenError("InvalidClient"));
  tokenRequest("文書の URL として正しくない client_id は、invalid_client にする", some("https://client.example/"), noHeader, noSecret, tokenError("InvalidClient"));
  const unsupported = tag("UnsupportedCredentials");
  const combined = tag("CombinedCredentials");
  tokenRequest("対応しない方法の認証情報を送る公開クライアントは、invalid_client にする", some("c3"), noHeader, unsupported, tokenError("InvalidClient"));
  tokenRequest("対応しない方法の認証情報を送る機密クライアントは、invalid_client にする", some("c2"), noHeader, unsupported, tokenError("InvalidClient"));
  tokenRequest("対応しない方法の認証情報を送る、文書で登録するクライアントは、invalid_client にする", some(discoveredClient), noHeader, unsupported, tokenError("InvalidClient"));
  tokenRequest("client_id の無い、対応しない方法の認証情報は、invalid_client にする", none, noHeader, unsupported, tokenError("InvalidClient"));
  tokenRequest("Basic と対応しない方法の認証情報の併用は、invalid_request にする", some("c1"), basicHeader, unsupported, tokenError("InvalidRequest"));
  tokenRequest("読み取れないヘッダーと対応しない方法の認証情報の併用は、invalid_request にする", some("c3"), unusableHeader, unsupported, tokenError("InvalidRequest"));
  tokenRequest("client_secret と対応しない方法の認証情報の併用は、invalid_request にする", some("c2"), noHeader, combined, tokenError("InvalidRequest"));
  tokenRequest("読み取れないヘッダーを持つ公開クライアントは、invalid_client にする", some("c3"), unusableHeader, noSecret, tokenError("InvalidClient"));
  tokenRequest("読み取れないヘッダーだけのリクエストは、invalid_client にする", none, unusableHeader, noSecret, tokenError("InvalidClient"));
  tokenRequest("読み取れない本文の client_secret は、invalid_client にする", some("c3"), noHeader, unreadableSecret, tokenError("InvalidClient"));
  tokenRequest("Basic と本文の client_secret の併用は、invalid_request にする", some("c1"), basicHeader, tag("ReadableSecret", postSecret), tokenError("InvalidRequest"));
  tokenRequest("読み取れないヘッダーと本文の client_secret の併用は、invalid_request にする", some("c3"), unusableHeader, unreadableSecret, tokenError("InvalidRequest"));
  tokenRequest("ヘッダーと本文の client_id の食い違いは、対応しない grant_type より先に invalid_request にする", some("c3"), basicHeader, noSecret, tokenError("InvalidRequest"), "refresh_token");
  tokenRequest("読み取れないヘッダーより、対応しない grant_type を先に返す", some("c1"), unusableHeader, noSecret, tokenError("UnsupportedGrantType"), "refresh_token");
  return steps;
};
