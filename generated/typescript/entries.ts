// 状態を、集合の要素と Map のキーごとに読み書きする保存先。外部のパッケージに依存しない
import * as $ from "./runtime.ts";

export type Codec<T> = { readonly encode: (value: T) => unknown; readonly decode: (stored: unknown) => T };

const invalid = (reason: string): never => {
  throw new TypeError(`保存した値を読めません: ${reason}`);
};
const listOf = (stored: unknown): readonly unknown[] => (Array.isArray(stored) ? stored : invalid("列ではありません"));
const text = <T>(c: Codec<T>, value: T): string => JSON.stringify(c.encode(value));

export const scalar = <T>(type: { readonly from: (input: unknown) => T }): Codec<T> => ({ encode: (v) => v, decode: type.from });
export const int: Codec<$.Int> = { encode: (v) => v, decode: (v) => (typeof v === "number" ? $.int(v) : invalid("整数ではありません")) };
export const bool: Codec<boolean> = { encode: (v) => v, decode: (v) => (typeof v === "boolean" ? v : invalid("真偽値ではありません")) };
export const oneOf = <T extends string>(members: Readonly<Record<string, T>>): Codec<T> => ({
  encode: (v) => v,
  decode: (v) => Object.values(members).find((m) => m === v) ?? invalid("列挙にない値です"),
});
export const option = <T>(inner: Codec<T>): Codec<$.Option<T>> => ({
  encode: (v) => (v.kind === "Some" ? [inner.encode(v.value)] : []),
  decode: (v) => {
    const items = listOf(v);
    return items.length === 0 ? $.none<T>() : $.some<T>(inner.decode(items[0]));
  },
});
export const set = <T>(item: Codec<T>): Codec<$.ValueSet<T>> => ({
  encode: (v) => [...v].map((x) => text(item, x)).sort().map((x): unknown => JSON.parse(x)),
  decode: (v) => $.ValueSet.from(listOf(v).map(item.decode)),
});
export const map = <K, V>(key: Codec<K>, value: Codec<V>): Codec<$.ValueMap<K, V>> => ({
  encode: (v) => [...v].map(([k, x]) => JSON.stringify([key.encode(k), value.encode(x)])).sort().map((x): unknown => JSON.parse(x)),
  decode: (v) =>
    $.ValueMap.from(listOf(v).map((x): readonly [K, V] => {
      const [k, y] = listOf(x);
      return [key.decode(k), value.decode(y)];
    })),
});

type AnyCodec = { readonly encode: (value: never) => unknown; readonly decode: (stored: unknown) => unknown };

type FieldCodecs<T> = { readonly [K in keyof $.Fields<T>]: Codec<$.Fields<T>[K]> };
export const record = <T>(type: { readonly of: (fields: $.Fields<T>) => T }, fields: FieldCodecs<T>): Codec<T> => {
  const names = Object.keys(fields) as (keyof $.Fields<T>)[];
  return {
    encode: (v) => Object.fromEntries(names.map((n) => [n, fields[n].encode((v as unknown as $.Fields<T>)[n])])),
    decode: (v) => {
      if (typeof v !== "object" || v === null || Array.isArray(v)) return invalid("レコードではありません");
      const stored = v as Readonly<Record<keyof $.Fields<T>, unknown>>;
      return type.of(Object.fromEntries(names.map((n) => [n, fields[n].decode(stored[n])])) as $.Fields<T>);
    },
  };
};

type Variant = { readonly kind: string; readonly value?: unknown };
export const sum = <T extends Variant>(variants: { readonly [K in T["kind"]]: AnyCodec | undefined }): Codec<T> => ({
  encode: (v) => {
    const c = variants[v.kind as T["kind"]] as Codec<unknown> | undefined;
    return c === undefined ? [v.kind] : [v.kind, c.encode(v.value)];
  },
  decode: (v) => {
    const [kind, value] = listOf(v);
    if (typeof kind !== "string" || !Object.hasOwn(variants, kind)) return invalid("宣言していない構成子です");
    const c = variants[kind as T["kind"]] as Codec<unknown> | undefined;
    return (c === undefined ? { kind } : { kind, value: c.decode(value) }) as T;
  },
});

/** 要素ごとの読み書き。key と value は JSON の文字列 */
export type EntryTransaction = {
  readonly read: (table: string, key: string) => Promise<string | undefined>;
  readonly readAll: (table: string) => Promise<readonly (readonly [key: string, value: string])[]>;
  readonly write: (table: string, key: string, value: string) => Promise<void>;
  readonly remove: (table: string, key: string) => Promise<void>;
};

/**
 * 要素ごとの保存先。transaction は、直列に実行したときと同じ結果にする (分離レベル SERIALIZABLE)。
 * 無いことを確かめたキーへの、ほかのトランザクションの書き込みも、衝突として扱う。
 * run が失敗すれば、書き込みをすべて取り消す
 */
