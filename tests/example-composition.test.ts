import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { RegisteredClient } from "../examples/typescript-op/config.ts";
import { createDemoClient, createOpenIdProvider } from "../examples/typescript-op/demo.ts";
import type { User } from "../examples/typescript-op/demo.ts";
import { TransportSecurity } from "../examples/typescript-op/domain/response-protection.ts";
import { Password, Username } from "../examples/typescript-op/host/accounts.ts";
import { signingKeyFrom } from "../examples/typescript-op/host/keys.ts";
import { systemRandom } from "../examples/typescript-op/host/random.ts";
import { createMemoryStore } from "../examples/typescript-op/store/memory.ts";
import type { OpenStore } from "../examples/typescript-op/store/memory.ts";
import { createMemoryThrottleStore } from "../examples/typescript-op/store/throttle.ts";
import type { OpenThrottleStore } from "../examples/typescript-op/store/throttle.ts";
import { int, none, some } from "../generated/typescript/runtime.ts";
import { AccountId, ClientId, ClientSecret, IdTokenClaims, Nonce, ServerUri } from "../generated/typescript/session.ts";
import { claimsIn, clientOrigin, createVisitor, logIn, providerOrigin } from "./support/example-demo.ts";
import { createAuthorization, loopback, pageOf } from "./support/example-op.ts";
import { observeThrottleStore } from "./support/throttle-store.ts";

const rsaJwk = (modulusLength = 2048) => generateKeyPairSync("rsa", { modulusLength }).privateKey.export({ format: "jwk" });

const privateJwk = rsaJwk();

const loaded = (jwk: unknown) => {
  const key = signingKeyFrom(jwk);
  if (key.kind === "Err") throw new Error(key.value);
  return key.value;
};

describe("署名の鍵の読み込み", () => {
  it("秘密鍵の JWK から、署名と id_token_hint の読み取りに使える鍵を組み立てる", () => {
    const key = loaded(JSON.parse(JSON.stringify(privateJwk)));
    const now = int(1_800_000_000);
    const issuer = ServerUri.from(providerOrigin);
    const token = key.signIdToken(IdTokenClaims.of({
      issuer,
      subject: AccountId.from("subject"),
      audience: ClientId.from("demo-client"),
      expiresAt: now,
      issuedAt: now,
      authTime: now,
      nonce: some(Nonce.from("nonce")),
      acr: none(),
    }));

    expect(key.readIdTokenHint(token, issuer)).toEqual({ kind: "Ok", value: "subject" });
    expect(key.publicJwk.n).toBe(privateJwk.n);
    expect(Object.keys(key.publicJwk).sort()).toEqual(["alg", "e", "kid", "kty", "n", "use"]);
  });

  it("同じ鍵からは同じ kid になり、別の鍵からは別の kid になる", () => {
    const { kid } = loaded(privateJwk).publicJwk;
    expect(loaded({ ...privateJwk, use: "sig", alg: "RS256", key_ops: ["sign"], kid: "other" }).publicJwk.kid).toBe(kid);
    expect(loaded(rsaJwk()).publicJwk.kid).not.toBe(kid);
  });

  const { privateKey: ecKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const { d: _d, p: _p, q: _q, dp: _dp, dq: _dq, qi: _qi, ...publicOnly } = privateJwk;
  const integerOf = (text = "") => BigInt(`0x${Buffer.from(text, "base64url").toString("hex")}`);
  const base64urlOf = (value: bigint) => {
    const hex = value.toString(16);
    return Buffer.from(hex.padStart(hex.length + (hex.length % 2), "0"), "hex").toString("base64url");
  };
  const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? a : gcd(b, a % b));
  const [pOrder, qOrder] = [integerOf(privateJwk.p) - 1n, integerOf(privateJwk.q) - 1n];
  const lambda = (pOrder / gcd(pOrder, qOrder)) * qOrder;
  const smallExponentJwk = generateKeyPairSync("rsa", { modulusLength: 2048, publicExponent: 3 }).privateKey.export({ format: "jwk" });

  it.each([
    ["EC の鍵", ecKey.export({ format: "jwk" }), "NotRsa"],
    ["オブジェクトでない値", "key", "NotRsa"],
    ["2048 ビット未満の鍵", rsaJwk(1024), "ModulusTooShort"],
    ["公開鍵だけ", publicOnly, "Unusable"],
    ["別の鍵の法を持つ鍵", { ...privateJwk, n: rsaJwk().n }, "Unusable"],
    ["暗号化用の鍵", { ...privateJwk, use: "enc" }, "Unusable"],
    ["別のアルゴリズム用の鍵", { ...privateJwk, alg: "PS256" }, "Unusable"],
    ["署名を許可しない鍵", { ...privateJwk, key_ops: ["decrypt"] }, "Unusable"],
    ["公開指数と秘密指数が 1 の鍵", { ...privateJwk, e: "AQ", d: "AQ", dp: "AQ", dq: "AQ" }, "PublicExponentOutOfRange"],
    ["公開指数が 3 の鍵", smallExponentJwk, "PublicExponentOutOfRange"],
    ["公開指数が λ(n)+1、秘密指数が 1 の鍵", { ...privateJwk, e: base64urlOf(lambda + 1n), d: "AQ", dp: "AQ", dq: "AQ" }, "PublicExponentOutOfRange"],
  ])("署名に使用できない値は失敗を返す: %s", (_label, jwk, failure) => {
    expect(signingKeyFrom(jwk)).toEqual({ kind: "Err", value: failure });
  });
});

