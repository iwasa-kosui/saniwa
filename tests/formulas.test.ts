import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { evaluateExpr, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";

const some = (payload: Value): Value => ({ kind: "variant", tag: "Some", payload });
const none: Value = { kind: "variant", tag: "None" };
const tag = (name: string): Value => ({ kind: "variant", tag: name });
const withPayload = (name: string, payload: Value): Value => ({ kind: "variant", tag: name, payload });
const set = (...items: readonly Value[]): Value => ({ kind: "set", items });
const map = (...entries: readonly (readonly [Value, Value])[]): Value => ({ kind: "map", entries });
const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });

const formulaOf = (name: string) => {
  const found = [...sessionModule.invariants, ...sessionModule.reaches].find((x) => x.name === name);
  if (found === undefined) throw new Error(`${name} がありません`);
  return found.formula;
};

type World = {
  readonly requests?: Value;
  readonly events?: Value;
  readonly issuances?: Value;
  readonly sessions?: Value;
  readonly tokens?: Value;
  readonly replayed?: Value;
  readonly codes?: Value;
  readonly submissions?: Value;
  readonly failedOperations?: Value;
  readonly clientLogins?: Value;
};

const holds = (name: string, world: World): boolean => {
  const bindings = new Map<string, Value>([
    ["requests", world.requests ?? map()],
    ["events", world.events ?? set()],
    ["issuances", world.issuances ?? set()],
    ["sessions", world.sessions ?? map()],
    ["tokens", world.tokens ?? map()],
    ["replayed", world.replayed ?? set()],
    ["codes", world.codes ?? map()],
    ["submissions", world.submissions ?? map()],
    ["failedOperations", world.failedOperations ?? set()],
    ["clientLogins", world.clientLogins ?? set()],
  ]);
  const r = evaluateExpr(sessionModule, referenceExterns, formulaOf(name), bindings);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.value === true;
};

