import { createHash, randomBytes, X509Certificate } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ClientName } from "../examples/typescript-op/config.ts";
import type { RegisteredClient } from "../examples/typescript-op/config.ts";
import { removeCredentials, writeCredentials } from "../examples/typescript-op/conformance/credentials-file.ts";
import { createConformanceProvider } from "../examples/typescript-op/conformance/provider.ts";
import type { ClientCredentials, ConformanceProvider } from "../examples/typescript-op/conformance/provider.ts";
import { conformanceIssuer, redirectUri } from "../examples/typescript-op/conformance/settings.ts";
import { createOpenIdProvider } from "../examples/typescript-op/demo.ts";
import type { User } from "../examples/typescript-op/demo.ts";
import { TransportSecurity } from "../examples/typescript-op/domain/response-protection.ts";
import { Password, Username } from "../examples/typescript-op/host/accounts.ts";
import { systemClock } from "../examples/typescript-op/host/clock.ts";
import { generateSigningKey } from "../examples/typescript-op/host/keys.ts";
import { systemRandom } from "../examples/typescript-op/host/random.ts";
import type { Handler } from "../examples/typescript-op/http/dispatch.ts";
import { createCertificate } from "../examples/typescript-op/server/certificate.ts";
import { createMemoryStore } from "../examples/typescript-op/store/memory.ts";
import { createMemoryThrottleStore } from "../examples/typescript-op/store/throttle.ts";
import { int, none, ValueSet } from "../generated/typescript/runtime.ts";
import { AccountId, ClientAuthentication, ClientRegistration, Scope } from "../generated/typescript/session.ts";
import { standardExterns } from "../generated/typescript/standard.ts";
import { createVisitor } from "./support/example-demo.ts";
import { formBody, jsonOf, loopback, textIn } from "./support/example-op.ts";

let directory = "";
let conformance: ConformanceProvider;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "saniwa-conformance-"));
  conformance = await createConformanceProvider({ clock: systemClock, random: systemRandom, reportError: (error) => { throw error; } });
});

afterAll(() => rm(directory, { recursive: true, force: true }));

const randomText = (): string => randomBytes(32).toString("base64url");

const authorize = async (provider: Handler, client: ClientCredentials, extra: Readonly<Record<string, string>> = {}) => {
  const visitor = createVisitor(
    { provider, client: async () => new Response("") },
    { provider: conformanceIssuer, client: new URL(redirectUri).origin },
  );
  const parameters = new URLSearchParams({
    client_id: client.id, redirect_uri: redirectUri, response_type: "code", scope: "openid", state: randomText(), nonce: randomText(), ...extra,
  });
  return { visitor, result: await visitor.visit(new URL(`${conformanceIssuer}/authorize?${parameters.toString()}`)) };
};

const codeFor = async (
  client: ClientCredentials,
  extra: Readonly<Record<string, string>> = {},
  target: { readonly handler: Handler; readonly user: User } = { handler: conformance.handler, user: conformance.credentials.user },
): Promise<string> => {
  const { username, password } = target.user;
  const { visitor, result: login } = await authorize(target.handler, client, extra);
  const answered = await visitor.submit(login, "login", { username, password: password.reveal() });
  const granted = answered.url.searchParams.has("code") ? answered : await visitor.submit(answered, "consent");
  const code = granted.url.searchParams.get("code");
  if (code === null) throw new Error("認可コードがありません");
  return code;
};

type Authentication = "client_secret_basic" | "client_secret_post";

const exchange = (
  client: ClientCredentials, authentication: Authentication, fields: Readonly<Record<string, string>>, handler: Handler = conformance.handler,
): Promise<Response> => {
  const secret = client.secret.reveal();
  const post = authentication === "client_secret_post";
  const init = formBody({
    grant_type: "authorization_code", redirect_uri: redirectUri, ...fields, ...(post ? { client_id: client.id, client_secret: secret } : {}),
  });
  const authorization = post ? {} : { authorization: `Basic ${Buffer.from(`${client.id}:${secret}`).toString("base64")}` };
  return handler(new Request(`${conformanceIssuer}/token`, { ...init, headers: { ...init.headers, ...authorization } }), loopback);
};

const clients = [
  ["basic", "client_secret_basic"],
  ["basic2", "client_secret_basic"],
  ["post", "client_secret_post"],
] as const;

const registered = ({ id, secret }: ClientCredentials, authenticationOf: typeof ClientAuthentication.SecretBasic): RegisteredClient => ({
  id,
  name: ClientName.from("client"),
  registration: ClientRegistration.of({
    applicationType: none(), redirectUris: ValueSet.of(redirectUri), authentication: authenticationOf(standardExterns.digestClientSecret(secret)),
    scopes: ValueSet.of(Scope.Openid),
  }),
});

const acrOf = async (response: Response): Promise<unknown> => {
  const [, payload = ""] = textIn(await jsonOf(response), "id_token").split(".");
  const claims: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  return typeof claims === "object" && claims !== null && "acr" in claims ? claims.acr : undefined;
};

