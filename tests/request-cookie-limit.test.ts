import { describe, expect, it } from "vitest";
import * as runtime from "../generated/typescript/runtime.ts";
import * as session from "../generated/typescript/session.ts";
import { standardExterns } from "../generated/typescript/standard.ts";
import { digestOf } from "../generated/typescript/std.ts";
import { sessionModule } from "../models/session/index.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Module } from "../src/ir/ir.ts";

const lowered = lowerActions(sessionModule, implementationOptions);
if (!lowered.ok) throw new Error(JSON.stringify(lowered.error));
const model = lowered.value.module;

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const none = tag("None");
const some = (v: Value): Value => tag("Some", v);
const set = (...items: readonly Value[]): Value => ({ kind: "set", items: [...items] });
const map = (entries: readonly (readonly [Value, Value])[]): Value => ({ kind: "map", entries: entries.map(([k, v]) => [k, v]) });

const withLimit = (limit: number): Module => ({
  ...model,
  consts: model.consts.map((c) => (c.name === "requestCookieLimit" ? { ...c, value: { kind: "int", value: limit } } : c)),
});
const evaluateIn = (m: Module, fn: string, ...args: readonly Value[]): Value => {
  const r = evaluateFn(m, referenceExterns, fn, args);
  if (!r.ok) throw new Error(`${fn}: ${r.error.message}`);
  return r.value;
};

const now = 100;
const pending = tag("Pending", record({ selected: none, done: set(), authenticated: none }));
const bindingOf = (rid: string): string => `binding-${rid}`;
const request = (rid: string, expiresAt: number, state: Value = pending): readonly [Value, Value] => [
  rid,
  record({
    binding: bindingOf(rid), client: "c1", source: tag("Preregistered"), redirectUri: "https://client.example/callback", scopes: set(tag("Openid")), prompts: set(), maxAge: none, idTokenHint: none,
    codeChallenge: none, nonce: none, clientState: none, expiresAt, state,
  }),
];
const cookie = (rid: string, presented: Value = some(bindingOf(rid))): readonly [Value, Value] => [rid, presented];
const issuedCookie = some(record({ secret: "request-1".padEnd(43, "x"), maxAge: 1 }));

type Situation = {
  readonly requests: readonly (readonly [Value, Value])[];
  readonly cookies: readonly (readonly [Value, Value])[];
  readonly limit?: number;
  readonly started?: string;
  readonly issued?: Value;
};
const removedIn = ({ requests, cookies, limit = 3, started = "started", issued = issuedCookie }: Situation): string =>
  key(evaluateIn(withLimit(limit), "removedRequestCookies", map(requests), map(cookies), started, now, issued));
const keyOf = (...rids: readonly string[]): string => key(set(...rids));

describe("リクエストの Cookie の本数の上限", () => {
  const four = [request("a", 104), request("b", 103), request("c", 102), request("d", 101)];

  it("上限の設定は、2以上49以下だけを許す", () => {
    expect([1, 2, 49, 50].map((limit) => evaluateIn(model, "requestCookieLimitAllowed", limit))).toEqual([false, true, true, false]);
  });

  it("発行する1本を含めて上限ちょうどなら削除させず、1本超えると期限の最も早い Cookie だけを削除させる", () => {
    const sent = (count: number) => ({ requests: four, cookies: four.slice(0, count).map(([rid]) => cookie(String(rid))) });
    expect(removedIn(sent(2))).toBe(keyOf());
    expect(removedIn(sent(3))).toBe(keyOf("c"));
    expect(removedIn(sent(4))).toBe(keyOf("c", "d"));
  });

  it("Cookie を発行しない開始は、送られた Cookie だけを上限に収める", () => {
    const sent = (count: number) => ({ requests: four, cookies: four.slice(0, count).map(([rid]) => cookie(String(rid))), issued: none });
    expect(removedIn(sent(3))).toBe(keyOf());
    expect(removedIn(sent(4))).toBe(keyOf("d"));
  });

  it("識別子と Cookie の並び順によらず、期限だけで順序を決める", () => {
    const expiries: readonly (readonly [string, number])[] = [["z", 101], ["a", 102], ["m", 103]];
    const requests = expiries.map(([rid, at]) => request(rid, at));
    for (const order of [["z", "a", "m"], ["m", "a", "z"], ["a", "m", "z"]]) {
      expect(removedIn({ requests, cookies: order.map((rid) => cookie(rid)) })).toBe(keyOf("z"));
    }
  });

  it("期限が同じ Cookie は、残せる本数を超えるとまとめて削除させ、超えなければ残す", () => {
    const requests = [request("new", 110), request("b", 105), request("c", 105)];
    const cookies = [cookie("new"), cookie("b"), cookie("c")];
    expect(removedIn({ requests, cookies })).toBe(keyOf("b", "c"));
    expect(removedIn({ requests, cookies, limit: 4 })).toBe(keyOf());
  });

  it("上限が49本でも、50本目の開始で最も古い1本だけを削除させる", () => {
    const rids = Array.from({ length: 49 }, (_, i) => `r${i}`);
    const requests = rids.map((rid, i) => request(rid, 101 + i));
    expect(removedIn({ requests, cookies: rids.slice(1).map((rid) => cookie(rid)), limit: 49 })).toBe(keyOf());
    expect(removedIn({ requests, cookies: rids.map((rid) => cookie(rid)), limit: 49 })).toBe(keyOf("r0"));
  });
});