const requestOf = (fields: {
  readonly prompts?: Value;
  readonly maxAge?: Value;
  readonly idTokenHint?: Value;
  readonly state?: Value;
}): Value =>
  record({
    binding: "h1",
    client: "c1",
    redirectUri: "https://client.example/callback",
    prompts: fields.prompts ?? set(),
    maxAge: fields.maxAge ?? none,
    idTokenHint: fields.idTokenHint ?? none,
    codeChallenge: { kind: "variant", tag: "Some", payload: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM" },
    nonce: none,
    state: fields.state ?? withPayload("Issued", "k1"),
  });

const eventOf = (kind: string, request: string, account: string, replacedExpired = false): Value =>
  record({ kind: tag(kind), request, presented: some("h1"), account, replacedExpired });

const issuanceOf = (request: string, account: string, authTime: number, at: number, authenticatedAt: Value = none, browser = "b1"): Value =>
  record({ request, browser, presented: some("h1"), account, code: "k1", authTime, at, sessionAt: some(authTime), authenticatedAt });

const duration = (seconds: number): Value => some(seconds);

const submission = (scope: string, browser = "b1", codeChallenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"): Value =>
  record({
    browser, client: "c1", redirectUri: "https://client.example/callback", prompt: "", maxAge: none, idTokenHint: none,
    codeChallenge: some(codeChallenge), challengeMethod: "S256", nonce: none, clientState: none,
    responseType: "code", scope, requestObject: tag("Absent"), malformed: false, document: none,
  });

describe("不変条件 maxAgeHonored", () => {
  const world = (events: Value, at: number): World => ({
    requests: map(["q1", requestOf({ maxAge: duration(1) })]),
    issuances: set(issuanceOf("q1", "a1", 0, at)),
    events,
  });

  it("発行時点の経過時間が max_age 以内なら成立する", () => {
    expect(holds("maxAgeHonored", world(set(), 1))).toBe(true);
  });

  it("経過時間が max_age を超えても、そのリクエスト内で対象アカウントが認証していれば成立する", () => {
    expect(holds("maxAgeHonored", world(set(eventOf("Login", "q1", "a1")), 5))).toBe(true);
  });

  it("経過時間が max_age を超え、リクエスト内の認証が無ければ違反する", () => {
    expect(holds("maxAgeHonored", world(set(), 5))).toBe(false);
  });

  it("別のリクエストや別のアカウントの認証では満たさない", () => {
    expect(holds("maxAgeHonored", world(set(eventOf("Login", "q2", "a1")), 5))).toBe(false);
    expect(holds("maxAgeHonored", world(set(eventOf("Login", "q1", "a2")), 5))).toBe(false);
  });

  it("ログイン以外の操作では満たさない", () => {
    expect(holds("maxAgeHonored", world(set(eventOf("Consent", "q1", "a1")), 5))).toBe(false);
  });

  it("登録は認証を兼ねるため、ログインの事実が残っていれば満たす", () => {
    expect(holds("maxAgeHonored", world(set(eventOf("Create", "q1", "a1"), eventOf("Login", "q1", "a1")), 5))).toBe(true);
  });

  it("max_age が無ければ成立する", () => {
    expect(holds("maxAgeHonored", { requests: map(["q1", requestOf({})]), issuances: set(issuanceOf("q1", "a1", 0, 9)) })).toBe(true);
  });
});

describe("到達確認 reachMaxAgeStale", () => {
  const world = (events: Value): World => ({
    requests: map(["q1", requestOf({ maxAge: duration(1) })]),
    issuances: set(issuanceOf("q1", "a1", 2, 2)),
    events,
  });

  it("セッションが無かっただけの認証では到達としない", () => {
    expect(holds("reachMaxAgeStale", world(set(eventOf("Login", "q1", "a1", false))))).toBe(false);
  });

  it("期限を超えた以前の認証があり、それを再認証で置き換えてコードを発行したときに到達とする", () => {
    expect(holds("reachMaxAgeStale", world(set(eventOf("Login", "q1", "a1", true))))).toBe(true);
  });

  it("別のリクエストや別のアカウントの再認証では到達としない", () => {
    expect(holds("reachMaxAgeStale", world(set(eventOf("Login", "q2", "a1", true))))).toBe(false);
    expect(holds("reachMaxAgeStale", world(set(eventOf("Login", "q1", "a2", true))))).toBe(false);
  });

  it("max_age が 1 秒でないリクエストでは到達としない", () => {
    const other: World = { ...world(set(eventOf("Login", "q1", "a1", true))), requests: map(["q1", requestOf({ maxAge: duration(0) })]) };
    expect(holds("reachMaxAgeStale", other)).toBe(false);
  });
});

describe("到達確認 reachHintMismatch", () => {
  const loginRequired = withPayload("Failed", withPayload("Redirected", tag("LoginRequired")));
  const world = (prompts: Value, sessions: Value, hint: Value = some("a1")): World => ({
    requests: map(["q1", requestOf({ prompts, idTokenHint: hint, state: loginRequired })]),
    sessions,
    failedOperations: set(record({ request: "q1", browser: "b1", presented: some("h1") })),
  });

  it("id_token_hint と異なるアカウントがログインしていて、login_required で失敗していれば到達とする", () => {
    expect(holds("reachHintMismatch", world(set(), map(["b1", map(["a2", 0])])))).toBe(true);
  });

  it("セッションが無いだけでは到達としない", () => {
    expect(holds("reachHintMismatch", world(set(), map(["b1", map()])))).toBe(false);
  });

  it("ログインしているのが id_token_hint のアカウントだけなら到達としない", () => {
    expect(holds("reachHintMismatch", world(set(), map(["b1", map(["a1", 0])])))).toBe(false);
  });

  it("prompt=none の失敗は、異なるアカウントの認証によらないため到達としない", () => {
    expect(holds("reachHintMismatch", world(set(tag("None")), map(["b1", map(["a2", 0])])))).toBe(false);
  });

  it("id_token_hint が無ければ到達としない", () => {
    expect(holds("reachHintMismatch", world(set(), map(["b1", map(["a2", 0])]), none))).toBe(false);
  });
});

describe("コードの再提示と失効", () => {
  const token = (code: string, state: string, client = "c1"): Value => record({ code, account: "a1", client, state: tag(state) });
  const code = (client: string): Value => record({ client });
  const replay = (codeId: string, client: string): Value => record({ code: codeId, client });
  const world = (state: string, replays: Value, issuedTo = "c1"): World => ({
    tokens: map(["t1", token("k1", state)]),
    codes: map(["k1", code(issuedTo)]),
    replayed: replays,
  });

  it("発行先のクライアントが再提示したコードのトークンが失効したときに、到達とする", () => {
    expect(holds("reachReplayRevoked", world("Revoked", set(replay("k1", "c1"))))).toBe(true);
  });

  it("失効したトークンのコードを、発行先のクライアントが再提示していなければ、到達としない", () => {
    expect(holds("reachReplayRevoked", world("Revoked", set(replay("k2", "c1"))))).toBe(false);
    expect(holds("reachReplayRevoked", world("Revoked", set(replay("k1", "c2"))))).toBe(false);
    expect(holds("reachReplayRevoked", world("Active", set(replay("k1", "c1"))))).toBe(false);
  });

  it("発行先のクライアントが再提示したのにトークンが有効なら、再提示の失効の不変条件に違反する", () => {
    expect(holds("replayRevokesTokens", world("Active", set(replay("k1", "c1"))))).toBe(false);
    expect(holds("replayRevokesTokens", world("Revoked", set(replay("k1", "c1"))))).toBe(true);
  });

  it("発行先と異なるクライアントが再提示しても、トークンが有効なままで不変条件が成立する", () => {
    expect(holds("replayRevokesTokens", world("Active", set(replay("k1", "c2"))))).toBe(true);
    expect(holds("revokedOnlyByAuthenticated", world("Active", set(replay("k1", "c2"))))).toBe(true);
    expect(holds("revokedOnlyByIssuedClient", world("Active", set(replay("k1", "c2"))))).toBe(true);
  });

  it("発行先と異なるクライアントの再提示だけでトークンが失効していれば、不変条件に違反する", () => {
    for (const name of ["revokedOnlyByAuthenticated", "revokedOnlyByIssuedClient"]) {
      expect(holds(name, world("Revoked", set(replay("k1", "c2")))), name).toBe(false);
      expect(holds(name, world("Revoked", set())), name).toBe(false);
      expect(holds(name, world("Revoked", set(replay("k1", "c2"), replay("k1", "c1")))), name).toBe(true);
    }
  });

  it("発行先と異なるクライアントが再提示したあとも、トークンが有効なままであることを、到達とする", () => {
    expect(holds("reachForeignReplayKept", world("Active", set(replay("k1", "c2"))))).toBe(true);
    expect(holds("reachForeignReplayKept", world("Revoked", set(replay("k1", "c2"))))).toBe(false);
    expect(holds("reachForeignReplayKept", world("Active", set(replay("k1", "c1"))))).toBe(false);
  });
});

describe("不変条件 unsupportedParametersRejected: scope", () => {
  const world = (scope: string, state: Value): World => ({
    requests: map(["q1", requestOf({ state })]),
    submissions: map(["q1", submission(scope)]),
  });
  const issued = withPayload("Issued", "k1");
  const invalidScope = withPayload("Failed", withPayload("Redirected", tag("InvalidScope")));

  it("openid を含む scope は、openid の後に別の値があっても、発行を許し、invalid_scope を許さない", () => {
    for (const scope of ["openid", "openid profile", "openid email", "openid address phone"]) {
      expect(holds("unsupportedParametersRejected", world(scope, issued)), scope).toBe(true);
      expect(holds("unsupportedParametersRejected", world(scope, invalidScope)), scope).toBe(false);
    }
  });

  it("openid を含まない scope は、発行を許さず、invalid_scope を許す", () => {
    for (const scope of ["", "profile", "openid2 OpenID"]) {
      expect(holds("unsupportedParametersRejected", world(scope, issued)), scope).toBe(false);
      expect(holds("unsupportedParametersRejected", world(scope, invalidScope)), scope).toBe(true);
    }
  });
});

describe("到達確認 reachMaxAgeZeroConsent", () => {
  const world = (events: Value, authTime: number, at: number): World => ({
    requests: map(["q1", requestOf({ maxAge: duration(0) })]),
    issuances: set(issuanceOf("q1", "a1", authTime, at)),
    events,
  });
  const both = set(eventOf("Login", "q1", "a1"), eventOf("Consent", "q1", "a1"));

  it("max_age=0 でログインした後に時刻が進み、同意して発行したときに到達とする", () => {
    expect(holds("reachMaxAgeZeroConsent", world(both, 1, 3))).toBe(true);
  });

  it("ログインの後に時刻が進んでいなければ到達としない", () => {
    expect(holds("reachMaxAgeZeroConsent", world(both, 1, 1))).toBe(false);
  });

  it("同意していなければ到達としない", () => {
    expect(holds("reachMaxAgeZeroConsent", world(set(eventOf("Login", "q1", "a1")), 1, 3))).toBe(false);
  });
});

describe("到達確認 reachMaxAgeZeroTabs", () => {
  const zero = duration(0);
  const issued = (request: string, authTime: number, at: number, authenticatedAt: Value, account = "a1", browser = "b1"): Value =>
    issuanceOf(request, account, authTime, at, authenticatedAt, browser);
  const world = (
    first: Value,
    second: Value,
    overrides: { readonly secondRequest?: Value } = {},
  ): World => ({
    requests: map(
      ["q1", requestOf({ maxAge: zero })],
      ["q2", overrides.secondRequest ?? requestOf({ maxAge: zero })],
    ),
    issuances: set(first, second),
  });
  const reached = world(issued("q1", 1, 2, some(0)), issued("q2", 1, 2, some(1)));

  it("別のタブのログインが認証時刻を進め、時刻が進んだ後に、再ログインなしで両方が発行すれば到達とする", () => {
    expect(holds("reachMaxAgeZeroTabs", reached)).toBe(true);
  });

  it("どちらの発行も、認証時刻が自分のログインの時刻と同じなら、別のタブのログインに救われていないため到達としない", () => {
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 2, 3, some(2)), issued("q2", 2, 3, some(2))))).toBe(false);
  });

  it("先にログインしたタブが後から再ログインしても、後のログインが認証時刻を進めたタブに救われた発行があれば到達とする", () => {
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 2, 3, some(2)), issued("q2", 2, 3, some(1))))).toBe(true);
  });

  it("2つのログインの時刻が同じなら、認証時刻のずれが無いため到達としない", () => {
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 1, 2, some(1)), issued("q2", 1, 2, some(1))))).toBe(false);
  });

  it("認証時刻が後のログインの時刻と異なれば、第三の認証が入っているため到達としない", () => {
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 2, 3, some(0)), issued("q2", 2, 3, some(1))))).toBe(false);
  });

  it("発行が認証時刻と同じ時刻なら、時刻が進んでいないため到達としない", () => {
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 1, 1, some(0)), issued("q2", 1, 2, some(1))))).toBe(false);
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 1, 2, some(0)), issued("q2", 1, 1, some(1))))).toBe(false);
  });

  it("どちらかの発行にリクエスト内の認証が無ければ到達としない", () => {
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 1, 2, none), issued("q2", 1, 2, some(1))))).toBe(false);
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 1, 2, some(0)), issued("q2", 1, 2, none)))).toBe(false);
  });

  it("発行したアカウントが異なれば到達としない", () => {
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 1, 2, some(0)), issued("q2", 1, 2, some(1), "a2")))).toBe(false);
  });

  it("発行を操作したブラウザが異なれば到達としない", () => {
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 1, 2, some(0)), issued("q2", 1, 2, some(1), "a1", "b2")))).toBe(false);
  });

  it("どちらかが max_age=0 でなければ到達としない", () => {
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 1, 2, some(0)), issued("q2", 1, 2, some(1)), { secondRequest: requestOf({ maxAge: duration(1) }) }))).toBe(false);
    expect(holds("reachMaxAgeZeroTabs", world(issued("q1", 1, 2, some(0)), issued("q2", 1, 2, some(1)), { secondRequest: requestOf({}) }))).toBe(false);
  });

  it("発行が1つだけなら到達としない", () => {
    expect(holds("reachMaxAgeZeroTabs", { ...reached, issuances: set(issued("q1", 1, 2, some(0))) })).toBe(false);
  });
});