describe("起動と同じ秒のログインの認証の水準", () => {
  const clock = () => int(1_800_000_000);
  const reportError = (error: unknown) => { throw error; };
  const configured = `${conformanceIssuer}/acr/password`;

  it("createConformanceProvider は、acr を返す", async () => {
    const provider = await createConformanceProvider({ clock, random: systemRandom, reportError });
    const client = provider.credentials.clients.basic;
    const code = await codeFor(client, {}, { handler: provider.handler, user: provider.credentials.user });
    expect(await acrOf(await exchange(client, "client_secret_basic", { code }, provider.handler))).toBe(configured);
  });

  it("createOpenIdProvider は、acr を返す", async () => {
    const { basic } = conformance.credentials.clients;
    const user = { id: AccountId.from("user-alice"), username: Username.from("alice"), password: Password.from("correct horse battery") };
    const provider = await createOpenIdProvider({
      issuer: conformanceIssuer,
      users: [user],
      clients: [registered(basic, ClientAuthentication.SecretBasic)],
      signingKey: await generateSigningKey(),
      openStore: createMemoryStore,
      openThrottleStore: createMemoryThrottleStore,
      clock,
      random: systemRandom,
      reportError,
      transportSecurity: TransportSecurity.NotSent,
    });
    if (provider.kind === "Err") throw new Error(provider.value);
    const verifier = randomText();
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const code = await codeFor(basic, { code_challenge: challenge, code_challenge_method: "S256" }, { handler: provider.value.handler, user });
    expect(await acrOf(await exchange(basic, "client_secret_basic", { code, code_verifier: verifier }, provider.value.handler))).toBe(configured);
  });
});

describe("適合試験用の OpenID Provider", () => {
  it.each(clients)("code_challenge なしで取得したコードを、トークンに交換できる: %s", async (name, authentication) => {
    const client = conformance.credentials.clients[name];
    const response = await exchange(client, authentication, { code: await codeFor(client) });
    const body = await jsonOf(response);
    expect([response.status, body.get("token_type"), typeof body.get("access_token"), typeof body.get("id_token")]).toEqual([200, "Bearer", "string", "string"]);
  });

  it.each([
    ["誤った code_verifier", { code_verifier: "a".repeat(43) }],
    ["code_verifier の欠落", {}],
  ])("code_challenge を送ったコードの交換を拒否する: %s", async (_name, fields: Readonly<Record<string, string>>) => {
    for (const [name, authentication] of clients) {
      const client = conformance.credentials.clients[name];
      const challenge = createHash("sha256").update(randomText()).digest("base64url");
      const code = await codeFor(client, { code_challenge: challenge, code_challenge_method: "S256" });
      const response = await exchange(client, authentication, { code, ...fields });
      expect([response.status, (await jsonOf(response)).get("error")]).toEqual([400, "invalid_grant"]);
    }
  });

  it("既定の OpenID Provider は、同じ種類のクライアントの code_challenge なしのリクエストを拒否する", async () => {
    const { basic, post } = conformance.credentials.clients;
    const provider = await createOpenIdProvider({
      issuer: conformanceIssuer,
      users: [],
      clients: [registered(basic, ClientAuthentication.SecretBasic), registered(post, ClientAuthentication.SecretPost)],
      signingKey: await generateSigningKey(),
      openStore: createMemoryStore,
      openThrottleStore: createMemoryThrottleStore,
      clock: systemClock,
      random: systemRandom,
      reportError: (error) => { throw error; },
      transportSecurity: TransportSecurity.NotSent,
    });
    if (provider.kind === "Err") throw new Error(provider.value);
    for (const client of [basic, post]) {
      const { result } = await authorize(provider.value.handler, client);
      expect([result.url.origin, result.url.searchParams.get("error"), result.url.searchParams.has("code")]).toEqual([new URL(redirectUri).origin, "invalid_request", false]);
    }
  });
});

