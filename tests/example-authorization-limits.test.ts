import { describe, expect, it } from "vitest";
import { ClientName, createProviderConfig, defaultLoginThrottle } from "../examples/typescript-op/config.ts";
import type { LoginThrottleSettings, RegisteredClient } from "../examples/typescript-op/config.ts";
import { createOpenIdProvider } from "../examples/typescript-op/demo.ts";
import { ThrottleKey } from "../examples/typescript-op/domain/login-throttle.ts";
import { RequestSource } from "../examples/typescript-op/domain/request-source.ts";
import { TransportSecurity } from "../examples/typescript-op/domain/response-protection.ts";
import { generateSigningKey } from "../examples/typescript-op/host/keys.ts";
import { systemRandom } from "../examples/typescript-op/host/random.ts";
import { createMemoryStore } from "../examples/typescript-op/store/memory.ts";
import { createMemoryThrottleStore } from "../examples/typescript-op/store/throttle.ts";
import { int, none, ValueSet } from "../generated/typescript/runtime.ts";
import { ClientAuthentication, ClientId, ClientRegistration, RedirectUri, Scope, ServerUri } from "../generated/typescript/session.ts";
import {
  authorizeWithLogin, callback, clientName, codeOf, createAuthorization, createBrowser, createProvider, formBody, issuer, locationOf, loginCookieName, loopback,
  pageOf, password,
} from "./support/example-op.ts";
import type { Browser, Provider } from "./support/example-op.ts";

const tooManyStarts = "認可リクエストの回数が上限に達しました。しばらく時間をおいてから、もう一度操作してください。\n";
const busy = "サーバーが混雑しています。しばらく時間をおいてから、もう一度操作してください。\n";
const oversized = "認可リクエストのパラメーターが上限を超えています。\n";
const notNavigated = "この方法では認可リクエストを開始できません。\n";

const settings = (attempts: number): LoginThrottleSettings => ({ ...defaultLoginThrottle, authorization: { attempts, windowSeconds: 600 } });
const limited = (attempts: number) => createProvider(["alice"], undefined, settings(attempts));
const capped = (capacity: number) => createProvider(["alice"], undefined, undefined, capacity);
const elsewhere = RequestSource.from("192.0.2.2");

const encoded = (parameters: Readonly<Record<string, string>>) => new URLSearchParams(parameters).toString();
const start = (provider: Provider, parameters: Readonly<Record<string, string>> = createAuthorization().parameters, from: RequestSource = loopback) =>
  provider.handler(new Request(`${issuer}/authorize?${encoded(parameters)}`), from);
const statusesOf = async (count: number, run: () => Promise<Response>) => {
  const statuses: number[] = [];
  for (let i = 0; i < count; i += 1) statuses.push((await run()).status);
  return statuses;
};
const recordsOf = (provider: Provider) => provider.state().session.requests.size;
const answerOf = async (response: Response) => [response.status, await response.text(), response.headers.get("retry-after")];

const loggedIn = async (provider: Provider) => {
  const browser = createBrowser(provider);
  await authorizeWithLogin(browser, createAuthorization(), "alice");
  return browser;
};
const post = (browser: Browser, parameters: Readonly<Record<string, string>> = createAuthorization().parameters) =>
  browser.send("/authorize", formBody(parameters));
const clientOrigin = "https://client.test";

