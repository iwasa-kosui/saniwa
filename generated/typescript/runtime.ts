declare const brand: unique symbol;

export type Brand<T, B extends string> = T & { readonly [brand]: B };
export type Fields<T> = Omit<T, typeof brand>;

export type Option<T> = { readonly kind: "Some"; readonly value: T } | { readonly kind: "None" };
export type Result<T, E> = { readonly kind: "Ok"; readonly value: T } | { readonly kind: "Err"; readonly value: E };

export const some = <T>(value: T): Option<T> => ({ kind: "Some", value });
export const none = <T>(): Option<T> => ({ kind: "None" });
export const ok = <T, E>(value: T): Result<T, E> => ({ kind: "Ok", value });
export const err = <T, E>(value: E): Result<T, E> => ({ kind: "Err", value });

export type Int = Brand<number, "Int">;

const isInt = (n: unknown): n is Int => Number.isSafeInteger(n);

export const int = (n: number): Int => {
  if (!isInt(n)) throw new RangeError(`安全な整数ではありません: ${n}`);
  return n;
};
export const add = (a: Int, b: Int): Int => int(a + b);
export const sub = (a: Int, b: Int): Int => int(a - b);

export type ParseError = { readonly type: string; readonly reason: string };

export type Parser<T> = {
  readonly parse: (input: unknown) => Result<T, ParseError>;
  readonly from: (input: unknown) => T;
};

const parserOf = <T>(type: string, violation: (input: unknown) => string | undefined): Parser<T> => {
  const accepts = (input: unknown): input is T => violation(input) === undefined;
  return {
    parse: (input) => (accepts(input) ? ok(input) : err({ type, reason: violation(input) ?? "" })),
    from: (input) => {
      if (!accepts(input)) throw new TypeError(`${type}: ${violation(input)}`);
      return input;
    },
  };
};

export const Int: Parser<Int> = parserOf("Int", (v) => (isInt(v) ? undefined : "安全な整数ではありません"));

const charsets = {
  ascii: /^[\x20-\x7e]*$/u,
  base64url: /^[A-Za-z0-9_-]*$/u,
  unreserved: /^[A-Za-z0-9\-._~]*$/u,
} as const;

export const idType = <T>(type: string): Parser<T> =>
  parserOf(type, (v) => (typeof v !== "string" ? "文字列ではありません" : v === "" ? "空の文字列です" : undefined));

export const stringType = <T>(
  type: string,
  limits: { readonly charset: keyof typeof charsets; readonly minLength?: number; readonly maxLength?: number },
): Parser<T> =>
  parserOf(type, (v) => {
    if (typeof v !== "string") return "文字列ではありません";
    if (!charsets[limits.charset].test(v)) return `文字集合 ${limits.charset} に含まれない文字があります`;
    if (limits.minLength !== undefined && v.length < limits.minLength) return `長さが下限 ${limits.minLength} 未満です`;
    if (limits.maxLength !== undefined && v.length > limits.maxLength) return `長さが上限 ${limits.maxLength} を超えています`;
    return undefined;
  });

const uriPattern = /^([A-Za-z][A-Za-z0-9+\-.]*):(?:[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=]|%[0-9A-Fa-f]{2})*$/u;

export const uriType = <T>(type: string, limits: { readonly schemes?: readonly string[] }): Parser<T> =>
  parserOf(type, (v) => {
    if (typeof v !== "string") return "文字列ではありません";
    const scheme = uriPattern.exec(v)?.[1];
    if (scheme === undefined) return "スキームを持つ URI ではありません";
    if (limits.schemes !== undefined && !limits.schemes.includes(scheme.toLowerCase())) return `スキーム ${scheme} は許可されていません`;
    return undefined;
  });

export const bytesType = <T>(type: string, limits: { readonly length?: number }): Parser<T> =>
  parserOf(type, (v) => {
    if (!(v instanceof Uint8Array)) return "バイト列ではありません";
    if (limits.length !== undefined && v.length !== limits.length) return `長さが ${limits.length} バイトではありません`;
    return undefined;
  });

export const durationType = <T>(type: string, limits: { readonly min?: number; readonly max?: number }): Parser<T> =>
  parserOf(type, (v) => {
    if (!isInt(v)) return "秒数が安全な整数ではありません";
    if (limits.min !== undefined && v < limits.min) return `下限 ${limits.min} 秒未満です`;
    if (limits.max !== undefined && v > limits.max) return `上限 ${limits.max} 秒を超えています`;
    return undefined;
  });