describe("適合試験用の利用者のクレーム", () => {
  const everyScope = "openid profile email address phone";

  const claimsOf = async (scope: string) => {
    const client = conformance.credentials.clients.basic;
    const tokens = await jsonOf(await exchange(client, "client_secret_basic", { code: await codeFor(client, { scope }) }));
    const authorization = `Bearer ${textIn(tokens, "access_token")}`;
    const response = await conformance.handler(new Request(`${conformanceIssuer}/userinfo`, { headers: { authorization } }), loopback);
    expect(response.status).toBe(200);
    const [, payload = ""] = textIn(tokens, "id_token").split(".");
    const idToken = new Map(Object.entries(JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))));
    return { info: Object.fromEntries(await jsonOf(response)), idToken };
  };

  it("すべての scope を要求すると、UserInfo は sub と登録したすべてのクレームを返す", async () => {
    const { info, idToken } = await claimsOf(everyScope);
    expect(info).toStrictEqual({
      sub: idToken.get("sub"),
      name: "Conformance Example User",
      given_name: "Conformance",
      middle_name: "Example",
      family_name: "User",
      nickname: "Connie",
      preferred_username: "conformance",
      profile: "https://op-user.example.com/profile",
      picture: "https://op-user.example.com/picture.png",
      website: "https://op-user.example.com/",
      gender: "other",
      birthdate: "1990-01-01",
      zoneinfo: "Asia/Tokyo",
      locale: "en-US",
      updated_at: 1_767_225_600,
      email: "conformance@example.com",
      email_verified: true,
      phone_number: "+12025550100",
      phone_number_verified: true,
      address: {
        formatted: "100 Example Street, Example City, Example State 00000, US",
        street_address: "100 Example Street",
        locality: "Example City",
        region: "Example State",
        postal_code: "00000",
        country: "US",
      },
    });
  });

  it("UserInfo の値は null と空文字を含まず、クレームごとの JSON の型を持つ", async () => {
    const { info } = await claimsOf(everyScope);
    const { email_verified, phone_number_verified, updated_at, address } = info;
    expect(Object.values(info).filter((value) => value === null || value === "")).toEqual([]);
    expect([typeof email_verified, typeof phone_number_verified, typeof updated_at, typeof address, Array.isArray(address)])
      .toEqual(["boolean", "boolean", "number", "object", false]);
    const members = Object.values(Object(address));
    expect(members.length).toBeGreaterThan(0);
    expect(members.filter((member) => typeof member !== "string" || member === "")).toEqual([]);
  });

  it("Discovery の claims_supported は UserInfo のすべてのクレームを含み、どこにも現れない名前を持たない", async () => {
    const { info, idToken } = await claimsOf(everyScope);
    const metadata = await jsonOf(await conformance.handler(new Request(`${conformanceIssuer}/.well-known/openid-configuration`), loopback));
    const published = metadata.get("claims_supported");
    if (!Array.isArray(published)) throw new Error("claims_supported が配列ではありません");
    const returned = new Set([...Object.keys(info), ...idToken.keys()]);
    expect(published).toEqual(expect.arrayContaining(Object.keys(info)));
    expect(published.filter((name) => !returned.has(name))).toEqual([]);
  });

  it("scope が openid だけなら、UserInfo は sub だけを返す", async () => {
    const { info, idToken } = await claimsOf("openid");
    expect(info).toStrictEqual({ sub: idToken.get("sub") });
  });

  it("ID トークンに name と email を含めない", async () => {
    const { idToken } = await claimsOf(everyScope);
    expect([idToken.has("sub"), idToken.has("name"), idToken.has("email")]).toEqual([true, false, false]);
  });
});

describe("認証情報のファイル", () => {
  const modeOf = async (path: string): Promise<number> => (await stat(path)).mode & 0o777;

  it("所有者だけが読める権限で、クライアントと利用者の認証情報を保存する", async () => {
    const parent = join(directory, "written");
    const path = join(parent, "basic-op.json");
    await writeCredentials(path, conformance.credentials);
    const { user, clients: { basic, basic2, post } } = conformance.credentials;
    const clientOf = ({ id, secret }: ClientCredentials) => ({ client_id: id, client_secret: secret.reveal() });
    expect(JSON.parse(await readFile(path, "utf8"))).toStrictEqual({
      issuer: conformanceIssuer,
      clients: { basic: clientOf(basic), basic2: clientOf(basic2), post: clientOf(post) },
      user: { username: user.username, password: user.password.reveal() },
    });
    expect([await modeOf(parent), await modeOf(path), await readdir(parent)]).toEqual([0o700, 0o600, ["basic-op.json"]]);
  });

  it("既存のファイルを置き換え、削除する", async () => {
    const parent = join(directory, "replaced");
    const path = join(parent, "basic-op.json");
    await mkdir(parent);
    await writeFile(path, "old", { mode: 0o644 });
    await writeCredentials(path, conformance.credentials);
    expect(await readFile(path, "utf8")).not.toBe("old");
    expect([await modeOf(path), await readdir(parent)]).toEqual([0o600, ["basic-op.json"]]);
    await removeCredentials(path);
    await removeCredentials(path);
    expect(await readdir(parent)).toEqual([]);
  });

  it("置き換えに失敗した場合は、一時ファイルを残さない", async () => {
    const parent = join(directory, "failed");
    const path = join(parent, "basic-op.json");
    await mkdir(path, { recursive: true });
    await expect(writeCredentials(path, conformance.credentials)).rejects.toThrow();
    expect(await readdir(parent)).toEqual(["basic-op.json"]);
  });
});

describe("適合試験用の TLS の証明書", () => {
  const namesOf = async (...args: Parameters<typeof createCertificate>): Promise<string | undefined> => {
    const created = await createCertificate(...args);
    if (created.kind === "Err") throw new Error(created.value);
    return new X509Certificate(created.value.cert).subjectAltName;
  };

  it("指定したホスト名と 127.0.0.1 を対象にする", async () => {
    expect(await namesOf(directory, "openssl", ["localhost", "host.docker.internal"])).toBe("DNS:localhost, DNS:host.docker.internal, IP Address:127.0.0.1");
  });

  it("既定では、host.docker.internal を対象にしない", async () => {
    expect(await namesOf(directory)).toBe("DNS:localhost, IP Address:127.0.0.1");
  });
});