describe("認可リクエストの開始回数の制限", () => {
  it("1つの送信元の301回目は 429 と Retry-After を返して記録を増やさず、ほかの送信元は開始でき、600秒の後は再開できる", async () => {
    const provider = createProvider();
    expect(await statusesOf(300, () => start(provider))).toEqual(Array.from({ length: 300 }, () => 200));
    expect(await answerOf(await start(provider))).toEqual([429, tooManyStarts, "600"]);
    expect(recordsOf(provider)).toBe(300);
    expect((await start(provider, createAuthorization().parameters, elsewhere)).status).toBe(200);
    provider.advance(599);
    expect(await answerOf(await start(provider))).toEqual([429, tooManyStarts, "1"]);
    provider.advance(1);
    expect((await start(provider)).status).toBe(200);
  });

  it("client_id が無いなど、記録を作らない失敗は回数に数えない", async () => {
    const provider = limited(1);
    const { client_id, redirect_uri, ...rest } = createAuthorization().parameters;
    expect(await statusesOf(3, () => start(provider, { ...rest, redirect_uri }))).toEqual([400, 400, 400]);
    expect(await statusesOf(3, () => start(provider, { ...rest, client_id }))).toEqual([400, 400, 400]);
    expect([recordsOf(provider), provider.throttle.entries()]).toEqual([0, []]);
    expect((await start(provider)).status).toBe(200);
    expect((await start(provider)).status).toBe(429);
  });

  it("未登録の client_id の要求は回数に数える", async () => {
    const provider = limited(1);
    expect((await start(provider, createAuthorization("unknown").parameters)).status).toBe(400);
    expect(recordsOf(provider)).toBe(1);
    expect((await start(provider)).status).toBe(429);
    expect(recordsOf(provider)).toBe(1);
  });

  it("ログイン状態の Cookie のある POST でも、回数の制限が働く", async () => {
    const provider = limited(2);
    const browser = await loggedIn(provider);
    expect(locationOf(await post(browser)).origin).toBe(clientOrigin);
    expect(await answerOf(await post(browser))).toEqual([429, tooManyStarts, "600"]);
    expect(recordsOf(provider)).toBe(2);
  });
});

describe("保存中の認可リクエストの件数の上限", () => {
  it("上限に達すると 503 を返して記録を増やさず、途中の手続きはログインと同意まで進める", async () => {
    const provider = capped(2);
    const browser = createBrowser(provider);
    const login = await pageOf(await browser.open(createAuthorization().parameters));
    expect((await start(provider)).status).toBe(200);
    expect(await answerOf(await start(provider, createAuthorization().parameters, elsewhere))).toEqual([503, busy, "60"]);
    expect(recordsOf(provider)).toBe(2);
    const consent = await pageOf(await browser.submit(login, "login", { username: "alice", password }));
    expect(codeOf(await browser.submit(consent, "consent"))).not.toBe("");
    expect(recordsOf(provider)).toBe(2);
    expect(provider.errors).toEqual([]);
  });

  it("期限が過ぎて定期的な削除が動いた後は開始できる", async () => {
    const provider = capped(1);
    expect((await start(provider)).status).toBe(200);
    provider.advance(600);
    expect((await start(provider)).status).toBe(503);
    provider.sweep();
    expect((await start(provider)).status).toBe(200);
    expect(recordsOf(provider)).toBe(1);
  });

  it("503 になった要求は回数に数えず、空きができた後に同じ送信元が開始できる", async () => {
    const provider = createProvider([], undefined, { ...defaultLoginThrottle, authorization: { attempts: 2, windowSeconds: 3600 } }, 1);
    expect((await start(provider)).status).toBe(200);
    expect(await statusesOf(5, () => start(provider))).toEqual(Array.from({ length: 5 }, () => 503));
    expect(provider.throttle.history(ThrottleKey.authorization(loopback))).toHaveLength(1);
    provider.advance(600);
    provider.sweep();
    expect((await start(provider)).status).toBe(200);
  });

  it("ログイン状態の Cookie のある POST でも、件数の制限が働く", async () => {
    const provider = capped(2);
    const browser = await loggedIn(provider);
    expect(locationOf(await post(browser)).origin).toBe(clientOrigin);
    expect(await answerOf(await post(browser))).toEqual([503, busy, "60"]);
    expect(recordsOf(provider)).toBe(2);
  });
});