export type EntryDb = { readonly transaction: <T>(run: (tx: EntryTransaction) => Promise<T>) => Promise<T> };

export type Table = { readonly kind: "set"; readonly item: AnyCodec } | { readonly kind: "map"; readonly key: AnyCodec; readonly value: AnyCodec };
type SetTable = { readonly kind: "set"; readonly item: Codec<unknown> };
type MapTable = { readonly kind: "map"; readonly key: Codec<unknown>; readonly value: Codec<unknown> };

type Loaded = { readonly entries: Map<string, string | undefined>; all: boolean };

/** 要素を必要な分だけ読み込み、変わった要素だけを書く。run は純粋なので、足りない要素を読むたびに初めから計算し直す */
export const entryStore = <S extends object>(
  tables: Readonly<Record<string, Table>>,
  db: EntryDb,
  assemble: (collections: Readonly<Record<string, unknown>>) => S,
): { readonly update: <T>(run: (state: S) => { readonly next: S | undefined; readonly value: T }) => Promise<T> } => {
  const typed = tables as unknown as Readonly<Record<string, SetTable | MapTable>>;
  const partial = (name: string, table: SetTable | MapTable, loaded: Loaded): unknown => {
    const known = [...loaded.entries];
    const present = known.flatMap(([k, v]): readonly (readonly [unknown, unknown])[] => (v === undefined ? [] : [[JSON.parse(k), JSON.parse(v)]]));
    const absent = known.flatMap(([k, v]): readonly unknown[] => (v === undefined ? [JSON.parse(k)] : []));
    if (table.kind === "set") {
      const items = present.map(([k]) => table.item.decode(k));
      return loaded.all ? $.ValueSet.from(items) : $.ValueSet.partial(name, items, absent.map(table.item.decode));
    }
    const entries = present.map(([k, v]): readonly [unknown, unknown] => [table.key.decode(k), table.value.decode(v)]);
    return loaded.all ? $.ValueMap.from(entries) : $.ValueMap.partial(name, entries, absent.map(table.key.decode));
  };

  const save = async (tx: EntryTransaction, name: string, table: SetTable | MapTable, loaded: Loaded, next: unknown): Promise<void> => {
    const present = new Map<string, string>();
    const removed = new Set<string>();
    // 読み込んだ部分につながらない値で丸ごと置き換えたときは、読み込んでいない古い要素も消す
    if (!loaded.all && (next as $.ValueSet<unknown> | $.ValueMap<unknown, unknown>).known().complete) {
      for (const [k, v] of await tx.readAll(name)) loaded.entries.set(k, v);
      loaded.all = true;
    }
    if (table.kind === "set") {
      const known = (next as $.ValueSet<unknown>).known();
      for (const x of known.present) present.set(text(table.item, x), "true");
      for (const x of known.absent) removed.add(text(table.item, x));
    } else {
      for (const [k, v] of (next as $.ValueMap<unknown, unknown>).known().present) present.set(text(table.key, k), text(table.value, v));
    }
    for (const [k, v] of loaded.entries) if (v !== undefined && !present.has(k)) removed.add(k);
    for (const [k, v] of present) if (loaded.entries.get(k) !== v) await tx.write(name, k, v);
    for (const k of removed) if (!loaded.entries.has(k) || loaded.entries.get(k) !== undefined) await tx.remove(name, k);
  };

  return {
    update: (run) =>
      db.transaction(async (tx) => {
        const loaded = new Map(Object.keys(typed).map((name): [string, Loaded] => [name, { entries: new Map(), all: false }]));
        const loadedOf = (name: string): Loaded => loaded.get(name) ?? invalid(`状態変数 ${name} がありません`);
        const attempt = () => {
          const state = assemble(Object.fromEntries(Object.entries(typed).map(([name, t]) => [name, partial(name, t, loadedOf(name))])));
          try {
            return { done: true, result: run(state) } as const;
          } catch (error) {
            if (error instanceof $.NotLoaded) return { done: false, missing: error } as const;
            throw error;
          }
        };
        let tried = attempt();
        while (!tried.done) {
          const { table: name, key } = tried.missing;
          const [table, target] = [typed[name], loadedOf(name)];
          if (table === undefined) return invalid(`状態変数 ${name} がありません`);
          if (key === undefined) {
            for (const [k, v] of await tx.readAll(name)) target.entries.set(k, v);
            target.all = true;
          } else {
            const k = text(table.kind === "set" ? table.item : table.key, key.value);
            target.entries.set(k, await tx.read(name, k));
          }
          tried = attempt();
        }
        const { next, value } = tried.result;
        if (next !== undefined) {
          for (const [name, table] of Object.entries(typed)) await save(tx, name, table, loadedOf(name), (next as Readonly<Record<string, unknown>>)[name]);
        }
        return value;
      }),
  };
};