const recording = () => {
  const states: unknown[] = [];
  const openStore: OpenStore = (initial, refresh) => {
    const store = createMemoryStore(initial, refresh);
    return {
      read: store.read,
      transact: (run) => store.transact((state) => {
        const step = run(state);
        states.push(step.state);
        return step;
      }),
    };
  };
  return { states, openStore };
};

const environment = { clock: () => int(1_800_000_000), random: systemRandom };
const user = { id: AccountId.from("user-alice"), username: Username.from("alice"), password: Password.from("correct horse battery") };

const compose = async (openProviderStore: OpenStore, openClientStore: OpenStore, openThrottleStore: OpenThrottleStore = createMemoryThrottleStore) => {
  const errors: unknown[] = [];
  const reportError = (error: unknown) => errors.push(error);
  const signingKey = loaded(privateJwk);
  const client = createDemoClient({
    issuer: ServerUri.from(providerOrigin),
    clientOrigin: ServerUri.from(clientOrigin),
    secret: ClientSecret.from("s".repeat(43)),
    openStore: openClientStore,
    reportError,
    ...environment,
  });
  const provider = await createOpenIdProvider({
    issuer: ServerUri.from(providerOrigin),
    users: [user],
    clients: [client.registration],
    signingKey,
    openStore: openProviderStore,
    openThrottleStore,
    reportError,
    transportSecurity: TransportSecurity.NotSent,
    ...environment,
  });
  if (provider.kind === "Err") throw new Error(provider.value);
  const handler = (request: Request) => provider.value.handler(request, loopback);
  return { errors, signingKey, handler, client };
};

const signIn = async (openProviderStore: OpenStore, openClientStore: OpenStore, openThrottleStore?: OpenThrottleStore) => {
  const { errors, signingKey, handler, client } = await compose(openProviderStore, openClientStore, openThrottleStore);
  const visitor = createVisitor({ provider: handler, client: client.connect(handler) });
  const result = await logIn({ credentials: { username: user.username, password: user.password.reveal() } }, visitor);
  return { errors, signingKey, handler, result };
};

const provide = (users: readonly User[], clients: readonly RegisteredClient[] = []) => createOpenIdProvider({
  issuer: ServerUri.from(providerOrigin),
  users,
  clients,
  signingKey: loaded(privateJwk),
  openStore: createMemoryStore,
  openThrottleStore: createMemoryThrottleStore,
  reportError: () => undefined,
  transportSecurity: TransportSecurity.NotSent,
  ...environment,
});

