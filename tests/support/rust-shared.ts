import { createPublicKey, generateKeyPairSync } from "node:crypto";
import type { KeyObject } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import * as $ from "../../generated/typescript/runtime.ts";
import * as s from "../../generated/typescript/session.ts";
import { sqliteDb } from "../../generated/typescript/sqlite.ts";
import { createProvider, standardExterns, standardPlugins } from "../../generated/typescript/standard.ts";
import { entryStore, seed, tables } from "../../generated/typescript/storage.ts";
import type { Codec, EntryDb, Table } from "../../generated/typescript/entries.ts";
import { Ty } from "../../src/ir/ir.ts";
import type { Expr, Module, Ty as TyType } from "../../src/ir/ir.ts";
import type { TypeName } from "../../src/ir/name.ts";
import { generatorOf, toTypeScript } from "./typescript.ts";
import { plainParameters } from "./parameters.ts";

const verifier = s.CodeVerifier.from("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"); // RFC 7636 Appendix B
const settings = s.OpSettings.of({ pkce: s.PkceRequirement.AllClients });
const client = s.ClientId.from("c1");
const uri = s.RedirectUri.from("https://client.example/callback");

const providerOf = (db: EntryDb) => {
  const store = entryStore(db, { settings });
  return { store, provider: createProvider({ ...standardPlugins(store), clock: () => $.int(1_000) }, { ...s.modelConfig, codeLifetime: s.Duration.from(60) }) };
};

// どの識別子にも使える、JSON の書き方と並び順が言語によって分かれやすい文字列
const texts = ["a", "B", "é", "\u{ff5e}", "\u{1f600}", "\u{1f600}\u{ff5e}", 'a"\\/', "\b\f\n\r\t\u0001\u001f\u007f", "\u2028\u2029", "<&>'", "名前", " ", "0", "__proto__"];

// 値の候補は、定数に現れるリテラルから集める
const withTexts = (m: Module): Module => {
  const [first] = m.consts;
  if (first === undefined) throw new Error("定数がありません");
  const literals = m.types.filter((t) => t.kind === "id").map((t) => ({
    ...first,
    value: { kind: "setLit", elem: Ty.named(t.name), items: texts.map((value): Expr => ({ kind: "strLit", type: t.name, value })) } satisfies Expr,
  }));
  return { ...m, consts: [...m.consts, ...literals] };
};

const codecLines = (m: Module, stateType: TypeName): string => {
  const state = m.types.find((t) => t.name === stateType);
  if (state?.kind !== "record") throw new Error("状態の型がありません");
  const g = generatorOf(withTexts(m), 7);
  const text = (codec: unknown, t: TyType, v: ReturnType<typeof g.tuple>[number] | undefined): string => {
    if (v === undefined) throw new Error("値がありません");
    return JSON.stringify((codec as Codec<unknown>).encode(toTypeScript(m, $, t, v)));
  };
  return Object.entries<Table>(tables).flatMap(([name, table]) => {
    const ty = state.fields.find((f) => f.name === name)?.ty;
    const lines = new Set<string>();
    for (let i = 0; i < 600; i += 1) {
      if (ty?.kind === "set" && table.kind === "set") lines.add(`${name}\t${text(table.item, ty.elem, g.tuple([ty.elem])[0])}\ttrue`);
      if (ty?.kind === "map" && table.kind === "map") {
        const [k, v] = g.tuple([ty.key, ty.value]);
        lines.add(`${name}\t${text(table.key, ty.key, k)}\t${text(table.value, ty.value, v)}`);
      }
    }
    return [...lines].map((l) => `${l}\n`);
  }).join("");
};

const writeKeys = (dir: string): void => {
  fs.mkdirSync(dir, { recursive: true });
  const rsa = (modulusLength: number): KeyObject => generateKeyPairSync("rsa", { modulusLength }).privateKey;
  const pem = (key: KeyObject): string => String(key.export({ type: key.type === "private" ? "pkcs8" : "spki", format: "pem" }));
  const [current, other, short, ec] = [rsa(2048), rsa(3072), rsa(1024), generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey];
  const files = {
    "current.pem": pem(current),
    "other.pem": pem(other),
    "other.jwk": JSON.stringify(createPublicKey(other).export({ format: "jwk" })),
    "public.pem": pem(createPublicKey(current)),
    "pkcs1.pem": String(current.export({ type: "pkcs1", format: "pem" })),
    "short.pem": pem(short),
    "short-public.pem": pem(createPublicKey(short)),
    "ec.pem": pem(ec),
    "ec-public.pem": pem(createPublicKey(ec)),
  };
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), content);
};

/** Rust の試験が読む、TypeScript の実装が書いたファイルを置く */
export const writeShared = async (dir: string, m: Module, stateType: TypeName): Promise<void> => {
  writeKeys(path.join(dir, "keys"));
  fs.writeFileSync(path.join(dir, "codec.tsv"), codecLines(m, stateType));
  const db = sqliteDb(path.join(dir, "typescript.db"));
  try {
    const { store, provider } = providerOf(db);
    const [browser, account] = [s.BrowserId.from("browser"), s.AccountId.from("alice")];
    await seed(store, (state) => s.SessionState.of({ ...state, accounts: state.accounts.union($.ValueSet.of(account)) }));
    const { params: { rid } } = await provider.startRequestAction({
      browser, client, uri, raw: s.PromptParam.from(""), maxAge: $.none(), hint: $.none(), challenge: $.some(s.CodeChallenge.from("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")), ...plainParameters,
    });
    await provider.loginAction({ rid, actor: browser, account });
    await provider.consentAction({ rid, actor: browser });
    const done = await provider.completeAction({ rid });
    if (done.outcome.kind !== "Applied") throw new Error(`コードを発行できません: ${done.outcome.kind}`);
    fs.writeFileSync(path.join(dir, "typescript.code"), standardExterns.digestCode(done.params.authorizationCode));
  } finally {
    db.close();
  }
};

/** name.db に保存されたコード name.code を、TypeScript の実装で2回交換した結果 */
export const exchangeShared = async (dir: string, name: string): Promise<readonly string[]> => {
  const db = sqliteDb(path.join(dir, `${name}.db`));
  try {
    const { provider } = providerOf(db);
    const codeId = s.CodeId.from(fs.readFileSync(path.join(dir, `${name}.code`), "utf8"));
    const credentials = s.ClientCredentials.BasicCredentials(s.ClientSecret.from("secret-of-client-1-abcdefghijklmnopqrstuvwx"));
    const kinds: string[] = [];
    for (let i = 0; i < 2; i += 1) kinds.push((await provider.exchangeAction({ codeId, client, credentials, uri, verifier: $.some(verifier) })).outcome.kind);
    return kinds;
  } finally {
    db.close();
  }
};
