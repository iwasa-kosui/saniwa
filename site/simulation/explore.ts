import { int, add, none, seconds, some, ValueMap, ValueSet } from "../../generated/typescript/runtime.ts";
import {
  AccessToken, AccountId, AuthorizationCode, AuthorizationResponseInput, BrowserSecret, CancelActionInput, ChallengeMethodParam, ClientAuthentication,
  ClientCredentials, ClientId, ClientIdMetadataDocuments, ClientRegistration, ClientSecret, CodeVerifier, CompleteActionInput, ConsentActionInput, Context, create, Duration, Endpoints,
  ExchangeActionInput, LoginActionInput, LogoutActionInput, OpSettings, PkceRequirement, PromptParam, RedirectUri, RequestId, RequestObjectUse, RequestSecret,
  ResponseTypeParam, Scope, ScopeParam, ServerUri, SessionState, StartRequestActionInput,
} from "../../generated/typescript/session.ts";
import type { Int } from "../../generated/typescript/runtime.ts";
import type { BrowserId, ExchangeError, Refusal } from "../../generated/typescript/session.ts";
import { standardExterns } from "../../generated/typescript/standard.ts";

export const operations = [
  "startRequest", "login", "consent", "complete", "exchange", "exchangeWrongVerifier", "exchangeOtherClient", "cancel", "logout", "wait",
] as const;
export type OperationName = (typeof operations)[number];

export type View = {
  readonly session: "SignedOut" | "SignedIn";
  readonly request: "None" | "Pending" | "Issued" | "Failed";
  readonly waitingFor: "login" | "consent" | "complete" | null;
  readonly code: "None" | "Issued" | "Used";
  readonly codeExpired: boolean;
  readonly token: "None" | "Active" | "Revoked";
};
export type Outcome = "Applied" | "AppliedWithError" | "Refused" | "NotApplicable" | "Elapsed";
export type ErrorKind = Refusal | ExchangeError["kind"];
export type Transition = { readonly to: number; readonly outcome: Outcome; readonly error: ErrorKind | null };
export type Simulation = {
  readonly initial: number;
  readonly operations: readonly OperationName[];
  readonly states: readonly View[];
  readonly transitions: readonly (readonly (Transition | null)[])[];
};

const issuer = ServerUri.from("https://op.test");
const redirectUri = RedirectUri.from("https://client.test/callback");
const publicClient = ClientId.from("public");
const otherClient = ClientId.from("confidential");
const otherSecret = ClientSecret.from("s".repeat(43));
const codeLifetime = Duration.from(60);

const registrationOf = (authentication: ClientAuthentication): ClientRegistration =>
  ClientRegistration.of({ applicationType: none(), redirectUris: ValueSet.of(redirectUri), authentication, scopes: ValueSet.of(Scope.Openid) });
const endpointOf = (path: string): ServerUri => ServerUri.from(`${issuer}/${path}`);

const rules = create(standardExterns, {
  codeLifetime,
  accessTokenLifetime: Duration.from(600),
  requestLifetime: Duration.from(600),
  requestCookieLimit: int(10),
  issuer,
  idTokenLifetime: Duration.from(3600),
  authenticationContext: none(),
  registeredClients: ValueMap.of(
    [publicClient, registrationOf(ClientAuthentication.NoAuthentication)],
    [otherClient, registrationOf(ClientAuthentication.SecretBasic(standardExterns.digestClientSecret(otherSecret)))],
  ),
  endpoints: Endpoints.of({
    authorization: endpointOf("authorize"),
    token: endpointOf("token"),
    userInfo: endpointOf("userinfo"),
    jwks: endpointOf("jwks"),
  }),
  clientIdMetadataDocuments: ClientIdMetadataDocuments.Disabled,
  documentClientScopes: ValueSet.of(Scope.Openid),
});

const account = AccountId.from("user");
const rid = RequestId.from("request");
const requestSecret = RequestSecret.from("r".repeat(43));
const presented = some(rules.requestBindingOf(requestSecret));
const authorizationCode = AuthorizationCode.from("c".repeat(43));
const accessToken = AccessToken.from("t".repeat(43));
const verifier = CodeVerifier.from("v".repeat(43));
const wrongVerifier = CodeVerifier.from("w".repeat(43));
// ログインは使用済みの Cookie の値を受け付けないので、回数ごとに別の値にする
const browserSecretOf = (logins: number): BrowserSecret => BrowserSecret.from(String(logins).padStart(43, "b"));

export type World = { readonly session: SessionState; readonly browser: BrowserId; readonly logins: number };
export type Step = { readonly world: World; readonly outcome: Outcome; readonly error: ErrorKind | null };

export const initialWorld: World = {
  session: SessionState.of({
    accounts: ValueSet.of(account),
    sessions: ValueMap.of(),
    consents: ValueSet.of(),
    requests: ValueMap.of(),
    codes: ValueMap.of(),
    tokens: ValueMap.of(),
    clock: int(1_800_000_000),
    settings: OpSettings.of({ pkce: PkceRequirement.AllClients }),
  }),
  browser: rules.browserIdOf(browserSecretOf(0)),
  logins: 0,
};

