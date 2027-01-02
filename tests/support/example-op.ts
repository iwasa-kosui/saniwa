import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";
import { ClientName, createProviderConfig } from "../../examples/typescript-op/config.ts";
import type { LoginThrottleSettings, RegisteredClient } from "../../examples/typescript-op/config.ts";
import { RequestSource } from "../../examples/typescript-op/domain/request-source.ts";
import { TransportSecurity } from "../../examples/typescript-op/domain/response-protection.ts";
import { createBrowserOperations } from "../../examples/typescript-op/execution/browser.ts";
import { ProviderState } from "../../examples/typescript-op/execution/state.ts";
import { createSweep } from "../../examples/typescript-op/execution/sweep.ts";
import { createHandler } from "../../examples/typescript-op/handler.ts";
import { Account, AccountDirectory, Password, Username } from "../../examples/typescript-op/host/accounts.ts";
import type { AccountAttributes } from "../../examples/typescript-op/host/accounts.ts";
import { generateSigningKey } from "../../examples/typescript-op/host/keys.ts";
import { hashPassword } from "../../examples/typescript-op/host/passwords.ts";
import { createIssuance, systemRandom } from "../../examples/typescript-op/host/random.ts";
import { createMemoryStore } from "../../examples/typescript-op/store/memory.ts";
import { int, none, some, ValueSet } from "../../generated/typescript/runtime.ts";
import {
  BrowserSecret, ClientAuthentication, ClientId, ClientRegistration, ClientSecret, OpSettings, PkceRequirement, RedirectUri, RequestId, RequestSecret, Scope, ServerUri,
} from "../../generated/typescript/session.ts";
import { standardExterns } from "../../generated/typescript/standard.ts";
import { observeThrottleStore } from "./throttle-store.ts";

export const issuer = "https://op.test";
export const callback = "https://client.test/callback?from=op";
export const clientName = `<img src=x onerror="alert('1')"> & Co`;

const randomText = (): string => randomBytes(32).toString("base64url");
export const credentials = { basic: randomText(), post: randomText() };
const digestOf = (text: string) => standardExterns.digestClientSecret(ClientSecret.from(text));

const everyScope = ValueSet.of(Scope.Openid, Scope.Profile, Scope.Email, Scope.Address, Scope.Phone);

const clientOf = (id: string, authentication: ClientAuthentication, scopes = everyScope): RegisteredClient => ({
  id: ClientId.from(id),
  name: ClientName.from(clientName),
  registration: ClientRegistration.of({ applicationType: none(), redirectUris: ValueSet.of(RedirectUri.from(callback)), authentication, scopes }),
});

const signingKey = await generateSigningKey();
const startedAt = 1_800_000_000;
const configWith = (loginThrottle?: LoginThrottleSettings, requestCapacity?: number, satisfiedByLoginsAfter: number = startedAt - 1) => {
  const created = createProviderConfig(ServerUri.from(issuer), [
    clientOf("basic", ClientAuthentication.SecretBasic(digestOf(credentials.basic))),
    clientOf("post", ClientAuthentication.SecretPost(digestOf(credentials.post))),
    clientOf("public", ClientAuthentication.NoAuthentication),
    clientOf("openid-only", ClientAuthentication.NoAuthentication, ValueSet.of(Scope.Openid)),
  ], TransportSecurity.NotSent, int(satisfiedByLoginsAfter), loginThrottle, requestCapacity);
  if (created.kind === "Err") throw new Error(created.value);
  return created.value;
};
const config = configWith();

export const loopback = RequestSource.from("127.0.0.1");

export const password = "correct horse battery";
const issuance = createIssuance(systemRandom);

const storedPassword = await hashPassword(Password.from(password), issuance.salt());

const directoryOf = (usernames: readonly string[], attributes?: AccountAttributes): AccountDirectory =>
  usernames.reduce((directory, username) => {
    const registered = AccountDirectory.register(directory, Account.of(issuance.accountId(), Username.from(username), storedPassword, attributes));
    if (registered.kind === "Err") throw new Error(registered.value);
    return registered.value;
  }, AccountDirectory.empty());

