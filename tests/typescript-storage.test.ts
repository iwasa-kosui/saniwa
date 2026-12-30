import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { EntryDb } from "../generated/typescript/entries.ts";
import * as $ from "../generated/typescript/runtime.ts";
import * as s from "../generated/typescript/session.ts";
import { sqliteDb } from "../generated/typescript/sqlite.ts";
import { createProvider, emptyState, memoryStore, standardExterns, standardPlugins } from "../generated/typescript/standard.ts";
import type { Store } from "../generated/typescript/standard.ts";
import { entryStore, seed, tables } from "../generated/typescript/storage.ts";
import { emitGo } from "../src/emit/go/emit.ts";
import { emitJava } from "../src/emit/java/emit.ts";
import { emitRust } from "../src/emit/rust/emit.ts";
import { emitTypeScript } from "../src/emit/typescript/emit.ts";
import { emitStorage } from "../src/emit/typescript/storage.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { implementationOptions } from "../src/cli/options.ts";
import type { Module } from "../src/ir/ir.ts";
import { Ident } from "../src/ir/name.ts";
import { sessionModule } from "../models/session/index.ts";
import { plainParameters } from "./support/parameters.ts";

const ident = (text: string): Ident => {
  const r = Ident.parse(text);
  if (!r.ok) throw new Error("識別子ではありません");
  return r.value;
};

