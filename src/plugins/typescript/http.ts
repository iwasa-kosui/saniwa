// OpenID Provider の HTTP のエンドポイント。フレームワークに依存しない。
// 応答の状態コード、エラーコード、ヘッダーの値は生成した規則が決め、ここではリクエストの読み取りと、応答の書き出しだけを行う
import type { Signer } from "./jose.ts";
import * as $ from "../../../generated/typescript/runtime.ts";
import * as s from "../../../generated/typescript/session.ts";
import { createProvider } from "../../../generated/typescript/standard.ts";
import type { Plugins } from "../../../generated/typescript/standard.ts";

export type HttpRequest = {
  readonly method: string;
  /** リクエストターゲット。パスとクエリ */
  readonly target: string;
  /** 名前は小文字とする */
  readonly headers: Readonly<Record<string, string | undefined>>;
  readonly body: string;
};
export type HttpResponse = { readonly status: number; readonly headers: readonly (readonly [name: string, value: string])[]; readonly body: string };

/** 利用者に求める操作。画面は host が作る */
export type Interaction = { readonly requestId: s.RequestId; readonly operation: s.Operation; readonly request: s.AuthRequest };

export type Host = {
  /**
   * 操作の画面を返す。画面から操作の結果を受け取ったら、login などの操作を呼ぶ。
   * 画面のフォームには、CSRF を防ぐ値を host が付ける
   */
  readonly interact: (interaction: Interaction) => Promise<HttpResponse>;
  /**
   * UserInfo で返すクレームの値を渡す。names は、利用者が同意した範囲のクレームである。ほかの名前の値は、渡しても返さない。
   * 値の無いクレームは省く。アカウントがもう無ければ undefined を返す。アクセストークンは使えなくなる
   */
  readonly claims: (account: s.AccountId, names: $.ValueSet<s.ClaimName>) => Promise<Readonly<Record<string, unknown>> | undefined>;
  /** リダイレクトできない失敗の画面。省略すれば、文字だけの応答を返す */
  readonly showError?: (page: s.ErrorPage) => HttpResponse;
  /** 予期しない失敗の記録。利用者には理由を返さない */
  readonly onError?: (error: unknown) => void;
};

export type OpenIdProviderOptions = { readonly plugins: Plugins; readonly config: s.Config; readonly signer: Signer; readonly host: Host };

/** 画面での操作の結果。Refused のとき、状態は変わらない */
export type Acted = { readonly kind: "Responded"; readonly response: HttpResponse } | { readonly kind: "Refused"; readonly reason: s.Refusal | "UnknownRequest" };

/** 新しい client_secret。secret は、クライアントに1回だけ渡す。登録には digest を使う */
export const createClientSecret = (plugins: Pick<Plugins, "externs" | "newId">): { readonly secret: s.ClientSecret; readonly digest: s.SecretDigest } => {
  const secret = s.ClientSecret.from(plugins.newId());
  return { secret, digest: plugins.externs.digestClientSecret(secret) };
};

const browserCookie = "__Host-op_browser";
const maxAgeLimit = 86_400;
const formType = /^application\/x-www-form-urlencoded *(?:;|$)/iu;

const text = (status: number, body: string, headers: HttpResponse["headers"] = []): HttpResponse => ({ status, headers: [["Content-Type", "text/plain; charset=utf-8"], ...headers], body });
const json = (status: number, value: unknown, headers: HttpResponse["headers"] = []): HttpResponse => ({ status, headers: [["Content-Type", "application/json"], ...headers], body: JSON.stringify(value) });
const notAllowed = (allow: string): HttpResponse => text(405, "Method Not Allowed", [["Allow", allow]]);

const formDecode = (encoded: string): string | undefined => {
  try {
    return decodeURIComponent(encoded.replaceAll("+", " "));
  } catch {
    return undefined;
  }
};

type Parser<T> = { readonly parse: (input: unknown) => $.Result<T, unknown> };