export const createProvider = (
  usernames: readonly string[] = [], pkce: PkceRequirement = PkceRequirement.AllClients, loginThrottle?: LoginThrottleSettings, requestCapacity?: number,
  attributes?: AccountAttributes,
  satisfiedByLoginsAfter?: number,
) => {
  let now = startedAt;
  const errors: unknown[] = [];
  const store = createMemoryStore(
    ProviderState.initial(OpSettings.of({ pkce }), directoryOf(usernames, attributes), int(now)),
    (state) => ProviderState.at(state, int(now)),
  );
  const providerConfig = loginThrottle === undefined && requestCapacity === undefined && satisfiedByLoginsAfter === undefined
    ? config
    : configWith(loginThrottle, requestCapacity, satisfiedByLoginsAfter);
  const throttle = observeThrottleStore();
  const clock = () => int(now);
  const handle = createHandler({
    config: providerConfig, store, throttleStore: throttle.store, signingKey, clock, random: systemRandom, reportError: (error) => errors.push(error),
  });
  return {
    handler: (request: Request, source: RequestSource = loopback) => handle(request, source),
    throttle,
    errors,
    store,
    state: () => store.read((state) => state),
    advance: (seconds: number) => { now += seconds; },
    sweep: (limit?: number) => createSweep(providerConfig, store, throttle.store, clock, limit)(),
  };
};

export type Provider = ReturnType<typeof createProvider>;

const unescape = (text: string): string =>
  text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&");

const attributeOf = (tag: string, name: string): string | undefined => {
  const value = new RegExp(`\\s${name}="([^"]*)"`, "u").exec(tag)?.[1];
  return value === undefined ? undefined : unescape(value);
};

type Form = { readonly action: string; readonly fields: Readonly<Record<string, string>>; readonly buttons: readonly { readonly label: string; readonly value: string }[] };

export type Page = {
  readonly status: number;
  readonly headers: Headers;
  readonly body: string;
  readonly title: string;
  readonly notice: string | undefined;
  readonly form: (operation: string) => Form;
};

export const pageOf = async (response: Response): Promise<Page> => {
  const body = await response.text();
  const forms = [...body.matchAll(/<form method="post" action="([^"]*)">([\s\S]*?)<\/form>/gu)].map(([, action = "", content = ""]): Form => ({
    action,
    fields: Object.fromEntries([...content.matchAll(/<input[^>]*>/gu)].map(([tag]) => [attributeOf(tag, "name") ?? "", attributeOf(tag, "value") ?? ""])),
    buttons: [...content.matchAll(/(<button[^>]*>)([^<]*)<\/button>/gu)].map(([, tag = "", label = ""]) => ({ label: unescape(label), value: attributeOf(tag, "value") ?? "" })),
  }));
  return {
    status: response.status,
    headers: response.headers,
    body,
    title: /<h1>([^<]*)<\/h1>/u.exec(body)?.[1] ?? "",
    notice: /<p class="notice" role="alert">([^<]*)<\/p>/u.exec(body)?.[1],
    form: (operation) => {
      const found = forms.find(({ action }) => action.endsWith(`/${operation}`));
      if (found === undefined) throw new Error(`${operation} のフォームがありません`);
      return found;
    },
  };
};

export const formBody = (fields: Readonly<Record<string, string>>): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(fields).toString(),
});

export const createBrowser = (provider: Pick<Provider, "handler">, given: ReadonlyMap<string, string> = new Map(), source: RequestSource = loopback) => {
  const cookies = new Map(given);
  const send = async (path: string, init: RequestInit = {}, initiator: string = issuer): Promise<Response> => {
    const headers = new Headers(init.headers);
    const laxCookiesSent = new URL(initiator).origin === issuer || (init.method ?? "GET") === "GET";
    if (cookies.size > 0 && laxCookiesSent) headers.set("cookie", [...cookies].map(([name, value]) => `${name}=${value}`).join("; "));
    const response = await provider.handler(new Request(new URL(path, issuer), { ...init, headers }), source);
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = "", ...attributes] = cookie.split("; ");
      if (!attributes.includes("SameSite=Lax")) throw new Error("SameSite=Lax の Cookie ではありません");
      const separator = pair.indexOf("=");
      if (attributes.includes("Max-Age=0")) cookies.delete(pair.slice(0, separator));
      else cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
    return response;
  };
  return {
    cookies,
    send,
    openByPost: async (parameters: string, initiator: string): Promise<Response> => {
      const response = await send("/authorize", { ...formBody({}), body: parameters }, initiator);
      const location = response.headers.get("location");
      return location !== null && new URL(location).origin === issuer ? send(location, {}, initiator) : response;
    },
    open: (parameters: Readonly<Record<string, string>>) => send(`/authorize?${new URLSearchParams(parameters).toString()}`),
    submit: (page: Page, operation: string, fields: Readonly<Record<string, string>> = {}, origin: string | undefined = issuer) => {
      const form = page.form(operation);
      const init = formBody({ ...form.fields, ...fields });
      return send(form.action, { ...init, headers: { ...init.headers, ...(origin === undefined ? {} : { origin }) } });
    },
  };
};