describe("残すリクエストの Cookie と、本数の上限の定義の一致", () => {
  type Sent = { readonly rid: string; readonly expiresAt: number; readonly kind: "valid" | "unknown" | "mismatched" | "unreadable" | "finished" };
  const kinds = ["valid", "valid", "valid", "valid", "valid", "unknown", "mismatched", "unreadable", "finished"] as const;
  const randomOf = (seed: number) => {
    let state = seed;
    return (bound: number): number => {
      state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
      return Math.floor((state / 4_294_967_296) * bound);
    };
  };
  const shuffled = <T>(items: readonly T[], below: (bound: number) => number): readonly T[] =>
    items.reduce<readonly T[]>((placed, item) => {
      const at = below(placed.length + 1);
      return [...placed.slice(0, at), item, ...placed.slice(at)];
    }, []);
  const presentedOf = ({ rid, kind }: Sent): Value => (kind === "unreadable" ? none : some(kind === "mismatched" ? "another" : bindingOf(rid)));
  const permutations = <T>(items: readonly T[]): readonly (readonly T[])[] =>
    items.length === 0 ? [[]] : items.flatMap((item, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]));

  const byDefinition = (sent: readonly Sent[], excluded: string, capacity: number): readonly string[] => {
    const counted = sent.filter(({ rid, kind, expiresAt }) => rid !== excluded && kind === "valid" && now < expiresAt);
    return counted.filter((one) => counted.filter((other) => other.expiresAt >= one.expiresAt).length <= capacity).map(({ rid }) => rid);
  };
  const rules = session.create(standardExterns, session.modelConfig);
  const generatedRequest = (rid: string, expiresAt: number, finished: boolean): readonly [session.RequestId, session.AuthRequest] => [
    session.RequestId.from(rid),
    session.AuthRequest.of({
      binding: session.RequestBindingId.from(bindingOf(rid)), client: session.ClientId.from("c1"), source: session.RegistrationSource.Preregistered, redirectUri: session.RedirectUri.from("https://client.example/callback"),
      scopes: runtime.ValueSet.of(), prompts: runtime.ValueSet.of(), maxAge: runtime.none(), idTokenHint: runtime.none(), codeChallenge: runtime.none(), nonce: runtime.none(),
      clientState: runtime.none(), expiresAt: runtime.int(expiresAt),
      state: finished ? session.RequestState.Issued(session.CodeId.from("k1")) : session.RequestState.Pending(session.initialPending),
    }),
  ];

  const expectDefinition = (sent: readonly Sent[], excluded: string, capacity: number): void => {
    const label = JSON.stringify({ sent, excluded, capacity });
    const expected = byDefinition(sent, excluded, capacity);
    const recorded = sent.filter(({ kind }) => kind !== "unknown");
    const evaluated = evaluateIn(
      model, "retainedRequestCookies",
      map(recorded.map(({ rid, expiresAt, kind }) => request(rid, expiresAt, kind === "finished" ? tag("Issued", "k1") : pending))),
      map(sent.map((one) => cookie(one.rid, presentedOf(one)))), excluded, now, capacity,
    );
    expect(key(evaluated), label).toBe(keyOf(...expected));
    const generated = rules.retainedRequestCookies(
      runtime.ValueMap.from(recorded.map(({ rid, expiresAt, kind }) => generatedRequest(rid, expiresAt, kind === "finished"))),
      runtime.ValueMap.from(sent.map(({ rid, kind }) => [
        session.RequestId.from(rid),
        kind === "unreadable" ? runtime.none<session.RequestBindingId>() : runtime.some(session.RequestBindingId.from(kind === "mismatched" ? "another" : bindingOf(rid))),
      ] as const)),
      session.RequestId.from(excluded), runtime.int(now), runtime.int(capacity),
    );
    expect([...generated].toSorted(), label).toEqual([...expected].toSorted());
  };

  it("乱数で作った Cookie を、どの順に調べても、定義と同じ Cookie を残す", () => {
    const below = randomOf(20_270_101);
    let dropped = 0;
    for (let n = 0; n < 1_500; n += 1) {
      const spread = 1 + below(12);
      const sent = Array.from({ length: below(13) }, (_, i): Sent => ({ rid: `r${i}`, expiresAt: now - 1 + below(spread + 2), kind: kinds[below(kinds.length)] ?? "valid" }));
      const excluded = `r${below(20)}`;
      const capacity = 1 + below(6);
      dropped += byDefinition(sent, excluded, capacity).length < byDefinition(sent, excluded, sent.length).length ? 1 : 0;
      for (const order of [sent, shuffled(sent, below), shuffled(sent, below)]) expectDefinition(order, excluded, capacity);
    }
    expect(dropped).toBeGreaterThan(300);
  });

  it("5本以下の Cookie の、同じ期限を含むすべての順序で、定義と同じ Cookie を残す", () => {
    for (const expiries of [[1, 2, 3, 4, 5], [1, 1, 2, 2, 3], [1, 2, 2, 2, 3], [1, 1, 1, 1, 1], [1, 3, 3, 3, 3], [1, 1, 2, 3, 3]]) {
      const sent = expiries.map((offset, i): Sent => ({ rid: `r${i}`, expiresAt: now + offset, kind: "valid" }));
      for (const order of permutations(sent)) for (const capacity of [1, 2, 3, 4, 5]) expectDefinition(order, "none", capacity);
    }
  });
});