describe("埋め込みから送られた認可の要求", () => {
  const headersFor = (destination: string | undefined): Record<string, string> =>
    (destination === undefined ? {} : { "sec-fetch-dest": destination });
  const openAs = (browser: Browser, destination: string | undefined, parameters: Readonly<Record<string, string>> = createAuthorization().parameters) =>
    browser.send(`/authorize?${encoded(parameters)}`, { headers: headersFor(destination) });
  const postAs = (browser: Browser, destination: string | undefined, parameters: Readonly<Record<string, string>> = createAuthorization().parameters) => {
    const init = formBody(parameters);
    return browser.send("/authorize", { ...init, headers: { ...init.headers, ...headersFor(destination) } });
  };
  const withLoginCookie = (provider: Provider) => createBrowser(provider, new Map([[loginCookieName, "x"]]));

  it.each(["image", "empty", "script"])("Sec-Fetch-Dest が %s の要求は GET と POST の両方で 403 になり、記録も回数も増えない", async (destination) => {
    const provider = createProvider();
    expect(await answerOf(await openAs(createBrowser(provider), destination))).toEqual([403, notNavigated, null]);
    const forwarded = await postAs(createBrowser(provider), destination);
    expect(forwarded.headers.get("location")).toBeNull();
    expect(await answerOf(forwarded)).toEqual([403, notNavigated, null]);
    expect(await answerOf(await postAs(withLoginCookie(provider), destination))).toEqual([403, notNavigated, null]);
    expect([recordsOf(provider), provider.throttle.entries()]).toEqual([0, []]);
  });

  it("大きさの検査より前に断る", async () => {
    const provider = createProvider();
    const over = { ...createAuthorization().parameters, padding: "a".repeat(8_192) };
    expect((await openAs(createBrowser(provider), "image", over)).status).toBe(403);
    expect((await postAs(createBrowser(provider), "image", over)).status).toBe(403);
  });

  it.each(["document", "iframe", undefined])("Sec-Fetch-Dest が %s の要求は GET と POST の両方で通る", async (destination) => {
    const provider = createProvider();
    expect((await openAs(createBrowser(provider), destination)).status).toBe(200);
    expect((await postAs(withLoginCookie(provider), destination)).status).toBe(200);
    expect((await postAs(createBrowser(provider), destination)).status).toBe(303);
    expect(recordsOf(provider)).toBe(2);
  });

  it("iframe の prompt=none の要求は、クライアントへの転送を返す", async () => {
    const provider = createProvider(["alice"]);
    const browser = await loggedIn(provider);
    const response = await openAs(browser, "iframe", createAuthorization("public", { prompt: "none" }).parameters);
    expect(locationOf(response).origin).toBe(clientOrigin);
    expect(codeOf(response)).not.toBe("");
  });

  it("断った要求を301回送っても、同じ送信元の通常の開始は通る", async () => {
    const provider = createProvider();
    const browser = createBrowser(provider);
    expect(await statusesOf(301, () => openAs(browser, "image"))).toEqual(Array.from({ length: 301 }, () => 403));
    expect((await start(provider)).status).toBe(200);
    expect(recordsOf(provider)).toBe(1);
  });
});