describe("不変条件 injectionPrevented", () => {
  const other = "another-code-challenge";
  const world = (completedBy: string, waitingChallenge: string): World => ({
    submissions: map(["q1", submission("openid", "b2")], ["q2", submission("openid", "b2", waitingChallenge)]),
    issuances: set(issuanceOf("q1", "a1", 0, 0, none, completedBy)),
    clientLogins: set(record({ session: "q2", code: "k1", account: "a1" })),
  });

  it("開始と異なるブラウザが完了したコードを、開始したブラウザの別のセッションに注入できれば違反する", () => {
    expect(holds("injectionPrevented", world("b1", other))).toBe(false);
  });

  it("発行を操作したブラウザと、応答を待つセッションのブラウザが同じなら成立する", () => {
    expect(holds("injectionPrevented", world("b2", other))).toBe(true);
  });

  it("2つのリクエストの code_challenge が同じなら、発行を操作したブラウザが異なっても成立する", () => {
    expect(holds("injectionPrevented", world("b1", "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"))).toBe(true);
  });
});

describe("到達確認 reachLogoutMidway", () => {
  const pending = (selected: Value): Value => withPayload("Pending", record({ selected, done: set(), authenticated: none }));
  const others = ["b3", "b4", "b5", "b6"].map((id): readonly [Value, Value] => [id, map()]);
  const world = (state: Value, sessions: Value): World => ({
    requests: map(["q1", requestOf({ state })]),
    sessions: typeof sessions === "object" && "kind" in sessions && sessions.kind === "map" ? map(...sessions.entries, ...others) : sessions,
  });
  const loggedOut = map(["b1", map()], ["b2", map()]);

  it("操作待ちのリクエストで選択済みのアカウントが、どのブラウザにもログインしていなければ到達とする", () => {
    expect(holds("reachLogoutMidway", world(pending(some("a1")), loggedOut))).toBe(true);
    expect(holds("reachLogoutMidway", world(pending(some("a1")), map(["b1", map(["a2", 0])], ["b2", map()])))).toBe(true);
  });

  it("選択済みのアカウントが、どれか1つのブラウザにログインしていれば到達としない", () => {
    expect(holds("reachLogoutMidway", world(pending(some("a1")), map(["b1", map(["a1", 0])], ["b2", map()])))).toBe(false);
    expect(holds("reachLogoutMidway", world(pending(some("a1")), map(["b1", map()], ["b2", map(["a1", 0])])))).toBe(false);
  });

  it("アカウントを選択していないリクエストと、操作待ちではないリクエストは到達としない", () => {
    expect(holds("reachLogoutMidway", world(pending(none), loggedOut))).toBe(false);
    expect(holds("reachLogoutMidway", world(withPayload("Issued", "k1"), loggedOut))).toBe(false);
  });
});