/** パラメーターの読み取り。重複と、読めない値を記録する */
const formOf = (encoded: string) => {
  const values = new Map<string, readonly (string | undefined)[]>();
  let malformed = false;
  for (const part of encoded.split("&")) {
    if (part === "") continue;
    const at = part.indexOf("=");
    const name = formDecode(at < 0 ? part : part.slice(0, at));
    const value = formDecode(at < 0 ? "" : part.slice(at + 1));
    if (name === undefined || value === undefined || values.has(name)) malformed = true;
    if (name !== undefined) values.set(name, [...(values.get(name) ?? []), value]);
  }
  // 値の無いパラメーターは、無いものとして扱う。重複したパラメーターは、どの値も使わない
  const raw = (name: string): string | undefined => {
    const found = values.get(name) ?? [];
    return found.length === 1 && found[0] !== "" ? found[0] : undefined;
  };
  const read = <T>(name: string, type: Parser<T>): $.Option<T> => {
    const value = raw(name);
    if (value === undefined) return $.none<T>();
    const parsed = type.parse(value);
    if (parsed.kind === "Ok") return $.some(parsed.value);
    malformed = true;
    return $.none<T>();
  };
  return {
    raw,
    read,
    has: (name: string): boolean => values.has(name),
    /** 空文字列が「無い」を表す型を読む */
    readOrEmpty: <T>(name: string, type: Parser<T> & { readonly from: (input: unknown) => T }): T => {
      const found = read(name, type);
      return found.kind === "Some" ? found.value : type.from("");
    },
    reject: (): void => void (malformed = true),
    malformed: (): boolean => malformed,
  };
};
type Form = ReturnType<typeof formOf>;

type ClientInput = { readonly client: $.Option<s.ClientId>; readonly credentials: s.ClientCredentials };
const unknownClient: ClientInput = { client: $.none(), credentials: s.ClientCredentials.NoCredentials };

// RFC 6749 Section 2.3.1: client_id と client_secret を form の符号化で符号化してから、Basic の値にする
const basicClientOf = (header: string): ClientInput => {
  const encoded = /^basic +([A-Za-z0-9+/]+={0,2})$/iu.exec(header)?.[1];
  if (encoded === undefined) return unknownClient;
  const decoded = Buffer.from(encoded, "base64").toString("latin1");
  const colon = decoded.indexOf(":");
  if (colon < 0) return unknownClient;
  const [id, secret] = [s.ClientId.parse(formDecode(decoded.slice(0, colon))), s.ClientSecret.parse(formDecode(decoded.slice(colon + 1)))];
  return id.kind === "Ok" && secret.kind === "Ok" ? { client: $.some(id.value), credentials: s.ClientCredentials.BasicCredentials(secret.value) } : unknownClient;
};

const clientOf = (authorization: string | undefined, form: Form): ClientInput => {
  const id = form.read("client_id", s.ClientId);
  const given = form.raw("client_secret");
  const parsed = s.ClientSecret.parse(given);
  // 形式に合わない client_secret は、誤った client_secret と同じに扱う
  if (authorization === undefined && given !== undefined && parsed.kind === "Err") return unknownClient;
  const secret: $.Option<s.ClientSecret> = parsed.kind === "Ok" ? $.some(parsed.value) : $.none();
  if (authorization === undefined) return { client: id, credentials: secret.kind === "Some" ? s.ClientCredentials.PostCredentials(secret.value) : s.ClientCredentials.NoCredentials };
  const basic = basicClientOf(authorization);
  if (given !== undefined || (id.kind === "Some" && basic.client.kind === "Some" && id.value !== basic.client.value)) form.reject();
  return basic;
};

const withParameters = (uri: string, parameters: readonly (readonly [string, string])[]): string => {
  const added = new URLSearchParams(parameters.map(([k, v]) => [k, v])).toString();
  if (!uri.includes("?")) return `${uri}?${added}`;
  return /[?&]$/u.test(uri) ? `${uri}${added}` : `${uri}&${added}`;
};

const redirectResponse = (redirect: s.AuthorizationRedirect): HttpResponse => {
  const { result, clientState, issuer, destination, status } = redirect;
  const parameters: readonly (readonly [string, string])[] = [
    result.kind === "CodeIssued" ? ["code", result.value.reveal()] : ["error", result.value],
    ...(clientState.kind === "Some" ? [["state", clientState.value] as const] : []),
    ["iss", issuer],
  ];
  return {
    status,
    headers: [["Location", withParameters(destination, parameters)], ["Cache-Control", s.noStore], ["Referrer-Policy", "no-referrer"]],
    body: "",
  };
};

