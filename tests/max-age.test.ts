import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { evaluateFn, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { maxAgeBoundary } from "./support/max-age-boundary.ts";

const some = (payload: Value): Value => ({ kind: "variant", tag: "Some", payload });
const none: Value = { kind: "variant", tag: "None" };
const tag = (name: string): Value => ({ kind: "variant", tag: name });
const withPayload = (name: string, payload: Value): Value => ({ kind: "variant", tag: name, payload });
const set = (...items: readonly Value[]): Value => ({ kind: "set", items });
const map = (...entries: readonly (readonly [Value, Value])[]): Value => ({ kind: "map", entries });
const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });

const evaluate = (name: string, args: readonly Value[]): Value => {
  const r = evaluateFn(sessionModule, referenceExterns, name, args);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.value;
};

const fieldOf = (v: Value, name: string): Value => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "record") throw new Error(`レコードではありません: ${JSON.stringify(v)}`);
  const found = v.fields[name];
  if (found === undefined) throw new Error(`フィールド ${name} がありません`);
  return found;
};

const payloadOf = (v: Value): Value => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant" || v.payload === undefined) throw new Error(`値を持つ構成子ではありません: ${JSON.stringify(v)}`);
  return v.payload;
};

const a1 = "a1";
const a2 = "a2";
const authentication = (account: string, at: number): Value => some(record({ account, at }));
const sessionOf = (...entries: readonly (readonly [string, number])[]): Value => map(...entries);
const limit = (seconds: number): Value => some(seconds);

describe("max_age の判定: リクエスト内の認証で満たす", () => {
  const stale = (session: Value, maxAge: Value, now: number, authenticated: Value, target: Value = some(a1)): Value =>
    evaluate("authStale", [target, session, maxAge, now, authenticated]);

  it("リクエスト内で認証していない既存のセッションは、経過時間が max_age を超えれば期限切れとする", () => {
    expect(stale(sessionOf([a1, 0]), limit(1), 2, none)).toBe(true);
    expect(stale(sessionOf([a1, 0]), limit(1), 1, none)).toBe(false);
  });

  it("リクエスト内で対象アカウントが認証していれば、時間が経っても満たしたとみなす", () => {
    expect(stale(sessionOf([a1, 0]), limit(1), 3, authentication(a1, 0))).toBe(false);
    expect(stale(sessionOf([a1, 0]), limit(0), 3, authentication(a1, 0))).toBe(false);
  });

  it("リクエスト内で認証したのが別のアカウントなら、満たしたことにしない", () => {
    expect(stale(sessionOf([a1, 0]), limit(1), 3, authentication(a2, 0))).toBe(true);
  });

  it("認証の記録の後に、別のタブで同じアカウントがログインし直しても、満たしたままとする", () => {
    expect(stale(sessionOf([a1, 2]), limit(1), 5, authentication(a1, 0))).toBe(false);
    expect(stale(sessionOf([a1, 2]), limit(0), 5, authentication(a1, 0))).toBe(false);
    expect(evaluate("authenticatedInRequest", [authentication(a1, 0), a1, sessionOf([a1, 0])])).toBe(true);
    expect(evaluate("authenticatedInRequest", [authentication(a1, 0), a1, sessionOf([a1, 2])])).toBe(true);
  });

  it("セッションの認証時刻が記録の時刻より古ければ、満たしたことにしない", () => {
    expect(evaluate("authenticatedInRequest", [authentication(a1, 2), a1, sessionOf([a1, 1])])).toBe(false);
    expect(stale(sessionOf([a1, 1]), limit(1), 5, authentication(a1, 2))).toBe(true);
  });

  it("ログアウトでセッションが無ければ、記録があっても満たしたことにしない", () => {
    expect(evaluate("authenticatedInRequest", [authentication(a1, 0), a1, sessionOf()])).toBe(false);
    expect(evaluate("authenticatedInRequest", [authentication(a1, 0), a1, sessionOf([a1, 0])])).toBe(true);
  });

  it("max_age が無いか、対象が無いか、セッションが無ければ期限切れとしない", () => {
    expect(stale(sessionOf([a1, 0]), none, 9, none)).toBe(false);
    expect(stale(sessionOf([a1, 0]), limit(1), 9, none, none)).toBe(false);
    expect(stale(sessionOf(), limit(1), 9, none)).toBe(false);
  });
});