const randomOf = (seed: number) => {
  let a = seed;
  return (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

const verifier = s.CodeVerifier.from("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
const challenge = s.CodeChallenge.from("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"); // RFC 7636 Appendix B
const uri = s.RedirectUri.from("https://client.example/callback");
const client = s.ClientId.from("c1");
const [alice, bob] = [s.AccountId.from("alice"), s.AccountId.from("bob")];
const browser = s.BrowserId.from("browser");
const credentials = s.ClientCredentials.BasicCredentials(s.ClientSecret.from("secret-of-client-1-abcdefghijklmnopqrstuvwx"));
const settings = s.OpSettings.of({ pkce: s.PkceRequirement.AllClients });
const accounts = $.ValueSet.of(alice, bob);
const withAccounts = (state: s.SessionState) => s.SessionState.of({ ...state, accounts: state.accounts.union(accounts) });

const dirs: string[] = [];
const opened: { readonly close: () => void }[] = [];
const open = (location: string) => {
  const db = sqliteDb(location);
  opened.push(db);
  return db;
};
const file = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "saniwa-storage-"));
  dirs.push(dir);
  return path.join(dir, "op.db");
};
afterEach(() => {
  for (const db of opened.splice(0)) db.close();
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

const dump = (db: EntryDb): Promise<readonly string[]> =>
  db.transaction(async (tx) => {
    const rows: string[] = [];
    for (const name of Object.keys(tables)) for (const [k, v] of await tx.readAll(name)) rows.push(`${name} ${k} ${v}`);
    return rows.sort();
  });

/** 読み書きを、表の名前と種類で記録する */
const recorded = (db: EntryDb) => {
  const log: string[] = [];
  const traced: EntryDb = {
    transaction: (run) =>
      db.transaction((tx) =>
        run({
          read: (t, k) => (log.push(`read ${t}`), tx.read(t, k)),
          readAll: (t) => (log.push(`readAll ${t}`), tx.readAll(t)),
          write: (t, k, v) => (log.push(`write ${t}`), tx.write(t, k, v)),
          remove: (t, k) => (log.push(`remove ${t}`), tx.remove(t, k)),
        })),
  };
  return { traced, take: () => log.splice(0) };
};

const providerOf = (store: Store, now = { value: 1_000 }, newId?: () => string) =>
  createProvider(
    { ...standardPlugins(store), clock: () => $.int(now.value), ...(newId === undefined ? {} : { newId }) },
    { ...s.modelConfig, codeLifetime: s.Duration.from(60) },
  );
type Provider = ReturnType<typeof providerOf>;

const issue = async (provider: Provider): Promise<s.CodeId> => {
  const { params: { rid } } = await provider.startRequestAction({
    browser, client, uri, raw: s.PromptParam.from(""), maxAge: $.none(), hint: $.none(), challenge: $.some(challenge), ...plainParameters,
  });
  await provider.loginAction({ rid, actor: browser, account: alice });
  await provider.consentAction({ rid, actor: browser });
  const done = await provider.completeAction({ rid });
  expect(done.outcome.kind).toBe("Applied");
  return standardExterns.digestCode(done.params.authorizationCode);
};
const exchange = (provider: Provider, codeId: s.CodeId) => provider.exchangeAction({ codeId, client, credentials, uri, verifier: $.some(verifier) });

describe("要素ごとの保存先", () => {
  it("操作の列をランダムに実行しても、状態を丸ごと持つ保存先と、結果も状態も一致する", async () => {
    const random = randomOf(20_261_230);
    const choose = <T>(items: readonly T[]): T => {
      const found = items[Math.floor(random() * items.length)];
      if (found === undefined) throw new Error("候補がありません");
      return found;
    };
    const memory = memoryStore(withAccounts(emptyState({ settings })));
    const db = open(file());
    const entries = entryStore(db, { settings });
    await seed(entries, withAccounts);
    const now = { value: 1_000 };
    const counter = () => {
      let n = 0;
      return () => `id-${String((n += 1)).padStart(40, "0")}`;
    };
    const pair = [providerOf(memory, now, counter()), providerOf(entries, now, counter())] as const;
    const rids = [s.RequestId.from("unknown")];
    const codes = [s.CodeId.from("unknown")];
    const kinds = new Set<string>();
    const browsers = [browser, s.BrowserId.from("other")];
    const steps: readonly (() => (p: Provider) => Promise<{ readonly params: object; readonly outcome: { readonly kind: string } }>)[] = [
      () => {
        const input = {
          browser: choose(browsers), client, uri, raw: s.PromptParam.from(choose(["", "", "login", "consent", "none", "create", "select_account", "bad"])),
          maxAge: choose([$.none<s.Duration>(), $.some(s.Duration.from(10))]), hint: choose([$.none<s.AccountId>(), $.some(alice)]), challenge: $.some(challenge), ...plainParameters,
        };
        return (p) => p.startRequestAction(input);
      },
      () => { const input = { rid: choose(rids), actor: choose(browsers), account: choose([alice, bob]) }; return (p) => p.loginAction(input); },
      () => { const input = { rid: choose(rids), actor: choose(browsers), account: choose([alice, bob]) }; return (p) => p.selectAccountAction(input); },
      () => { const input = { rid: choose(rids), actor: choose(browsers), account: s.AccountId.from(choose(["alice", "new-1", "new-2"])) }; return (p) => p.registerAction(input); },
      () => { const input = { rid: choose(rids), actor: choose(browsers) }; return (p) => p.consentAction(input); },
      () => { const input = { rid: choose(rids), actor: choose(browsers) }; return (p) => p.cancelAction(input); },
      () => { const input = { rid: choose(rids) }; return (p) => p.completeAction(input); },
      () => { const input = { browser: choose(browsers), account: choose([alice, bob]) }; return (p) => p.logoutAction(input); },
      () => { const codeId = choose(codes); return (p) => exchange(p, codeId); },
    ];
    for (let i = 0; i < 1_500; i += 1) {
      const step = choose(steps)();
      const [expected, actual] = [await step(pair[0]), await step(pair[1])];
      expect(actual.params, `${i} 手目`).toEqual(expected.params);
      expect(actual.outcome.kind, `${i} 手目`).toBe(expected.outcome.kind);
      if (expected.outcome.kind === "Refused") expect(actual.outcome).toEqual(expected.outcome);
      kinds.add(expected.outcome.kind);
      if ("rid" in expected.params) rids.push(expected.params.rid as s.RequestId);
      if ("authorizationCode" in expected.params) {
        const code = standardExterns.digestCode(expected.params.authorizationCode as s.AuthorizationCode);
        if (memory.current().codes.has(code)) codes.push(code);
      }
      if (rids.length > 6) rids.splice(1, 1);
      if (codes.length > 6) codes.splice(1, 1);
      now.value += choose([0, 0, 1, 20]);
    }
    expect([...kinds].sort()).toEqual(["Applied", "AppliedWithError", "NotApplicable", "Refused"]);

    const copy = open(file());
    await seed(entryStore(copy, { settings }), (empty) => {
      const now = memory.current();
      return s.SessionState.of({
        ...empty,
        accounts: empty.accounts.union(now.accounts),
        consents: empty.consents.union(now.consents),
        sessions: [...now.sessions].reduce((acc, [k, v]) => acc.put(k, v), empty.sessions),
        requests: [...now.requests].reduce((acc, [k, v]) => acc.put(k, v), empty.requests),
        codes: [...now.codes].reduce((acc, [k, v]) => acc.put(k, v), empty.codes),
        tokens: [...now.tokens].reduce((acc, [k, v]) => acc.put(k, v), empty.tokens),
      });
    });
    expect(await dump(db)).toEqual(await dump(copy));
  }, 60_000);

  it("どの操作も、表をまるごと読まず、変わった要素だけを書く", async () => {
    const { traced, take } = recorded(open(":memory:"));
    const store = entryStore(traced, { settings });
    await seed(store, withAccounts);
    const provider = providerOf(store);
    take();
    const code = await issue(provider);
    expect(take().filter((x) => x.startsWith("readAll"))).toEqual([]);
    await exchange(provider, code);
    expect(take()).toEqual(["read codes", "read tokens", "write codes", "write tokens"]);
    expect((await exchange(provider, code)).outcome.kind).toBe("AppliedWithError");
    expect(take()).toEqual(["read codes", "read tokens", "write tokens"]);
    expect((await exchange(provider, s.CodeId.from("unknown"))).outcome.kind).toBe("NotApplicable");
    expect(take()).toEqual(["read codes"]);
  });

  it("閉じて開き直しても、発行したコードを交換でき、再提示を検出する", async () => {
    const location = file();
    const first = sqliteDb(location);
    const store = entryStore(first, { settings });
    await seed(store, withAccounts);
    const code = await issue(providerOf(store));
    first.close();
    const again = providerOf(entryStore(open(location), { settings }));
    expect((await exchange(again, code)).outcome.kind).toBe("Applied");
    expect((await exchange(again, code)).outcome.kind).toBe("AppliedWithError");
  });

  it("別々の接続から同じコードを同時に交換しても、成功は1回だけになる", async () => {
    const location = file();
    const db = open(location);
    const store = entryStore(db, { settings });
    await seed(store, withAccounts);
    const code = await issue(providerOf(store));
    const results = await Promise.all(Array.from({ length: 10 }, () => exchange(providerOf(store), code)));
    expect(results.filter((r) => r.outcome.kind === "Applied")).toHaveLength(1);
    expect((await dump(db)).filter((row) => row.startsWith("tokens")).map((row) => row.includes("Revoked"))).toEqual([true]);
    expect((await exchange(providerOf(entryStore(open(location), { settings })), code)).outcome.kind).toBe("AppliedWithError");
  });

  it("途中で失敗すれば、書き込みをすべて取り消し、次の操作を続けられる", async () => {
    const db = open(":memory:");
    await seed(entryStore(db, { settings }), withAccounts);
    const code = await issue(providerOf(entryStore(db, { settings })));
    const before = await dump(db);
    const broken: EntryDb = {
      transaction: (run) =>
        db.transaction((tx) => run({ ...tx, write: (t, k, v) => (t === "tokens" ? Promise.reject(new Error("書けません")) : tx.write(t, k, v)) })),
    };
    await expect(exchange(providerOf(entryStore(broken, { settings })), code)).rejects.toThrow("書けません");
    expect(await dump(db)).toEqual(before);
    expect((await exchange(providerOf(entryStore(db, { settings })), code)).outcome.kind).toBe("Applied");
  });

  it("集合や Map を丸ごと置き換えると、読み込んでいなかった古い要素も消す", async () => {
    const db = open(":memory:");
    const store = entryStore(db, { settings });
    const sessionsOf = (id: s.BrowserId, account: s.AccountId) => $.ValueMap.of([id, $.ValueMap.of([account, $.int(1)] as const)] as const);
    await seed(store, (state) => s.SessionState.of({ ...state, accounts: $.ValueSet.of(alice), sessions: sessionsOf(browser, alice) }));
    await seed(store, (state) => s.SessionState.of({ ...state, accounts: $.ValueSet.of(bob), sessions: sessionsOf(s.BrowserId.from("other"), bob) }));
    expect(await dump(db)).toEqual(['accounts "bob" true', 'sessions "other" [["bob",1]]']);
  });

  it("壊れた値を読まずに失敗する", async () => {
    const db = open(":memory:");
    await db.transaction((tx) => tx.write("codes", JSON.stringify("code"), JSON.stringify({ account: "alice" })));
    await expect(exchange(providerOf(entryStore(db, { settings })), s.CodeId.from("code"))).rejects.toThrow(TypeError);
  });

  it("秘密を含む型を状態に置くモデルは、保存の定義を作れない", () => {
    const lowered = lowerActions(sessionModule, { environment: implementationOptions.environment });
    if (!lowered.ok) throw new Error("変換に失敗しました");
    const types = lowered.value.module.types.map((t) => (t.name === "TokenId" ? { kind: "string", name: t.name, secret: true } : t)) as typeof lowered.value.module.types;
    const r = emitStorage({ ...lowered.value, module: { ...lowered.value.module, types } });
    expect(r.ok ? [] : r.error.map((e) => e.reason)).toEqual(["秘密の値は、平文で保存できないため、状態に置けません"]);
  });
});

describe("保存できない状態", () => {
  it("集合でも Map でもない状態変数を操作が変えるモデルは、どの言語でも保存の定義を作れない", () => {
    const settings = ident("settings");
    const changed: Module = {
      ...sessionModule,
      actions: sessionModule.actions.map((a) => (a.name === "logoutAction" ? { ...a, steps: [...a.steps, { kind: "assign", variable: settings, value: { kind: "ref", name: settings } }] } : a)),
    };
    for (const emit of [emitTypeScript, emitGo, emitJava, emitRust]) {
      const r = emit(changed, implementationOptions);
      expect(r.ok ? [] : r.error).toContainEqual({ target: "状態変数 settings", reason: "操作 logoutAction が変えるので、集合か Map にしなければ保存できません" });
    }
  });

  it("対になっていないサロゲートを含む識別子を作れない", () => {
    expect(s.AccountId.from("絵文字😀")).toBe("絵文字😀");
    for (const text of ["\ud83d", "a\ude00", "\ude00\ud83d"]) expect(() => s.AccountId.from(text)).toThrow("サロゲート");
  });
});

describe("一部だけを読み込んだ集合と Map", () => {
  it("読み込んでいない要素と全体の参照を、無いと答えずに失敗にする", () => {
    const set = $.ValueSet.partial("t", ["a"], ["b"]);
    expect([set.has("a"), set.has("b")]).toEqual([true, false]);
    for (const f of [() => set.has("c"), () => set.size, () => [...set], () => set.filter(() => true), () => set.some(() => true), () => $.equals(set, set)]) {
      expect(f).toThrow($.NotLoaded);
    }
    expect(set.union($.ValueSet.of("b", "c")).has("c")).toBe(true);
    expect(set.exclude($.ValueSet.of("a", "c")).has("c")).toBe(false);
    const map = $.ValueMap.partial("t", [["a", 1]], ["b"]);
    expect([map.get("a"), map.has("b"), map.keys().has("b"), map.put("c", 3).get("c")]).toEqual([1, false, false, 3]);
    for (const f of [() => map.get("c"), () => map.keys().has("c"), () => map.size, () => [...map], () => [...map.keys()]]) expect(f).toThrow($.NotLoaded);
  });
});