const metadataOf = (m: s.ProviderMetadata): Readonly<Record<string, unknown>> => {
  const list = (values: Iterable<string>): readonly string[] => [...values].sort();
  return {
    issuer: m.issuer,
    authorization_endpoint: m.authorizationEndpoint,
    token_endpoint: m.tokenEndpoint,
    userinfo_endpoint: m.userinfoEndpoint,
    jwks_uri: m.jwksUri,
    scopes_supported: list(m.scopesSupported),
    claims_supported: list(m.claimsSupported),
    response_types_supported: list(m.responseTypesSupported),
    response_modes_supported: list(m.responseModesSupported),
    grant_types_supported: list(m.grantTypesSupported),
    subject_types_supported: list(m.subjectTypesSupported),
    id_token_signing_alg_values_supported: list(m.idTokenSigningAlgValuesSupported),
    token_endpoint_auth_methods_supported: list(m.tokenEndpointAuthMethodsSupported),
    code_challenge_methods_supported: list(m.codeChallengeMethodsSupported),
    prompt_values_supported: list(m.promptValuesSupported),
    request_parameter_supported: m.requestParameterSupported,
    request_uri_parameter_supported: m.requestUriParameterSupported,
    authorization_response_iss_parameter_supported: m.authorizationResponseIssParameterSupported,
  };
};

const claimsOf = (c: s.IdTokenClaims): Readonly<Record<string, unknown>> => ({
  iss: c.issuer,
  sub: c.subject,
  aud: c.audience,
  exp: c.expiresAt,
  iat: c.issuedAt,
  auth_time: c.authTime,
  ...(c.nonce.kind === "Some" ? { nonce: c.nonce.value } : {}),
});

// Authorization ヘッダーが Bearer なら、続く値を返す。ほかの方式は、アクセストークンの無いリクエストとして扱う
const bearerOf = (authorization: string | undefined): string | undefined => {
  const found = /^bearer(?: +(.*))?$/isu.exec(authorization ?? "");
  return found === null ? undefined : (found[1] ?? "");
};

const isEmpty = (value: unknown): boolean => value === undefined || value === null || value === "";

const pathOf = (uri: string): string => new URL(uri).pathname;