describe("max_age の判定: 86400秒を超える値", () => {
  it("認証からの経過時間が max_age を超えたときだけ、認証を求める", () => {
    expect(maxAgeBoundary.map((c) => evaluate(c.fn, c.args))).toEqual(maxAgeBoundary.map((c) => c.expected));
  });
});

describe("max_age の判定: 次に必要な操作", () => {
  const consent = record({ account: a1, client: "c1", source: tag("Preregistered"), scope: tag("Openid") });
  const requestOf = (maxAge: Value, prompts: Value, pending: Value): Value =>
    record({
      binding: "h1",
      client: "c1",
      source: tag("Preregistered"),
      redirectUri: "https://client.example/callback",
      scopes: set(tag("Openid")),
      prompts,
      maxAge,
      idTokenHint: none,
      codeChallenge: { kind: "variant", tag: "Some", payload: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM" },
      nonce: none,
      expiresAt: 4,
      state: withPayload("Pending", pending),
    });
  const pendingOf = (selected: Value, done: Value, authenticated: Value): Value => record({ selected, done, authenticated });
  const contextOf = (session: Value, consents: Value): Value => record({ accounts: set(a1, a2), session, consents });
  const pendingOfRequest = (req: Value): Value => payloadOf(fieldOf(req, "state"));

  const decide = (req: Value, ctx: Value, now: number): Value => evaluate("nextOperation", [req, pendingOfRequest(req), ctx, now]);
  const needs = (operation: string): Value => withPayload("NeedsOperation", tag(operation));

  it("max_age=0 でログインした後に時刻が進んでも、再びログインを求めず、同意を求める", () => {
    const pending = pendingOf(some(a1), set(tag("Login")), authentication(a1, 0));
    const req = requestOf(limit(0), set(), pending);
    expect(decide(req, contextOf(sessionOf([a1, 0]), set()), 3)).toEqual(needs("Consent"));
  });

  it("max_age=0 でログインと同意が済めば、時刻が進んでいても発行できる", () => {
    const pending = pendingOf(some(a1), set(tag("Login"), tag("Consent")), authentication(a1, 0));
    const req = requestOf(limit(0), set(), pending);
    expect(decide(req, contextOf(sessionOf([a1, 0]), set(consent)), 3)).toEqual(withPayload("Ready", a1));
  });

  it("リクエスト内で認証していない既存のセッションは、発行時点でも経過時間を検査する", () => {
    const pending = pendingOf(none, set(), none);
    const req = requestOf(limit(1), set(), pending);
    expect(decide(req, contextOf(sessionOf([a1, 0]), set(consent)), 1)).toEqual(withPayload("Ready", a1));
    expect(decide(req, contextOf(sessionOf([a1, 0]), set(consent)), 3)).toEqual(needs("Login"));
  });

  it("max_age=0 の別のタブで同じアカウントがログインし直しても、再びログインを求めず、同意を求める", () => {
    const pending = pendingOf(some(a1), set(tag("Login")), authentication(a1, 0));
    const req = requestOf(limit(0), set(), pending);
    expect(decide(req, contextOf(sessionOf([a1, 2]), set()), 3)).toEqual(needs("Consent"));
  });

  it("max_age=0 の別のタブで同じアカウントがログインし直した後も、ログインと同意が済めば発行できる", () => {
    const pending = pendingOf(some(a1), set(tag("Login"), tag("Consent")), authentication(a1, 0));
    const req = requestOf(limit(0), set(), pending);
    expect(decide(req, contextOf(sessionOf([a1, 2]), set(consent)), 3)).toEqual(withPayload("Ready", a1));
  });

  it("途中でログアウトされたら、完了の記録があっても再びログインを求める", () => {
    const pending = pendingOf(some(a1), set(tag("Login")), authentication(a1, 0));
    const req = requestOf(limit(0), set(), pending);
    expect(decide(req, contextOf(sessionOf(), set(consent)), 3)).toEqual(needs("Login"));
  });

  it("対象のアカウントが選び直されたら、別のアカウントの認証の記録では満たさない", () => {
    const pending = pendingOf(some(a2), set(tag("Login")), authentication(a1, 0));
    const req = requestOf(limit(1), set(), pending);
    expect(decide(req, contextOf(sessionOf([a1, 0], [a2, 0]), set(consent, record({ account: a2, client: "c1", source: tag("Preregistered"), scope: tag("Openid") }))), 3)).toEqual(needs("Login"));
  });

  it("ブラウザのログインが、このリクエスト内の認証より古ければ、ログインを求めて、発行を完了しない", () => {
    const pending = pendingOf(some(a1), set(tag("Login"), tag("Consent")), authentication(a1, 1));
    const req = requestOf(none, set(tag("Login")), pending);
    const older = contextOf(sessionOf([a1, 0]), set(consent));
    expect(decide(req, older, 2)).toEqual(needs("Login"));
    expect(evaluate("completeRequest", [req, some("h1"), older, 2, "k1"])).toEqual(withPayload("Err", tag("NotNextOperation")));
  });

  it("ブラウザのログインが、このリクエスト内の認証の時刻以後なら、発行できる", () => {
    const pending = pendingOf(some(a1), set(tag("Login"), tag("Consent")), authentication(a1, 1));
    const req = requestOf(none, set(tag("Login")), pending);
    for (const at of [1, 2]) expect(decide(req, contextOf(sessionOf([a1, at]), set(consent)), 2)).toEqual(withPayload("Ready", a1));
  });

  it("古いログインでは同意も受け付けず、ログインし直した後の認証時刻は、再認証の時刻以後になる", () => {
    const pending = pendingOf(some(a1), set(tag("Login")), authentication(a1, 1));
    const req = requestOf(none, set(tag("Login")), pending);
    const older = contextOf(sessionOf([a1, 0]), set());
    expect(evaluate("giveConsent", [req, some("h1"), a1, older, 2])).toEqual(withPayload("Err", tag("NotNextOperation")));
    const reauthenticated = payloadOf(evaluate("loginAccount", [req, some("h1"), a1, older, 2]));
    expect(fieldOf(fieldOf(reauthenticated, "context"), "session")).toEqual(sessionOf([a1, 2]));
  });
});

describe("max_age の判定: 認証の記録の作成", () => {
  const contextOf = (session: Value, accounts: Value): Value => record({ accounts, session, consents: set() });
  const requestOf = (prompts: Value, pending: Value): Value =>
    record({
      binding: "h1",
      client: "c1",
      source: tag("Preregistered"),
      redirectUri: "https://client.example/callback",
      scopes: set(tag("Openid")),
      prompts,
      maxAge: none,
      idTokenHint: none,
      codeChallenge: { kind: "variant", tag: "Some", payload: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM" },
      nonce: none,
      expiresAt: 4,
      state: withPayload("Pending", pending),
    });
  const pendingOf = (selected: Value, done: Value, authenticated: Value): Value => record({ selected, done, authenticated });
  const pendingAfter = (advance: Value): Value => payloadOf(fieldOf(fieldOf(advance, "request"), "state"));
  const advanceOf = (result: Value): Value => payloadOf(result);

  it("ログインは、認証したアカウントと時刻を記録する", () => {
    const req = requestOf(set(tag("Login")), pendingOf(none, set(), none));
    const result = evaluate("loginAccount", [req, some("h1"), a1, contextOf(sessionOf(), set(a1)), 2]);
    const advance = advanceOf(result);
    expect(fieldOf(pendingAfter(advance), "authenticated")).toEqual(authentication(a1, 2));
    expect(fieldOf(fieldOf(advance, "context"), "session")).toEqual(sessionOf([a1, 2]));
  });

  it("登録は認証を兼ねるため、ログインと同じ記録を残す", () => {
    const req = requestOf(set(tag("Create")), pendingOf(none, set(), none));
    const result = evaluate("registerAccount", [req, some("h1"), a2, contextOf(sessionOf(), set(a1)), 1]);
    const advance = advanceOf(result);
    expect(fieldOf(pendingAfter(advance), "authenticated")).toEqual(authentication(a2, 1));
    expect(fieldOf(pendingAfter(advance), "done")).toEqual(set(tag("Create"), tag("Login")));
  });

  it("同意は、認証の記録を変えない", () => {
    const pending = pendingOf(some(a1), set(tag("Login")), authentication(a1, 0));
    const req = requestOf(set(), pending);
    const result = evaluate("giveConsent", [req, some("h1"), a1, contextOf(sessionOf([a1, 0]), set(a1)), 0]);
    expect(fieldOf(pendingAfter(advanceOf(result)), "authenticated")).toEqual(authentication(a1, 0));
  });

  it("別のアカウントを選び直すと、以前の認証の記録を残さない", () => {
    const pending = pendingOf(some(a1), set(tag("Login")), authentication(a1, 0));
    const req = requestOf(set(tag("SelectAccount")), pending);
    const ctx = contextOf(sessionOf([a1, 0], [a2, 0]), set(a1, a2));
    const switched = evaluate("selectAccount", [req, some("h1"), a2, ctx, 1]);
    expect(fieldOf(pendingAfter(advanceOf(switched)), "authenticated")).toEqual(none);
    const same = evaluate("selectAccount", [req, some("h1"), a1, ctx, 1]);
    expect(fieldOf(pendingAfter(advanceOf(same)), "authenticated")).toEqual(authentication(a1, 0));
  });
});

describe("max_age の判定: 発行の履歴", () => {
  const code = (account: string): Value => record({ account, client: "c1", source: tag("Preregistered"), scopes: set(tag("Openid")), redirectUri: "https://client.example/callback", codeChallenge: { kind: "variant", tag: "Some", payload: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM" }, nonce: none, authTime: 4, expiresAt: 9, state: tag("Issued") });
  const issuanceFor = (authenticated: Value, account = a1): Value => evaluate("issuanceOf", ["q1", "b1", some("h1"), code(account), "k1", sessionOf([account, 4]), 5, authenticated]);

  it("リクエスト内の認証の時刻を、発行の履歴に記録する", () => {
    expect(fieldOf(issuanceFor(authentication(a1, 2)), "authenticatedAt")).toEqual(some(2));
  });

  it("リクエスト内の認証が無いか、発行したアカウントと異なる認証なら、記録しない", () => {
    expect(fieldOf(issuanceFor(none), "authenticatedAt")).toEqual(none);
    expect(fieldOf(issuanceFor(authentication(a2, 2)), "authenticatedAt")).toEqual(none);
  });

  it("操作待ちのリクエストの状態から、認証の記録を取り出す", () => {
    const pending = record({ selected: some(a1), done: set(tag("Login")), authenticated: authentication(a1, 3) });
    expect(evaluate("authenticatedOf", [withPayload("Pending", pending)])).toEqual(authentication(a1, 3));
    expect(evaluate("authenticatedOf", [withPayload("Issued", "k1")])).toEqual(none);
    expect(evaluate("authenticatedOf", [withPayload("Failed", withPayload("Redirected", tag("AccessDenied")))])).toEqual(none);
  });
});