export const seconds = (duration: Brand<number, string>): Int => int(duration);

const keyOf = (v: unknown): string => {
  switch (typeof v) {
    case "string":
    case "number":
    case "boolean":
      return JSON.stringify(v);
    case "object": {
      if (v === null) break;
      if (v instanceof ValueSet) return `{${[...v].map(keyOf).sort().join(",")}}`;
      if (v instanceof ValueMap) return `m{${[...v].map(([k, x]) => `${keyOf(k)}=>${keyOf(x)}`).sort().join(",")}}`;
      if (v instanceof Uint8Array) return `0x${[...v].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
      if (Array.isArray(v)) return `[${v.map(keyOf).join(",")}]`;
      return `<${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}:${keyOf(x)}`).sort().join(",")}>`;
    }
  }
  throw new TypeError(`比較できない値です: ${typeof v}`);
};

export const equals = <T>(a: T, b: T): boolean => keyOf(a) === keyOf(b);

export class ValueSet<T> {
  readonly #items: ReadonlyMap<string, T>;

  private constructor(items: ReadonlyMap<string, T>) {
    this.#items = items;
  }

  static of<T>(...items: readonly T[]): ValueSet<T> {
    return ValueSet.from(items);
  }

  static from<T>(items: Iterable<T>): ValueSet<T> {
    return new ValueSet(new Map([...items].map((x): [string, T] => [keyOf(x), x])));
  }

  get size(): Int {
    return int(this.#items.size);
  }

  [Symbol.iterator](): Iterator<T> {
    return this.#items.values();
  }

  has(item: T): boolean {
    return this.#items.has(keyOf(item));
  }

  union(other: ValueSet<T>): ValueSet<T> {
    return new ValueSet(new Map([...this.#items, ...other.#items]));
  }

  exclude(other: ValueSet<T>): ValueSet<T> {
    return new ValueSet(new Map([...this.#items].filter(([k]) => !other.#items.has(k))));
  }

  filter(f: (item: T) => boolean): ValueSet<T> {
    return new ValueSet(new Map([...this.#items].filter(([, x]) => f(x))));
  }

  map<U>(f: (item: T) => U): ValueSet<U> {
    return ValueSet.from([...this].map(f));
  }

  some(f: (item: T) => boolean): boolean {
    return [...this].some(f);
  }

  every(f: (item: T) => boolean): boolean {
    return [...this].every(f);
  }

  fold<A>(init: A, f: (acc: A, item: T) => A): A {
    let acc = init;
    for (const item of this) acc = f(acc, item);
    return acc;
  }

  toMap<V>(f: (item: T) => V): ValueMap<T, V> {
    return ValueMap.from([...this].map((x): readonly [T, V] => [x, f(x)]));
  }
}

export class ValueMap<K, V> {
  readonly #entries: ReadonlyMap<string, readonly [K, V]>;

  private constructor(entries: ReadonlyMap<string, readonly [K, V]>) {
    this.#entries = entries;
  }

  static of<K, V>(...entries: readonly (readonly [K, V])[]): ValueMap<K, V> {
    return ValueMap.from(entries);
  }

  static from<K, V>(entries: Iterable<readonly [K, V]>): ValueMap<K, V> {
    const found = new Map<string, readonly [K, V]>();
    for (const entry of entries) {
      const k = keyOf(entry[0]);
      if (found.has(k)) throw new Error(`Map のキーが重複しています: ${k}`);
      found.set(k, entry);
    }
    return new ValueMap(found);
  }

  get size(): Int {
    return int(this.#entries.size);
  }

  [Symbol.iterator](): Iterator<readonly [K, V]> {
    return this.#entries.values();
  }

  keys(): ValueSet<K> {
    return ValueSet.from([...this].map(([k]) => k));
  }

  has(key: K): boolean {
    return this.#entries.has(keyOf(key));
  }

  get(key: K): V {
    const found = this.#entries.get(keyOf(key));
    if (found === undefined) throw new Error("Map にキーがありません");
    return found[1];
  }

  put(key: K, value: V): ValueMap<K, V> {
    return new ValueMap(new Map([...this.#entries, [keyOf(key), [key, value]]]));
  }
}

export const split = <T extends string>(text: string, separator: string): readonly T[] =>
  text === "" ? [] : (text.split(separator) as readonly string[] as readonly T[]);

export const foldList = <A, T>(items: readonly T[], init: A, f: (acc: A, item: T) => A): A =>
  items.reduce<A>((acc, item) => f(acc, item), init);