export const createOpenIdProvider = ({ plugins, config, signer, host }: OpenIdProviderOptions) => {
  const core = s.create(plugins.externs, config);
  const provider = createProvider(plugins, config);
  const metadata = core.providerMetadata();
  if (!metadata.idTokenSigningAlgValuesSupported.has(s.MetadataValue.from(signer.algorithm))) throw new Error(`署名のアルゴリズム ${signer.algorithm} は、メタデータにありません`);

  // Cookie の値は秘密とし、保存する状態にはダイジェストだけを渡す
  const browserOf = (request: HttpRequest): s.BrowserId | undefined => {
    const pairs = (request.headers["cookie"] ?? "").split(";").map((c) => c.trim());
    const found = pairs.find((c) => c.startsWith(`${browserCookie}=`))?.slice(browserCookie.length + 1);
    const secret = s.BrowserSecret.parse(found);
    return secret.kind === "Ok" ? core.browserIdOf(secret.value) : undefined;
  };

  const showError = (page: s.ErrorPage): HttpResponse => host.showError?.(page) ?? text(page.status, `認可リクエストを処理できません: ${page.reason}`, [["Cache-Control", s.noStore]]);

  type View = { readonly request: s.AuthRequest; readonly response: s.AuthorizationResponse; readonly next: s.Decision | undefined };
  const viewOf = (requestId: s.RequestId, issued: $.Option<s.AuthorizationCode>): Promise<View | undefined> =>
    plugins.store.update<View | undefined>((state) => {
      if (!state.requests.has(requestId)) return { next: undefined, value: undefined };
      const request = state.requests.get(requestId);
      const response = core.authorizationResponse(request, issued);
      if (response.kind !== "Interact") return { next: undefined, value: { request, response, next: undefined } };
      const session = state.sessions.has(request.browser) ? state.sessions.get(request.browser) : $.ValueMap.of<s.AccountId, $.Int>();
      const context = s.Context.of({ accounts: state.accounts, session, consents: state.consents });
      return { next: undefined, value: { request, response, next: core.nextOperation(request, response.value, context, plugins.clock()) } };
    });

  /** 操作が残っていれば画面を、終わっていれば認可応答を返す。認可コードは保存しないため、発行した操作の入力から渡し、この場でだけ返す */
  const advance = async (requestId: s.RequestId, started: $.Option<s.AuthorizationCode> = $.none()): Promise<HttpResponse> => {
    let issued = started;
    // コードの発行の直前に認証が古くなれば、発行は拒否され、もう一度操作を求める
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const view = await viewOf(requestId, issued);
      if (view === undefined) throw new Error("認可リクエストがありません");
      if (view.response.kind === "Redirect") return redirectResponse(view.response.value);
      if (view.response.kind === "ShowError") return showError(view.response.value);
      if (view.next?.kind === "NeedsOperation") return host.interact({ requestId, operation: view.next.value, request: view.request });
      const { params, outcome } = await provider.completeAction({ rid: requestId });
      if (outcome.kind === "Applied") issued = $.some(params.authorizationCode);
    }
    throw new Error("認可リクエストを完了できません");
  };

  const hintOf = async (form: Form): Promise<$.Option<s.AccountId>> => {
    const jwt = form.raw("id_token_hint");
    if (jwt === undefined) return $.none();
    const claims = await signer.verify(jwt);
    const account = s.AccountId.parse(claims?.["sub"]);
    if (claims?.["iss"] === config.issuer && account.kind === "Ok") return $.some(account.value);
    form.reject();
    return $.none();
  };

  // max_age の上限を超える値は、上限として扱う。認証を求める間隔は、要求より長くならない
  const maxAgeOf = (form: Form): $.Option<s.Duration> => {
    const given = form.raw("max_age");
    if (given === undefined) return $.none();
    if (/^[0-9]+$/u.test(given)) return $.some(s.Duration.from(Math.min(Number(given), maxAgeLimit)));
    form.reject();
    return $.none();
  };

  const authorize = async (request: HttpRequest, query: string): Promise<HttpResponse> => {
    const form = formOf(query);
    const client = form.read("client_id", s.ClientId);
    if (client.kind === "None") return showError(core.errorPage(s.NoRedirectReason.UnknownClient));
    const uri = form.read("redirect_uri", s.RedirectUri);
    if (uri.kind === "None") return showError(core.errorPage(s.NoRedirectReason.MismatchedRedirectUri));
    const responseMode = form.raw("response_mode");
    if (responseMode !== undefined && responseMode !== "query") form.reject();
    const known = browserOf(request);
    const created = known === undefined ? s.BrowserSecret.from(plugins.newId()) : undefined;
    const browser = known ?? core.browserIdOf(s.BrowserSecret.from(created));
    const parameters = {
      browser,
      client: client.value,
      uri: uri.value,
      raw: form.readOrEmpty("prompt", s.PromptParam),
      maxAge: maxAgeOf(form),
      hint: await hintOf(form),
      challenge: form.read("code_challenge", s.CodeChallenge),
      challengeMethod: form.readOrEmpty("code_challenge_method", s.ChallengeMethodParam),
      nonce: form.read("nonce", s.Nonce),
      clientState: form.read("state", s.ClientState),
      responseType: form.readOrEmpty("response_type", s.ResponseTypeParam),
      scope: form.readOrEmpty("scope", s.ScopeParam),
      requestObject:
        form.raw("request") !== undefined ? s.RequestObjectUse.Request : form.raw("request_uri") !== undefined ? s.RequestObjectUse.RequestUri : s.RequestObjectUse.Absent,
    };
    const started = await provider.startRequestAction({ ...parameters, malformed: form.malformed() });
    if (started.outcome.kind !== "Applied") throw new Error("認可リクエストを開始できません");
    const response = await advance(started.params.rid, $.some(started.params.authorizationCode));
    if (created === undefined) return response;
    return { ...response, headers: [...response.headers, ["Set-Cookie", `${browserCookie}=${created.reveal()}; Path=/; Secure; HttpOnly; SameSite=Lax`]] };
  };

  const tokenError = (error: s.TokenError): HttpResponse => {
    const r = core.tokenErrorResponse(error);
    const challenge = r.challenge.kind === "Some" ? [["WWW-Authenticate", r.challenge.value] as const] : [];
    return json(r.status, { error: r.error }, [["Cache-Control", r.cacheControl], ["Pragma", r.pragma], ...challenge]);
  };

  const token = async (request: HttpRequest): Promise<HttpResponse> => {
    const form = formOf(request.body);
    if (!formType.test(request.headers["content-type"] ?? "")) form.reject();
    const { client, credentials } = clientOf(request.headers["authorization"], form);
    const parameters = {
      client,
      credentials,
      grantType: form.readOrEmpty("grant_type", s.GrantTypeParam),
      code: form.read("code", s.AuthorizationCode),
      redirectUri: form.read("redirect_uri", s.RedirectUri),
      verifier: form.read("code_verifier", s.CodeVerifier),
    };
    const checked = core.checkTokenRequest(s.TokenParams.of({ ...parameters, malformed: form.malformed() }));
    if (checked.kind === "Err") return tokenError(checked.value);
    const { code: codeId, input } = checked.value;
    const { params, outcome } = await provider.exchangeAction({ codeId, client: input.client, credentials: input.credentials, uri: input.redirectUri, verifier: input.verifier });
    switch (outcome.kind) {
      case "NotApplicable":
        return tokenError(core.tokenErrorOf($.none()));
      case "Refused":
        return tokenError(core.tokenErrorOf($.some(outcome.value)));
      case "AppliedWithError":
        return tokenError(core.tokenErrorOf($.some(outcome.value.error)));
      case "Applied": {
        const granted = outcome.value.tokens.get(core.tokenIdOf(params.accessToken));
        const r = core.tokenResponse(params.accessToken, granted, outcome.value.clock);
        const idToken = await signer.sign(claimsOf(granted.idToken));
        return json(r.status, { access_token: r.accessToken.reveal(), token_type: r.tokenType, expires_in: r.expiresIn, scope: [...r.scope].sort().join(" "), id_token: idToken }, [["Cache-Control", r.cacheControl], ["Pragma", r.pragma]]);
      }
    }
  };

  // ブラウザの JavaScript のクライアントからも読めるようにする
  const published = (value: unknown): HttpResponse => json(200, value, [["Access-Control-Allow-Origin", "*"]]);

  // Cookie を使わないので、どのオリジンにも応答を読ませる
  const shared: HttpResponse["headers"] = [["Access-Control-Allow-Origin", "*"], ["Access-Control-Expose-Headers", "WWW-Authenticate"]];
  const preflight: HttpResponse = {
    status: 204,
    headers: [["Access-Control-Allow-Origin", "*"], ["Access-Control-Allow-Methods", "GET, POST"], ["Access-Control-Allow-Headers", "Authorization, Content-Type"]],
    body: "",
  };
  const bearerError = (error: s.BearerError): HttpResponse => {
    const r = core.bearerErrorResponse(error);
    return { status: r.status, headers: [["WWW-Authenticate", r.challenge], ["Cache-Control", r.cacheControl], ...shared], body: "" };
  };

  const presentedOf = (request: HttpRequest, query: string): s.BearerParams => {
    const form = formOf(request.method === "POST" && formType.test(request.headers["content-type"] ?? "") ? request.body : "");
    const inHeader = bearerOf(request.headers["authorization"]);
    const malformed = form.malformed() || formOf(query).has("access_token") || (inHeader !== undefined && form.has("access_token"));
    const given = inHeader ?? form.raw("access_token");
    if (given === undefined) return s.BearerParams.of({ malformed, token: s.PresentedToken.NoToken });
    const value = s.AccessToken.parse(given);
    return s.BearerParams.of({ malformed, token: value.kind === "Ok" ? s.PresentedToken.ReadableToken(value.value) : s.PresentedToken.UnreadableToken });
  };

  const userInfo = async (request: HttpRequest, query: string): Promise<HttpResponse> => {
    const checked = core.checkBearerRequest(presentedOf(request, query));
    if (checked.kind === "Err") return bearerError(checked.value);
    const found = await plugins.store.update((state) => ({
      next: undefined,
      value: state.tokens.has(checked.value) ? $.some(state.tokens.get(checked.value)) : $.none<s.Token>(),
    }));
    const info = core.userInfo(found, plugins.clock());
    if (info.kind === "Err") return bearerError(info.value);
    const { status, subject, claims, cacheControl } = info.value;
    const values = await host.claims(subject, claims);
    if (values === undefined) return bearerError(s.BearerError.InvalidToken);
    const released = [...claims].sort().flatMap((name): readonly (readonly [string, unknown])[] => (isEmpty(values[name]) ? [] : [[name, values[name]]]));
    return json(status, { sub: subject, ...Object.fromEntries(released) }, [["Cache-Control", cacheControl], ...shared]);
  };

  const authorizationPath = pathOf(metadata.authorizationEndpoint);
  const routes: readonly (readonly [string, (request: HttpRequest, query: string) => Promise<HttpResponse>])[] = [
    [authorizationPath, async (request, query) => {
      if (request.method === "GET") return authorize(request, query);
      if (request.method !== "POST") return notAllowed("GET, POST");
      if (!formType.test(request.headers["content-type"] ?? "")) return text(415, "Unsupported Media Type");
      // ほかのサイトからの POST には、SameSite=Lax の Cookie が付かない。GET に変えて、同じブラウザとして扱う
      return { status: s.redirectStatus, headers: [["Location", `${authorizationPath}?${request.body.replaceAll(/[^\x21\x22\x24-\x7e]/gu, encodeURIComponent)}`], ["Cache-Control", s.noStore]], body: "" };
    }],
    [pathOf(metadata.tokenEndpoint), async (request) => (request.method === "POST" ? token(request) : notAllowed("POST"))],
    [pathOf(metadata.userinfoEndpoint), async (request, query) => {
      if (request.method === "OPTIONS") return preflight;
      return request.method === "GET" || request.method === "POST" ? userInfo(request, query) : notAllowed("GET, POST, OPTIONS");
    }],
    [pathOf(metadata.jwksUri), async (request) => (request.method === "GET" ? published(signer.jwks()) : notAllowed("GET"))],
    [`${pathOf(metadata.issuer).replace(/\/$/u, "")}/.well-known/openid-configuration`, async (request) => (request.method === "GET" ? published(metadataOf(metadata)) : notAllowed("GET"))],
  ];
  if (new Set(routes.map(([path]) => path)).size !== routes.length) throw new Error("エンドポイントのパスが重なっています");

  const act = async (
    request: HttpRequest,
    requestId: string,
    run: (at: { readonly rid: s.RequestId; readonly actor: s.BrowserId }) => Promise<{ readonly outcome: { readonly kind: "Applied" } | { readonly kind: "NotApplicable" } | { readonly kind: "Refused"; readonly value: s.Refusal } }>,
  ): Promise<Acted> => {
    const [actor, rid] = [browserOf(request), s.RequestId.parse(requestId)];
    if (actor === undefined) return { kind: "Refused", reason: s.Refusal.WrongBrowser };
    if (rid.kind === "Err") return { kind: "Refused", reason: "UnknownRequest" };
    const { outcome } = await run({ rid: rid.value, actor });
    if (outcome.kind === "Refused") return { kind: "Refused", reason: outcome.value };
    if (outcome.kind === "NotApplicable") return { kind: "Refused", reason: "UnknownRequest" };
    return { kind: "Responded", response: await advance(rid.value) };
  };

  return {
    /** 認可、トークン、UserInfo、JWK Set、メタデータのエンドポイント。ほかのパスには 404 を返す */
    handle: async (request: HttpRequest): Promise<HttpResponse> => {
      const question = request.target.indexOf("?");
      const [path, query] = question < 0 ? [request.target, ""] : [request.target.slice(0, question), request.target.slice(question + 1)];
      const route = routes.find(([p]) => p === path)?.[1];
      if (route === undefined) return text(404, "Not Found");
      try {
        return await route(request, query);
      } catch (error) {
        host.onError?.(error);
        return text(500, "Internal Server Error", [["Cache-Control", s.noStore]]);
      }
    },

    // 画面での操作。操作したブラウザは Cookie から決める。account は、host が本人であることを確かめてから渡す
    login: (request: HttpRequest, requestId: string, account: s.AccountId): Promise<Acted> => act(request, requestId, (at) => provider.loginAction({ ...at, account })),
    selectAccount: (request: HttpRequest, requestId: string, account: s.AccountId): Promise<Acted> => act(request, requestId, (at) => provider.selectAccountAction({ ...at, account })),
    register: (request: HttpRequest, requestId: string, account: s.AccountId): Promise<Acted> => act(request, requestId, (at) => provider.registerAction({ ...at, account })),
    consent: (request: HttpRequest, requestId: string): Promise<Acted> => act(request, requestId, (at) => provider.consentAction(at)),
    cancel: (request: HttpRequest, requestId: string): Promise<Acted> => act(request, requestId, (at) => provider.cancelAction(at)),
    /** このブラウザのアカウントをログアウトする。操作を求めたブラウザが分からなければ、何もしない */
    logout: async (request: HttpRequest, account: s.AccountId): Promise<void> => {
      const browser = browserOf(request);
      if (browser !== undefined) await provider.logoutAction({ browser, account });
    },
  };
};