describe("認可リクエストのパラメーターの大きさの上限", () => {
  const bytesOf = (parameters: Readonly<Record<string, string>>) =>
    Object.entries(parameters).reduce((total, [name, value]) => total + Buffer.byteLength(name) + Buffer.byteLength(value), 0);
  const sized = (bytes: number, character = "a") => {
    const base = { ...createAuthorization().parameters, padding: "" };
    const rest = bytes - bytesOf(base);
    const width = Buffer.byteLength(character);
    return { ...base, padding: `${character.repeat(Math.floor(rest / width))}${"a".repeat(rest % width)}` };
  };

  it.each([["1バイトの文字", "a"], ["多バイトの文字", "あ"]])(
    "8192バイトちょうどは通り、1バイト超は GET で 414、Cookie の無い POST で 413 になり、記録を増やさない: %s",
    async (_label, character) => {
      const provider = createProvider(["alice"]);
      const [exact, over] = [sized(8_192, character), sized(8_193, character)];
      expect([bytesOf(exact), bytesOf(over)]).toEqual([8_192, 8_193]);
      expect((await start(provider, exact)).status).toBe(200);
      expect((await createBrowser(provider).openByPost(encoded(exact), clientOrigin)).status).toBe(200);
      expect(recordsOf(provider)).toBe(2);
      expect(await answerOf(await start(provider, over))).toEqual([414, oversized, null]);
      const posted = await post(createBrowser(provider), over);
      expect(posted.headers.get("location")).toBeNull();
      expect(await answerOf(posted)).toEqual([413, oversized, null]);
      expect(recordsOf(provider)).toBe(2);
    },
  );

  it("ログイン状態の Cookie のある POST でも、8192バイトちょうどは通り、1バイト超は 413 になる", async () => {
    const provider = createProvider(["alice"]);
    const browser = await loggedIn(provider);
    expect(locationOf(await post(browser, sized(8_192))).origin).toBe(clientOrigin);
    expect(await answerOf(await post(browser, sized(8_193)))).toEqual([413, oversized, null]);
    expect(recordsOf(provider)).toBe(2);
  });

  it("復号した長さが8000バイトの GET の要求は受け付ける", async () => {
    const provider = createProvider();
    expect((await start(provider, sized(8_000))).status).toBe(200);
    expect(recordsOf(provider)).toBe(1);
  });

  it("値の無いパラメーターの名前も数える", async () => {
    const provider = createProvider();
    const over = { ...createAuthorization().parameters, ["a".repeat(8_192)]: "" };
    expect(await answerOf(await start(provider, over))).toEqual([414, oversized, null]);
    expect(await answerOf(await post(createBrowser(provider), over))).toEqual([413, oversized, null]);
    expect(recordsOf(provider)).toBe(0);
  });

  it("大きさで断った要求は回数に数えない", async () => {
    const provider = limited(1);
    expect((await start(provider, sized(8_193))).status).toBe(414);
    expect(provider.throttle.entries()).toEqual([]);
    expect((await start(provider)).status).toBe(200);
  });
});

describe("認可リクエストの制限の設定", () => {
  const client: RegisteredClient = {
    id: ClientId.from("public"),
    name: ClientName.from(clientName),
    registration: ClientRegistration.of({
      applicationType: none(), redirectUris: ValueSet.of(RedirectUri.from(callback)), authentication: ClientAuthentication.NoAuthentication,
      scopes: ValueSet.of(Scope.Openid, Scope.Profile),
    }),
  };
  const composed = async (requestCapacity?: number) => createOpenIdProvider({
    issuer: ServerUri.from(issuer), users: [], clients: [client], signingKey: await generateSigningKey(), openStore: createMemoryStore,
    openThrottleStore: createMemoryThrottleStore, clock: () => int(1_800_000_000), random: systemRandom, reportError: () => undefined,
    transportSecurity: TransportSecurity.NotSent,
    ...(requestCapacity === undefined ? {} : { requestCapacity }),
  });
  const configured = (requestCapacity?: number) => createProviderConfig(ServerUri.from(issuer), [], TransportSecurity.NotSent, int(0), defaultLoginThrottle, requestCapacity);

  it("件数の上限の既定値は10000である", () => {
    const config = configured();
    expect(config.kind === "Ok" ? config.value.requestCapacity : config).toBe(10_000);
  });

  it.each([0, 1.5, 100_001, Number.POSITIVE_INFINITY])("範囲外の件数の上限は失敗を返す: %s", async (capacity) => {
    const failure = { kind: "Err", value: "InvalidRequestCapacity" };
    expect(configured(capacity)).toEqual(failure);
    expect(await composed(capacity)).toEqual(failure);
  });

  it.each([1, 100_000])("境界の件数の上限を受け付ける: %s", (capacity) => {
    expect(configured(capacity).kind).toBe("Ok");
  });

  it("createOpenIdProvider に渡した件数の上限が働く", async () => {
    const provider = await composed(1);
    if (provider.kind === "Err") throw new Error(provider.value);
    const { handler } = provider.value;
    const open = () => handler(new Request(`${issuer}/authorize?${encoded(createAuthorization().parameters)}`), loopback);
    expect([(await open()).status, (await open()).status]).toEqual([200, 503]);
  });
});
