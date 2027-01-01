import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createDemoClient, createOpenIdProvider } from "../examples/typescript-op/demo.ts";
import { Password, Username } from "../examples/typescript-op/host/accounts.ts";
import { signingKeyFrom } from "../examples/typescript-op/host/keys.ts";
import { systemRandom } from "../examples/typescript-op/host/random.ts";
import { createMemoryStore } from "../examples/typescript-op/store/memory.ts";
import type { OpenStore } from "../examples/typescript-op/store/memory.ts";
import { int, some } from "../generated/typescript/runtime.ts";
import { AccountId, ClientId, ClientSecret, IdTokenClaims, Nonce, ServerUri } from "../generated/typescript/session.ts";
import { clientOrigin, createVisitor, logIn, providerOrigin } from "./support/example-demo.ts";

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

  it.each([
    ["EC の鍵", ecKey.export({ format: "jwk" }), "NotRsa"],
    ["オブジェクトでない値", "key", "NotRsa"],
    ["2048 ビット未満の鍵", rsaJwk(1024), "ModulusTooShort"],
    ["公開鍵だけ", publicOnly, "Unusable"],
    ["別の鍵の法を持つ鍵", { ...privateJwk, n: rsaJwk().n }, "Unusable"],
    ["暗号化用の鍵", { ...privateJwk, use: "enc" }, "Unusable"],
    ["別のアルゴリズム用の鍵", { ...privateJwk, alg: "PS256" }, "Unusable"],
    ["署名を許可しない鍵", { ...privateJwk, key_ops: ["decrypt"] }, "Unusable"],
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
const user = { username: Username.from("alice"), password: Password.from("correct horse battery") };

describe("OpenID Provider とデモ用クライアントの組み立て", () => {
  it("渡した利用者、クライアント、署名の鍵、store を使用してログインを完了する", async () => {
    const errors: unknown[] = [];
    const reportError = (error: unknown) => errors.push(error);
    const providerStore = recording();
    const clientStore = recording();
    const signingKey = loaded(privateJwk);
    const client = createDemoClient({
      issuer: ServerUri.from(providerOrigin),
      clientOrigin: ServerUri.from(clientOrigin),
      secret: ClientSecret.from("s".repeat(43)),
      openStore: clientStore.openStore,
      reportError,
      ...environment,
    });
    const provider = await createOpenIdProvider({
      issuer: ServerUri.from(providerOrigin),
      users: [user],
      clients: [client.registration],
      signingKey,
      openStore: providerStore.openStore,
      reportError,
      ...environment,
    });
    if (provider.kind === "Err") throw new Error(provider.value);
    const { handler } = provider.value;

    const visitor = createVisitor({ provider: handler, client: client.connect(handler) });
    const result = await logIn({ credentials: { username: user.username, password: user.password.reveal() } }, visitor);
    const keys = await (await handler(new Request(`${providerOrigin}/jwks`))).json();

    expect(result.page.title).toBe("ログイン結果");
    expect(keys).toEqual({ keys: [signingKey.publicJwk] });
    expect(providerStore.states.length).toBeGreaterThan(0);
    expect(clientStore.states.length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  it("同じユーザー名の利用者が重複すると失敗を返す", async () => {
    const provider = await createOpenIdProvider({
      issuer: ServerUri.from(providerOrigin),
      users: [user, user],
      clients: [],
      signingKey: loaded(privateJwk),
      openStore: createMemoryStore,
      reportError: () => undefined,
      ...environment,
    });
    expect(provider).toEqual({ kind: "Err", value: "UsernameTaken" });
  });
});
