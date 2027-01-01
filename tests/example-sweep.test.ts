import { describe, expect, it } from "vitest";
import { examinedAtOnce } from "../examples/typescript-op/execution/sweep.ts";
import {
  authorizeWithLogin, codeOf, createAuthorization, createBrowser, createProvider, createRepeatedLogin, exchange, jsonOf, loginCookieName, pageOf, password, textIn, userInfo,
} from "./support/example-op.ts";
import type { Authorization, Browser, Provider } from "./support/example-op.ts";

const countsOf = (provider: Provider) => {
  const { session, emptiedLogins } = provider.state();
  return { requests: session.requests.size, codes: session.codes.size, tokens: session.tokens.size, emptiedLogins: emptiedLogins.size };
};
const loggedInCounts = (provider: Provider): readonly number[] => [...provider.state().session.sessions].map(([, accounts]) => accounts.size);

const signedIn = async () => {
  const provider = createProvider(["alice"]);
  const browser = createBrowser(provider);
  const authorization = createAuthorization();
  return { provider, browser, authorization, code: codeOf(await authorizeWithLogin(browser, authorization, "alice")) };
};
const exchanged = (provider: Provider, code: string, { verifier }: Authorization) => exchange(provider, { client_id: "public", code, code_verifier: verifier });
const failureOf = async (response: Response) => [response.status, await response.text(), [...response.headers]];

describe("期限切れの記録の削除", () => {
  it("操作待ちの認可リクエストは、期限の1秒前まで残し、期限に削除する。削除の前後で応答は変わらない", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const login = await pageOf(await browser.open(createAuthorization().parameters));
    provider.advance(599);
    provider.sweep();
    expect(countsOf(provider).requests).toBe(1);
    provider.advance(1);
    const given = new Map(browser.cookies);
    const submitted = (from: Browser) => from.submit(login, "login", { username: "alice", password });
    const before = await failureOf(await submitted(createBrowser(provider, given)));
    provider.sweep();
    expect(countsOf(provider)).toEqual({ requests: 0, codes: 0, tokens: 0, emptiedLogins: 0 });
    expect(await failureOf(await submitted(createBrowser(provider, given)))).toEqual(before);
    expect(before[0]).toBe(400);
  });

  it("未使用の認可コードは、コードの期限に削除する", async () => {
    const { provider, code, authorization } = await signedIn();
    provider.advance(59);
    provider.sweep();
    expect(countsOf(provider).codes).toBe(1);
    provider.advance(1);
    const before = await failureOf(await exchanged(provider, code, authorization));
    provider.sweep();
    expect(countsOf(provider).codes).toBe(0);
    expect(await failureOf(await exchanged(provider, code, authorization))).toEqual(before);
    expect(before[0]).toBe(400);
  });

  it("使用済みの認可コードは、コードの期限を過ぎてもアクセストークンの期限まで残し、再利用でアクセストークンを失効させる", async () => {
    const { provider, code, authorization } = await signedIn();
    const accessToken = textIn(await jsonOf(await exchanged(provider, code, authorization)), "access_token");
    provider.advance(599);
    provider.sweep();
    expect(countsOf(provider)).toMatchObject({ codes: 1, tokens: 1 });
    expect((await userInfo(provider, accessToken)).status).toBe(200);
    expect((await exchanged(provider, code, authorization)).status).toBe(400);
    const revoked = await failureOf(await userInfo(provider, accessToken));
    expect(revoked[0]).toBe(401);

    provider.advance(1);
    const reused = await failureOf(await exchanged(provider, code, authorization));
    provider.sweep();
    expect(countsOf(provider)).toMatchObject({ codes: 0, tokens: 0 });
    expect(await failureOf(await userInfo(provider, accessToken))).toEqual(revoked);
    expect(await failureOf(await exchanged(provider, code, authorization))).toEqual(reused);
  });

  it("ログインとログアウトで空になったログイン状態は、空になってから認可リクエストの有効期間が過ぎた後に削除し、ログイン中の状態を残す", async () => {
    const { provider, browser } = await signedIn();
    expect([loggedInCounts(provider), countsOf(provider).emptiedLogins]).toEqual([[0, 1], 1]);
    provider.advance(599);
    provider.sweep();
    expect(loggedInCounts(provider)).toEqual([0, 1]);
    provider.advance(1);
    provider.sweep();
    expect([loggedInCounts(provider), countsOf(provider).emptiedLogins]).toEqual([[1], 0]);

    provider.advance(100_000);
    provider.sweep();
    expect(loggedInCounts(provider)).toEqual([1]);
    const account = [...provider.state().session.accounts][0] ?? "";
    await browser.send("/account", { method: "POST", headers: { origin: "https://op.test", "content-type": "application/x-www-form-urlencoded" }, body: `account=${account}` });
    expect([loggedInCounts(provider), countsOf(provider).emptiedLogins]).toEqual([[0], 1]);
    provider.advance(599);
    provider.sweep();
    expect(loggedInCounts(provider)).toEqual([0]);
    provider.advance(1);
    provider.sweep();
    expect([loggedInCounts(provider), countsOf(provider).emptiedLogins]).toEqual([[], 0]);
  });

  it("空のログイン状態を削除した後に、同じ秘密の値でログインを呼び直しても、終了したログイン状態は復活しない", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const login = await pageOf(await browser.open(createAuthorization().parameters));
    const repeated = createRepeatedLogin(provider, login, [...browser.cookies.values()][0] ?? "", "alice");
    expect(repeated.login().loginCookie.kind).toBe("Some");
    const consent = await pageOf(await createBrowser(provider, new Map([...browser.cookies, [loginCookieName, repeated.cookie]])).open(createAuthorization().parameters));
    expect(consent.title).toBe("情報提供の同意");
    const account = [...provider.state().session.accounts][0] ?? "";
    await createBrowser(provider, new Map([[loginCookieName, repeated.cookie]])).send("/account", {
      method: "POST", headers: { origin: "https://op.test", "content-type": "application/x-www-form-urlencoded" }, body: `account=${account}`,
    });
    expect(loggedInCounts(provider)).toEqual([0, 0]);
    provider.advance(600);
    provider.sweep();
    expect(loggedInCounts(provider)).toEqual([]);
    expect(repeated.login().loginCookie.kind).toBe("None");
    expect(loggedInCounts(provider)).toEqual([]);
  });

  it("1回の削除では、種類ごとに古い順で上限の件数だけを調べ、残りを次の削除で調べる", async () => {
    const provider = createProvider();
    const browser = createBrowser(provider);
    for (let i = 0; i < 5; i += 1) await browser.open(createAuthorization().parameters);
    const ids = () => [...provider.state().session.requests.keys()];
    const started = ids();
    provider.advance(600);
    provider.sweep(2);
    expect(ids()).toEqual(started.slice(2));
    provider.sweep(2);
    expect(ids()).toEqual(started.slice(4));
    provider.sweep(2);
    expect(ids()).toEqual([]);
    expect(examinedAtOnce).toBe(1000);
  });

  it("期限の遅い記録を残し、期限の早い記録だけを削除する", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    await browser.open(createAuthorization().parameters);
    provider.advance(300);
    const later = await pageOf(await browser.open(createAuthorization().parameters));
    provider.advance(300);
    provider.sweep();
    expect(countsOf(provider).requests).toBe(1);
    expect((await pageOf(await browser.submit(later, "login", { username: "alice", password }))).title).toBe("情報提供の同意");
  });
});