describe("OpenID Provider とデモ用クライアントの組み立て", () => {
  it("渡した利用者、クライアント、署名の鍵、store を使用してログインを完了する", async () => {
    const providerStore = recording();
    const clientStore = recording();
    const throttleStore = observeThrottleStore();
    const { errors, signingKey, handler, result } = await signIn(providerStore.openStore, clientStore.openStore, () => throttleStore.store);
    const keys = await (await handler(new Request(`${providerOrigin}/jwks`))).json();

    expect(result.page.title).toBe("ログイン結果");
    expect(keys).toEqual({ keys: [signingKey.publicJwk] });
    expect(providerStore.states.length).toBeGreaterThan(0);
    expect(clientStore.states.length).toBeGreaterThan(0);
    expect(throttleStore.transacted().length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  it("同じユーザー名の利用者が重複すると失敗を返す", async () => {
    expect(await provide([user, user])).toEqual({ kind: "Err", value: "UsernameTaken" });
  });

  it("同じ id の利用者が重複すると失敗を返す", async () => {
    const users = [user, { ...user, username: Username.from("bob") }];
    expect(await provide(users)).toEqual({ kind: "Err", value: "IdentifierTaken" });
  });

  it("渡した id が 255 文字の ASCII なら、組み立てに成功する", async () => {
    const provider = await provide([{ ...user, id: AccountId.from("a".repeat(255)) }]);
    expect(provider.kind).toBe("Ok");
  });

  it.each([
    ["256 文字", "a".repeat(256)],
    ["ASCII 以外の文字", "利用者"],
  ])("渡した id が sub の制限に合わなければ失敗を返す: %s", async (_label, id) => {
    const provider = await provide([{ ...user, id: AccountId.from(id) }]);
    expect(provider).toEqual({ kind: "Err", value: "IdentifierNotAllowed" });
  });

  it("同じ id のクライアントが重複すると失敗を返す", async () => {
    const { registration } = createDemoClient({
      issuer: ServerUri.from(providerOrigin),
      clientOrigin: ServerUri.from(clientOrigin),
      secret: ClientSecret.from("s".repeat(43)),
      openStore: createMemoryStore,
      reportError: () => undefined,
      ...environment,
    });
    expect(await provide([user], [registration, registration])).toEqual({ kind: "Err", value: "ClientIdentifierTaken" });
  });

  it("同じ利用者で組み立て直しても、渡した id を sub としてログインを完了する", async () => {
    const first = await signIn(createMemoryStore, createMemoryStore);
    const second = await signIn(createMemoryStore, createMemoryStore);

    expect([first, second].map(({ result }) => claimsIn(result).get("sub"))).toEqual([user.id, user.id]);
    expect([...first.errors, ...second.errors]).toEqual([]);
  });
});

const hintFor = (subject: AccountId) => {
  const now = environment.clock();
  return loaded(privateJwk).signIdToken(IdTokenClaims.of({
    issuer: ServerUri.from(providerOrigin),
    subject,
    audience: ClientId.from("demo-client"),
    expiresAt: now,
    issuedAt: now,
    authTime: now,
    nonce: none<Nonce>(),
    acr: none(),
  }));
};

const authorizationUrl = (overrides: Readonly<Record<string, string>>): URL => {
  const { parameters } = createAuthorization("demo-client", { redirect_uri: `${clientOrigin}/callback`, ...overrides });
  return new URL(`/authorize?${new URLSearchParams(parameters).toString()}`, providerOrigin);
};

const authorize = async (overrides: Readonly<Record<string, string>>) => {
  const { errors, handler } = await compose(createMemoryStore, createMemoryStore);
  const response = await handler(new Request(authorizationUrl(overrides)));
  const location = response.headers.get("location");
  const error = location === null ? null : new URL(location).searchParams.get("error");
  const { title, body } = await pageOf(response);
  return { response: { status: response.status, error, title, errors }, body: body.replace(/interaction\/[\w-]{22}\//gu, "interaction/rid/") };
};

const unregisteredHint = () => ({ id_token_hint: hintFor(AccountId.from("user-removed")) });
const loginPage = { status: 200, error: null, title: "ログイン", errors: [] };

describe("id_token_hint の利用者の確認", () => {
  it("登録の無い利用者のヒントで prompt=none なら、login_required を返す", async () => {
    const { response } = await authorize({ prompt: "none", ...unregisteredHint() });
    expect(response).toEqual({ status: 303, error: "login_required", title: "", errors: [] });
  });

  it("登録の無い利用者のヒントなら、ヒントが無いときと同じログイン画面を返す", async () => {
    const hinted = await authorize(unregisteredHint());
    const plain = await authorize({});

    expect(hinted.response).toEqual(loginPage);
    expect(hinted.body).toBe(plain.body);
    expect(hinted.body).not.toContain("user-removed");
  });

  it("登録の無い利用者のヒントで別の利用者がログインすると、コードを発行せず login_required を返す", async () => {
    const { errors, handler, client } = await compose(createMemoryStore, createMemoryStore);
    const visitor = createVisitor({ provider: handler, client: client.connect(handler) });
    const login = await visitor.visit(authorizationUrl(unregisteredHint()));
    const { redirects } = await visitor.submit(login, "login", { username: user.username, password: user.password.reveal() });
    const parameters = redirects[0]?.searchParams;

    expect([parameters?.get("error"), parameters?.has("code")]).toEqual(["login_required", false]);
    expect(errors).toEqual([]);
  });

  it.each([
    ["login", "ログイン"],
    ["create", "アカウント登録"],
    ["select_account", "ログイン"],
  ])("登録の無い利用者のヒントでも、画面を返す: prompt=%s", async (prompt, title) => {
    const { response } = await authorize({ prompt, ...unregisteredHint() });
    expect(response).toEqual({ ...loginPage, title });
  });

  it("登録済みの利用者のヒントなら、ログイン画面を返す", async () => {
    const { response } = await authorize({ id_token_hint: hintFor(user.id) });
    expect(response).toEqual(loginPage);
  });
});