export type Browser = ReturnType<typeof createBrowser>;

export const loginCookieName = "__Host-saniwa-login";

export const createAuthorization = (client = "public", overrides: Readonly<Record<string, string>> = {}) => {
  const verifier = randomText();
  const nonce = randomText();
  const state = randomText();
  return {
    verifier,
    nonce,
    state,
    parameters: {
      client_id: client,
      redirect_uri: callback,
      response_type: "code",
      scope: "openid profile",
      state,
      nonce,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
      ...overrides,
    },
  };
};

export type Authorization = ReturnType<typeof createAuthorization>;

export const locationOf = (response: Response): URL => {
  const location = response.headers.get("location");
  if (location === null) throw new Error("Location がありません");
  return new URL(location);
};

export const codeOf = (response: Response): string => {
  const code = locationOf(response).searchParams.get("code");
  if (code === null) throw new Error("認可コードがありません");
  return code;
};

export const exchange = (provider: Provider, fields: Readonly<Record<string, string>>, headers: Readonly<Record<string, string>> = {}): Promise<Response> => {
  const init = formBody({ grant_type: "authorization_code", redirect_uri: callback, ...fields });
  return provider.handler(new Request(`${issuer}/token`, { ...init, headers: { ...init.headers, ...headers } }));
};

const membersOf = (value: unknown): ReadonlyMap<string, unknown> =>
  new Map<string, unknown>(typeof value === "object" && value !== null ? Object.entries(value) : []);

export const jsonOf = async (response: Response): Promise<ReadonlyMap<string, unknown>> => membersOf(await response.json());

export const textIn = (values: ReadonlyMap<string, unknown>, name: string): string => {
  const value = values.get(name);
  if (typeof value !== "string") throw new Error(`${name} が文字列ではありません`);
  return value;
};

const decoded = (part: string): ReadonlyMap<string, unknown> => membersOf(JSON.parse(Buffer.from(part, "base64url").toString("utf8")));

export const verifiedClaims = async (provider: Provider, idToken: string): Promise<ReadonlyMap<string, unknown>> => {
  const [header = "", payload = "", signature = ""] = idToken.split(".");
  const { alg, kid } = Object.fromEntries(decoded(header));
  const keys = (await jsonOf(await provider.handler(new Request(`${issuer}/jwks`)))).get("keys");
  const key: unknown = Array.isArray(keys) ? keys.find((candidate: unknown) => membersOf(candidate).get("kid") === kid) : undefined;
  if (alg !== "RS256" || typeof key !== "object" || key === null) throw new Error("署名の鍵がありません");
  const publicKey = createPublicKey({ key: { ...key }, format: "jwk" });
  if (!verify("RSA-SHA256", Buffer.from(`${header}.${payload}`), publicKey, Buffer.from(signature, "base64url"))) throw new Error("署名が正しくありません");
  return decoded(payload);
};

export const userInfo = (provider: Provider, accessToken: string): Promise<Response> =>
  provider.handler(new Request(`${issuer}/userinfo`, { headers: { authorization: `Bearer ${accessToken}` } }));

export const authorizeWithLogin = async (browser: Browser, authorization: Authorization, username: string): Promise<Response> => {
  const login = await pageOf(await browser.open(authorization.parameters));
  const consent = await pageOf(await browser.submit(login, "login", { username, password }));
  return browser.submit(consent, "consent");
};

export const createRepeatedLogin = (provider: Provider, page: Page, requestCookieValue: string, username: string) => {
  const { rules } = config;
  const browserSecret = BrowserSecret.from(randomText());
  const operations = createBrowserOperations(rules, provider.store, { ...issuance, browserSecret: () => browserSecret }, config.requestCapacity);
  const account = AccountDirectory.find(provider.state().directory, Username.from(username));
  if (account.kind === "None") throw new Error("アカウントがありません");
  const action = {
    rid: RequestId.from(page.form("login").action.split("/")[2]),
    actor: rules.browserIdOf(issuance.browserSecret()),
    presented: some(rules.requestBindingOf(RequestSecret.from(requestCookieValue))),
  };
  return { cookie: browserSecret.reveal(), login: () => operations.login(action, account.value.id) };
};