describe("続行に使えないリクエストの Cookie", () => {
  const valid = [request("a", 104), request("b", 103)];
  const validCookies = [cookie("a"), cookie("b")];

  it.each<readonly [string, readonly (readonly [Value, Value])[], readonly [Value, Value]]>([
    ["記録が無い", [], cookie("x")],
    ["期限ちょうど", [request("x", now)], cookie("x")],
    ["期限を過ぎた", [request("x", now - 1)], cookie("x")],
    ["値が一致しない", [request("x", 110)], cookie("x", some("another"))],
    ["別のリクエストの値を持つ", [request("x", 110)], cookie("x", some(bindingOf("a")))],
    ["値を読み取れない", [request("x", 110)], cookie("x", none)],
    ["発行済み", [request("x", 110, tag("Issued", "k1"))], cookie("x")],
    ["失敗した", [request("x", 110, tag("Failed", tag("Redirected", tag("AccessDenied"))))], cookie("x")],
  ])("%s Cookie は、上限に達していなくても削除させ、ほかの Cookie の本数に数えない", (_label, requests, unusable) => {
    expect(removedIn({ requests, cookies: [unusable] })).toBe(keyOf("x"));
    expect(removedIn({ requests: [...valid, ...requests], cookies: [...validCookies, unusable] })).toBe(keyOf("x"));
  });

  it("でたらめな値の Cookie を何本植え付けても、正規の手続きの Cookie を削除させない", () => {
    const planted = Array.from({ length: 100 }, (_, i) => `p${i}`);
    const requests = [...valid, ...planted.slice(0, 50).map((rid) => request(rid, 200))];
    const cookies = [...validCookies, ...planted.map((rid) => cookie(rid, some("garbage")))];
    expect(removedIn({ requests, cookies })).toBe(keyOf(...planted));
  });

  it("攻撃者が始めた有効なリクエストの値を上限まで植え付けると、正規の古い手続きの Cookie を削除させられる", () => {
    const requests = [...valid, request("p1", 200), request("p2", 200)];
    expect(removedIn({ requests, cookies: [...validCookies, cookie("p1"), cookie("p2")] })).toBe(keyOf("a", "b"));
  });

  it("今回の開始のリクエストの Cookie は、続行に使えなくても削除の対象にせず、本数にも重ねて数えない", () => {
    const sent = { cookies: [...validCookies, cookie("started")] };
    expect(removedIn({ requests: [...valid, request("started", 110)], ...sent })).toBe(keyOf());
    expect(removedIn({ requests: [...valid, request("started", 110, tag("Issued", "k1"))], ...sent, issued: none })).toBe(keyOf());
    expect(removedIn({ requests: valid, ...sent, issued: none })).toBe(keyOf());
  });
});