const sessionOf = ({ sessions }: SessionState, browser: BrowserId) => (sessions.has(browser) ? sessions.get(browser) : ValueMap.of<AccountId, Int>());

const waitingFor = ({ session, browser }: World): View["waitingFor"] => {
  if (!session.requests.has(rid)) return null;
  const response = rules.authorizationResponse(AuthorizationResponseInput.of({
    request: some(session.requests.get(rid)),
    presented,
    context: Context.of({ accounts: session.accounts, session: sessionOf(session, browser), consents: session.consents }),
    now: session.clock,
    issued: none(),
    refusal: none(),
  }));
  switch (response.kind) {
    case "Complete":
      return "complete";
    case "Redirect":
    case "ShowError":
      return null;
    case "Interact":
      switch (response.value.screen.kind) {
        case "Login":
          return "login";
        case "Consent":
          return "consent";
        case "Create":
        case "SelectAccount":
          throw new Error(`このシナリオに無い画面です: ${response.value.screen.kind}`);
      }
  }
};

export const viewOf = (world: World): View => {
  const { session, browser } = world;
  const [code] = [...session.codes].map(([, value]) => value);
  const [token] = [...session.tokens].map(([, value]) => value);
  return {
    session: sessionOf(session, browser).has(account) ? "SignedIn" : "SignedOut",
    request: session.requests.has(rid) ? session.requests.get(rid).state.kind : "None",
    waitingFor: waitingFor(world),
    code: code?.state.kind ?? "None",
    codeExpired: code !== undefined && !rules.notExpired(code, session.clock),
    token: token?.state.kind ?? "None",
  };
};

type BrowserOutcome =
  | { readonly kind: "Applied"; readonly value: { readonly state: SessionState } }
  | { readonly kind: "Refused"; readonly value: { readonly error: Refusal } }
  | { readonly kind: "NotApplicable" };

const operated = (world: World, outcome: BrowserOutcome): Step => {
  switch (outcome.kind) {
    case "Applied":
      return { world: { ...world, session: outcome.value.state }, outcome: outcome.kind, error: null };
    case "Refused":
      return { world, outcome: outcome.kind, error: outcome.value.error };
    case "NotApplicable":
      return { world, outcome: outcome.kind, error: null };
  }
};

const login = (world: World): Step => {
  const logins = world.logins + 1;
  const outcome = rules.loginAction(world.session, LoginActionInput.of({ rid, actor: world.browser, presented, account, browserSecret: browserSecretOf(logins) }));
  const response = outcome.kind === "NotApplicable" ? outcome.value : outcome.value.response;
  const browser = response.loginCookie.kind === "Some" ? rules.browserIdOf(response.loginCookie.value) : world.browser;
  return operated({ ...world, browser, logins }, outcome);
};

const startRequest = (world: World): Step =>
  operated(world, rules.startRequestAction(world.session, StartRequestActionInput.of({
    rid,
    browser: world.browser,
    requestCookies: ValueMap.of(),
    client: publicClient,
    document: none(),
    uri: redirectUri,
    raw: PromptParam.from(""),
    maxAge: none(),
    hint: none(),
    challenge: some(rules.s256Challenge(verifier)),
    nonce: none(),
    clientState: none(),
    challengeMethod: ChallengeMethodParam.from("S256"),
    responseType: ResponseTypeParam.from("code"),
    scope: ScopeParam.from("openid"),
    requestObject: RequestObjectUse.Absent,
    malformed: false,
    authorizationCode,
    requestSecret,
  })));

const logout = (world: World): Step => {
  const outcome = rules.logoutAction(world.session, LogoutActionInput.of({ browser: world.browser, account }));
  return outcome.kind === "Applied"
    ? { world: { ...world, session: outcome.value }, outcome: outcome.kind, error: null }
    : { world, outcome: outcome.kind, error: null };
};

type Presentation = Pick<ExchangeActionInput, "client" | "credentials" | "verifier">;

const exchange = (world: World, presentation: Presentation): Step | undefined => {
  const [codeId] = [...world.session.codes].map(([id]) => id);
  if (codeId === undefined) return undefined;
  const outcome = rules.exchangeAction(world.session, ExchangeActionInput.of({ ...presentation, codeId, uri: redirectUri, accessToken }));
  switch (outcome.kind) {
    case "Applied":
      return { world: { ...world, session: outcome.value }, outcome: outcome.kind, error: null };
    case "AppliedWithError":
      return { world: { ...world, session: outcome.value.state }, outcome: outcome.kind, error: outcome.value.error.kind };
    case "Refused":
      return { world, outcome: outcome.kind, error: outcome.value.kind };
    case "NotApplicable":
      return { world, outcome: outcome.kind, error: null };
  }
};

