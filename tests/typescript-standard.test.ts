import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as $ from "../generated/typescript/runtime.ts";
import * as s from "../generated/typescript/session.ts";
import { createProvider, emptyState, memoryStore, standardExterns, standardPlugins } from "../generated/typescript/standard.ts";
import * as std from "../generated/typescript/std.ts";
import { plainParameters } from "./support/parameters.ts";

const verifier = s.CodeVerifier.from("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
const challenge = s.CodeChallenge.from("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"); // RFC 7636 Appendix B
const uri = s.RedirectUri.from("https://client.example/callback");
const [client, browser, account] = [s.ClientId.from("c1"), s.BrowserId.from("browser"), s.AccountId.from("alice")];
const secret = s.ClientCredentials.BasicCredentials(s.ClientSecret.from("secret-of-client-1-abcdefghijklmnopqrstuvwx"));

const setup = (codeLifetime = 60) => {
  let now = 1_000;
  const initial = emptyState({ settings: s.OpSettings.of({ pkce: s.PkceRequirement.AllClients }) });
  const store = memoryStore(s.SessionState.of({ ...initial, accounts: $.ValueSet.of(account) }));
  const provider = createProvider({ ...standardPlugins(store), clock: () => $.int(now) }, { ...s.modelConfig, codeLifetime: s.Duration.from(codeLifetime) });
  const issue = async (): Promise<s.CodeId> => {
    const { params: { rid } } = await provider.startRequestAction({
      browser, client, uri, raw: s.PromptParam.from(""), maxAge: $.none(), hint: $.none(), challenge: $.some(challenge), ...plainParameters,
    });
    const kinds = [
      (await provider.loginAction({ rid, actor: browser, account })).outcome.kind,
      (await provider.consentAction({ rid, actor: browser })).outcome.kind,
    ];
    expect(kinds).toEqual(["Applied", "Applied"]);
    const done = await provider.completeAction({ rid });
    expect(done.outcome.kind).toBe("Applied");
    return standardExterns.digestCode(done.params.authorizationCode);
  };
  const exchange = (codeId: s.CodeId, credentials: s.ClientCredentials = secret) =>
    provider.exchangeAction({ codeId, client, credentials, uri, verifier: $.some(verifier) });
  return { store, provider, issue, exchange, advance: (seconds: number) => { now += seconds; } };
};

describe("TypeScript の標準プラグイン", () => {
  it("S256 を、RFC 7636 の例と同じ値に計算する", () => {
    expect(s.create(standardExterns, s.modelConfig).s256Challenge(verifier)).toBe(challenge);
    expect(() => std.asciiBytes("あ")).toThrow("ASCII");
  });

  it("URI の解釈が、契約のテストベクターとすべて一致する", () => {
    const file: { readonly vectors: readonly { readonly input: string; readonly ok?: Readonly<Record<string, string | boolean | null>>; readonly error?: string }[] } =
      JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "vectors", "uri-interpretation.json"), "utf8"));
    const plain = (v: unknown): unknown => (typeof v === "object" && v !== null && "kind" in v ? ("value" in v ? v.value : null) : v);
    for (const { input, ok, error } of file.vectors) {
      const r = standardExterns.interpretUri(input as s.RedirectUri);
      expect(r.kind === "Ok" ? { ok: Object.fromEntries(Object.entries(r.value).map(([k, v]) => [k, plain(v)])) } : { error: r.value }, input).toEqual(ok === undefined ? { error } : { ok });
    }
    expect(file.vectors.length).toBeGreaterThan(100);
  });

  it("識別子は重複せず、時計は現在の秒を返す", () => {
    const ids = Array.from({ length: 1000 }, std.randomId);
    expect(new Set(ids).size).toBe(1000);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{43}$/u);
    expect(Math.abs(std.systemClock() - Date.now() / 1000)).toBeLessThan(2);
  });
});

describe("TypeScript の標準の実行層", () => {
  it("初めて来たブラウザが、ログインと同意を経てコードを交換できる", async () => {
    const { store, issue, exchange } = setup();
    const { params, outcome } = await exchange(await issue());
    expect(outcome.kind).toBe("Applied");
    expect(store.current().tokens.get(standardExterns.digestToken(params.accessToken))).toMatchObject({ account, client, state: { kind: "Active" } });
  });

  it("同じコードを同時に交換しても、成功は1回だけで、再提示がトークンを失効させる", async () => {
    const { store, issue, exchange } = setup();
    const code = await issue();
    const results = await Promise.all(Array.from({ length: 10 }, () => exchange(code)));
    expect(results.filter((r) => r.outcome.kind === "Applied")).toHaveLength(1);
    expect(results.filter((r) => r.outcome.kind === "AppliedWithError")).toHaveLength(9);
    expect([...store.current().tokens].map(([, token]) => token.state.kind)).toEqual(["Revoked"]);
  });

  it("失敗した操作は、状態を変えない", async () => {
    const { store, issue, exchange } = setup();
    const code = await issue();
    const before = store.current();
    const wrong = await exchange(code, s.ClientCredentials.BasicCredentials(s.ClientSecret.from("w".repeat(43))));
    expect(wrong.outcome).toEqual({ kind: "Refused", value: { kind: "InvalidClient" } });
    expect((await exchange(s.CodeId.from("unknown"))).outcome.kind).toBe("NotApplicable");
    expect(store.current()).toBe(before);
  });

  it("時計が進み、有効期間を過ぎたコードは交換できない", async () => {
    const { issue, exchange, advance } = setup(60);
    const code = await issue();
    advance(60);
    expect((await exchange(code)).outcome).toEqual({ kind: "Refused", value: { kind: "InvalidGrant" } });
  });
});