describe("開始の操作と、削除の指示", () => {
  const rules = session.create(standardExterns, { ...session.modelConfig, requestLifetime: session.Duration.from(600) });
  const uri = session.RedirectUri.from("https://client.example/callback");
  const secretOf = (rid: string): session.RequestSecret => session.RequestSecret.from(digestOf(`secret ${rid}`));
  const empty = session.SessionState.of({
    accounts: runtime.ValueSet.of(), sessions: runtime.ValueMap.of(), consents: runtime.ValueSet.of(), requests: runtime.ValueMap.of(), codes: runtime.ValueMap.of(),
    tokens: runtime.ValueMap.of(), clock: runtime.int(0), settings: session.OpSettings.of({ pkce: session.PkceRequirement.PublicClients }),
  });
  const startIn = (state: session.SessionState, rid: string, sent: readonly string[]) => {
    const outcome = rules.startRequestAction(state, session.StartRequestActionInput.of({
      rid: session.RequestId.from(rid), browser: session.BrowserId.from("b1"),
      requestCookies: runtime.ValueMap.from(sent.map((id) => [session.RequestId.from(id), runtime.some(rules.requestBindingOf(secretOf(id)))] as const)),
      client: session.ClientId.from("c1"), uri, raw: session.PromptParam.from(""), maxAge: runtime.none(), hint: runtime.none(), challenge: runtime.none(),
      nonce: runtime.none(), clientState: runtime.none(), challengeMethod: session.ChallengeMethodParam.from(""), responseType: session.ResponseTypeParam.from("code"),
      scope: session.ScopeParam.from("openid"), requestObject: session.RequestObjectUse.Absent, malformed: false, document: runtime.none(),
      authorizationCode: session.AuthorizationCode.from(digestOf(`code ${rid}`)), requestSecret: secretOf(rid),
    }));
    if (outcome.kind !== "Applied") throw new Error(outcome.kind);
    return outcome.value;
  };
  const at = (state: session.SessionState, clock: number) => session.SessionState.of({ ...state, clock: runtime.int(clock) });

  it("互いの Cookie を知らない同時の開始で上限を超えても、次の開始で上限に収まる", () => {
    const first = startIn(empty, "r1", []);
    const second = startIn(at(first.state, 1), "r2", []);
    const third = startIn(at(second.state, 2), "r3", []);
    expect([first, second, third].map(({ response }) => response.removedCookies.size)).toEqual([0, 0, 0]);
    const next = startIn(at(third.state, 3), "r4", ["r1", "r2", "r3"]);
    expect([...next.response.removedCookies].sort()).toEqual(["r1", "r2"]);
    expect(next.response.requestCookie.kind).toBe("Some");
  });

  it("送られた識別子と今回の識別子の記録だけを読み込んでも、判定できる", () => {
    const first = startIn(empty, "r1", []).state;
    const loaded = (absent: readonly string[]) =>
      session.SessionState.of({ ...at(first, 1), requests: runtime.ValueMap.partial("requests", first.requests, absent.map((rid) => session.RequestId.from(rid))) });
    expect([...startIn(loaded(["r2", "gone"]), "r2", ["r1", "gone"]).response.removedCookies]).toEqual(["gone"]);
    expect(() => startIn(loaded(["r2"]), "r2", ["r1", "gone"])).toThrow(runtime.NotLoaded);
  });
});