const wait = (world: World): Step | undefined => {
  const [code] = [...world.session.codes].map(([, value]) => value);
  if (code === undefined || !rules.notExpired(code, world.session.clock)) return undefined;
  const clock = add(world.session.clock, add(seconds(codeLifetime), int(1)));
  return { world: { ...world, session: SessionState.of({ ...world.session, clock }) }, outcome: "Elapsed", error: null };
};

export const apply = (world: World, operation: OperationName): Step | undefined => {
  const requested = world.session.requests.has(rid);
  const action = { rid, actor: world.browser, presented };
  switch (operation) {
    case "startRequest":
      return requested ? undefined : startRequest(world);
    case "login":
      return requested ? login(world) : undefined;
    case "consent":
      return requested ? operated(world, rules.consentAction(world.session, ConsentActionInput.of({ ...action, account }))) : undefined;
    case "complete":
      return requested ? operated(world, rules.completeAction(world.session, CompleteActionInput.of({ ...action, authorizationCode }))) : undefined;
    case "exchange":
      return exchange(world, { client: publicClient, credentials: ClientCredentials.NoCredentials, verifier: some(verifier) });
    case "exchangeWrongVerifier":
      return exchange(world, { client: publicClient, credentials: ClientCredentials.NoCredentials, verifier: some(wrongVerifier) });
    case "exchangeOtherClient":
      return exchange(world, { client: otherClient, credentials: ClientCredentials.BasicCredentials(otherSecret), verifier: some(verifier) });
    case "cancel":
      return requested ? operated(world, rules.cancelAction(world.session, CancelActionInput.of(action))) : undefined;
    case "logout":
      return logout(world);
    case "wait":
      return wait(world);
  }
};

// 表示に現れない記録のうち、後の操作の結果を変えうるもの
const identityOf = (world: World): string => {
  const { requests, consents } = world.session;
  const progress = requests.has(rid) ? requests.get(rid).state : undefined;
  const pending = progress?.kind === "Pending"
    ? [progress.value.selected, [...progress.value.done].sort(), progress.value.authenticated.kind]
    : null;
  return JSON.stringify([viewOf(world), consents.size, pending]);
};

const classify = (signatures: readonly string[]): readonly number[] => {
  const numbers = new Map<string, number>();
  return signatures.map((signature) => {
    const number = numbers.get(signature) ?? numbers.size;
    numbers.set(signature, number);
    return number;
  });
};

type Row = readonly (Transition | null)[];
type Node = { readonly view: View; readonly row: Row };

const reachable = (): readonly Node[] => {
  const worlds: World[] = [initialWorld];
  const indices = new Map([[identityOf(initialWorld), 0]]);
  const indexOf = (world: World): number => {
    const identity = identityOf(world);
    const found = indices.get(identity);
    if (found !== undefined) return found;
    indices.set(identity, worlds.length);
    return worlds.push(world) - 1;
  };
  const nodes: Node[] = [];
  // 走査の途中で増える配列を for...of でたどると、見つけた順の幅優先になる
  for (const world of worlds) {
    const row = operations.map((operation) => {
      const step = apply(world, operation);
      return step === undefined ? null : { to: indexOf(step.world), outcome: step.outcome, error: step.error };
    });
    nodes.push({ view: viewOf(world), row });
  }
  return nodes;
};

// 表示も、すべての操作の結果も同じ状態は、1つにまとめる
const merged = (nodes: readonly Node[]): Pick<Simulation, "states" | "transitions"> => {
  const blockOf = (blocks: readonly number[], index: number): number => {
    const block = blocks[index];
    if (block === undefined) throw new Error(`状態がありません: ${index}`);
    return block;
  };
  const renumbered = (row: Row, blocks: readonly number[]): Row =>
    row.map((transition) => transition && { ...transition, to: blockOf(blocks, transition.to) });
  const refine = (blocks: readonly number[]): readonly number[] => {
    const next = classify(nodes.map(({ row }, index) => JSON.stringify([blocks[index], renumbered(row, blocks)])));
    return new Set(next).size === new Set(blocks).size ? blocks : refine(next);
  };
  const blocks = refine(classify(nodes.map(({ view }) => JSON.stringify(view))));
  const representatives = nodes.filter((_, index) => blocks.indexOf(blockOf(blocks, index)) === index);
  return {
    states: representatives.map(({ view }) => view),
    transitions: representatives.map(({ row }) => renumbered(row, blocks)),
  };
};

export const explore = (): Simulation => ({ initial: 0, operations, ...merged(reachable()) });

export const render = ({ initial, operations, states, transitions }: Simulation): string =>
  [
    "// node site/simulation/main.ts で生成",
    "export const simulation = {",
    `  initial: ${initial},`,
    `  operations: ${JSON.stringify(operations)},`,
    "  states: [",
    ...states.map((state) => `    ${JSON.stringify(state)},`),
    "  ],",
    "  transitions: [",
    ...transitions.map((row) => `    ${JSON.stringify(row)},`),
    "  ],",
    "};",
    "",
  ].join("\n");
