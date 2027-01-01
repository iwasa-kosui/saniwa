import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { runQuint, verdictOf } from "../src/cli/quint.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Module } from "../src/ir/ir.ts";
import { generateScopeQuints } from "../src/pipeline.ts";
import { digestOf } from "../generated/typescript/std.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { responseScenarioOf, unknownClientStart } from "./support/response-scenario.ts";

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const none = tag("None");
const some = (v: Value): Value => tag("Some", v);
const set = (...items: readonly Value[]): Value => ({ kind: "set", items: [...items] });

const uri = "https://client.example/callback";
const code = "code-1".padEnd(43, "x");

const pending = (selected: Value = none, done: readonly string[] = []): Value =>
  tag("Pending", record({ selected, done: set(...done.map((d) => tag(d))), authenticated: none }));

const request = (changed: Readonly<Record<string, Value>> = {}): Value =>
  record({
    binding: "h1", client: "c1", source: tag("Preregistered"), redirectUri: uri, scopes: set(tag("Openid")), prompts: set(), maxAge: none, idTokenHint: none,
    codeChallenge: none, nonce: none, clientState: some("s1"), expiresAt: 4, state: pending(), ...changed,
  });

const context = (session: readonly (readonly [string, number])[] = [], accounts: readonly string[] = ["a1", "a2"]): Value =>
  record({ accounts: set(...accounts), session: { kind: "map", entries: session.map(([a, at]) => [a, at]) }, consents: set() });

const respond = (changed: Readonly<Record<string, Value>> = {}): string => {
  const r = evaluateFn(sessionModule, referenceExterns, "authorizationResponse", [
    record({ request: some(request()), presented: some("h1"), context: context(), now: 0, issued: none, refusal: none, ...changed }),
  ]);
  if (!r.ok) throw new Error(r.error.message);
  return key(r.value);
};

const errorPage = (reason: string): string => key(tag("ShowError", record({ status: 400, reason: tag(reason) })));
const interact = (screen: Value, refusal: Value = none): string => key(tag("Interact", record({ status: 200, client: "c1", discovered: none, screen, refusal })));

const states: readonly (readonly [string, Value])[] = [
  ["操作待ち", pending()],
  ["発行済み", tag("Issued", digestOf(code))],
  ["リダイレクトする失敗", tag("Failed", tag("Redirected", tag("AccessDenied")))],
  ["リダイレクトしない失敗", tag("Failed", tag("NotRedirected", tag("UnknownClient")))],
];

describe("リクエストの Cookie が一致しないブラウザと、存在しないリクエストへの応答", () => {
  it.each(states)("%s のリクエストでも、状態を知らせない同じ画面を返す", (_name, state) => {
    for (const refusal of [none, some(tag("WrongBrowser")), some(tag("NotPending"))]) {
      for (const issued of [none, some(code)]) {
        for (const presented of [none, some("h2")]) {
          expect(respond({ request: some(request({ state })), presented, refusal, issued })).toBe(errorPage("UnknownRequest"));
        }
      }
    }
  });

  it("存在しないリクエストの識別子にも、同じ画面を返す", () => {
    expect(respond({ request: none })).toBe(errorPage("UnknownRequest"));
  });
});

describe("操作待ちのリクエストへの応答", () => {
  const loggedIn = context([["a1", 0]]);

  it("認証が必要なら、ログインの画面を返し、拒否の後ならその理由も含める", () => {
    expect(respond()).toBe(interact(tag("Login", tag("AnyAccount"))));
    expect(respond({ refusal: some(tag("UnknownAccount")) })).toBe(interact(tag("Login", tag("AnyAccount")), some(tag("UnknownAccount"))));
  });

  it("ログインの画面は、必須のアカウントと候補を区別する", () => {
    const relogin = { prompts: set(tag("Login")) };
    expect(respond({ request: some(request({ idTokenHint: some("a2") })) })).toBe(interact(tag("Login", tag("Required", "a2"))));
    expect(respond({ request: some(request({ ...relogin, state: pending(some("a1")) })), context: loggedIn })).toBe(interact(tag("Login", tag("Required", "a1"))));
    expect(respond({ request: some(request(relogin)), context: loggedIn })).toBe(interact(tag("Login", tag("Suggested", "a1"))));
  });

  it("同意が必要なら、アカウントと scope を持つ同意の画面を返す", () => {
    expect(respond({ context: loggedIn })).toBe(interact(tag("Consent", record({ account: some("a1"), scopes: set(tag("Openid")) }))));
  });

  it("アカウントの選択が必要なら、ログイン済みのアカウントを持つ画面を返す", () => {
    expect(respond({ context: context([["a1", 0], ["a2", 0]]) })).toBe(interact(tag("SelectAccount", set("a1", "a2"))));
  });

  it("選択の画面には、id_token_hint と異なるアカウントを出さない", () => {
    const hinted = some(request({ prompts: set(tag("SelectAccount")), idTokenHint: some("a1") }));
    expect(respond({ request: hinted, context: context([["a1", 0], ["a2", 0]]) })).toBe(interact(tag("SelectAccount", set("a1"))));
  });

  it("選択できるアカウントが無ければ、選択を求めずに認証を求める", () => {
    const hinted = some(request({ prompts: set(tag("SelectAccount")), idTokenHint: some("a1") }));
    expect(respond({ request: hinted, context: context([["a2", 0]]) })).toBe(interact(tag("Login", tag("Required", "a1"))));
  });

  it("同意の画面の表示後に対象アカウントが替わったら、表示したアカウントの同意を受け付けない", () => {
    const consentBy = (account: string): string => {
      const r = evaluateFn(sessionModule, referenceExterns, "giveConsent", [request(), some("h1"), account, context([["a2", 0]]), 0]);
      if (!r.ok) throw new Error(r.error.message);
      return key(r.value);
    };
    expect(consentBy("a1")).toBe(key(tag("Err", tag("AccountMismatch"))));
    expect(consentBy("a2")).toContain("Ok");
  });

  it("登録が必要なら、登録の画面を返す", () => {
    expect(respond({ request: some(request({ prompts: set(tag("Create")) })) })).toBe(interact(tag("Create")));
  });

  it("必要な操作が済んでいれば、発行の完了を求める", () => {
    const ready = record({ accounts: set("a1"), session: { kind: "map", entries: [["a1", 0]] }, consents: set(record({ account: "a1", client: "c1", source: tag("Preregistered"), scope: tag("Openid") })) });
    expect(respond({ context: ready })).toBe(key(tag("Complete", record({ discovered: none }))));
    expect(respond({ context: ready, refusal: some(tag("NotNextOperation")) })).toBe(key(tag("Complete", record({ discovered: none }))));
  });
});

describe("発行済みと失敗済みのリクエストへの応答", () => {
  const issuedRequest = some(request({ state: tag("Issued", digestOf(code)) }));

  it("発行した操作の応答だけが、認可コードを返す", () => {
    expect(respond({ request: issuedRequest, issued: some(code) })).toContain("CodeIssued");
    expect(respond({ request: issuedRequest })).toBe(errorPage("AlreadyCompleted"));
    expect(respond({ request: issuedRequest, issued: some("code-2".padEnd(43, "x")), refusal: some(tag("NotPending")) })).toBe(errorPage("AlreadyCompleted"));
  });

  it("失敗は、宛先を信頼できればリダイレクトし、信頼できなければ画面で返す", () => {
    expect(respond({ request: some(request({ state: tag("Failed", tag("Redirected", tag("AccessDenied"))) })) })).toContain("access_denied");
    expect(respond({ request: some(request({ state: tag("Failed", tag("NotRedirected", tag("UnknownClient"))) })) })).toBe(errorPage("UnknownClient"));
  });
});

describe("認可リクエストの宛先の読み取り", () => {
  const run = (fn: string, ...args: readonly Value[]): Value => {
    const r = evaluateFn(sessionModule, referenceExterns, fn, args);
    if (!r.ok) throw new Error(r.error.message);
    return r.value;
  };
  const read = (client: Value, redirectUri: Value): string => key(run("readDestination", client, redirectUri));
  const destination = (client: string): string => key(tag("Ok", record({ client, redirectUri: uri })));
  const unreadable = (reason: string): string => key(tag("Err", tag(reason)));

  it("client_id と redirect_uri の両方を読み取れたら、宛先にする", () => {
    expect(read(some("c1"), some(uri))).toBe(destination("c1"));
  });

  it.each([
    ["client_id だけを読み取れない", none, some(uri), "UnknownClient"],
    ["redirect_uri だけを読み取れない", some("c1"), none, "MismatchedRedirectUri"],
    ["両方とも読み取れない", none, none, "UnknownClient"],
  ] as const)("%s場合は、その理由の 400 の画面にする", (_name, client, redirectUri, reason) => {
    expect(read(client, redirectUri)).toBe(unreadable(reason));
    expect(key(run("errorPage", tag(reason)))).toBe(key(record({ status: 400, reason: tag(reason) })));
  });

  it("未登録の client_id は宛先として読み取り、開始の操作が、読み取れない場合と同じ 400 の画面を返す", () => {
    expect(read(some("cx"), some(uri))).toBe(destination("cx"));
    const lowered = lowerActions(sessionModule, implementationOptions);
    if (!lowered.ok) throw new Error(JSON.stringify(lowered.error));
    const step = responseScenarioOf(lowered.value.module).find((s) => s.label === unknownClientStart);
    if (step === undefined) throw new Error("手順がありません");
    const r = evaluateFn(lowered.value.module, referenceExterns, step.fn, step.args);
    if (!r.ok) throw new Error(r.error.message);
    expect(key(r.value)).toBe(step.expected);
  });
});

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "saniwa-authorization-response-"));
afterAll(() => fs.rmSync(directory, { recursive: true, force: true }));

describe("失敗した操作の履歴", () => {
  it("リクエストの Cookie が一致しない操作でリクエストが失敗しても、foreignBrowserDenied の違反になる", { timeout: 120_000 }, async () => {
    const mutant = mutants.find((m) => m.name === "acceptForeignHintMismatch");
    const scope = sessionModule.scopes.find((s) => s.name === "foreignBrowserHint");
    if (mutant === undefined || scope === undefined) throw new Error("変異か検査範囲がありません");
    const mutated: Module = mutant.apply(sessionModule);
    const generated = generateScopeQuints(mutated, scope);
    if (!generated.ok) throw new Error(JSON.stringify(generated.error));
    const source = generated.value.map((g) => g.output.source).find((s) => s.includes("val foreignBrowserDenied ="));
    if (source === undefined) throw new Error("不変条件を含む生成物がありません");
    const file = path.join(directory, "foreignBrowserHint.qnt");
    fs.writeFileSync(file, source);
    const run = await runQuint(
      ["run", file, "--backend=typescript", "--invariant", "foreignBrowserDenied", "--max-steps", "4", "--max-samples", "2000", "--seed", "1"],
      { timeoutMs: 60_000 },
    );
    expect(verdictOf(run)).toBe("violated");
  });
});
