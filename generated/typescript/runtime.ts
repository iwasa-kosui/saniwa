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

const textRanges = `\\x20-\\x7e\\xa0-\\u2027\\u202f-\\u2065\\u206a-\\ud7ff\\ue000-\\ufdcf\\ufdf0-\\ufffd${Array.from({ length: 16 }, (_, i) => `\\u{${(i + 1).toString(16)}0000}-\\u{${(i + 1).toString(16)}fffd}`).join("")}`;

const charsets = {
  ascii: /^[\x20-\x7e]*$/u,
  base64url: /^[A-Za-z0-9_-]*$/u,
  unreserved: /^[A-Za-z0-9\-._~]*$/u,
  text: new RegExp(`^[${textRanges}]*$`, "u"),
  multilineText: new RegExp(`^[\\x0a${textRanges}]*$`, "u"),
} as const;

const blankRanges = `\\t-\\r\\x20\\x85\\xa0\\xad\\u034f\\u061c\\u115f-\\u1160\\u1680\\u17b4-\\u17b5\\u180b-\\u180f\\u2000-\\u200f\\u2028-\\u202f\\u205f-\\u206f\\u2800\\u3000\\u3164\\ufe00-\\ufe0f\\ufeff\\uffa0\\ufff0-\\ufff8\\u{13441}-\\u{13442}\\u{1bca0}-\\u{1bca3}\\u{1d173}-\\u{1d17a}\\u{e0000}-\\u{e0fff}`;

const blank = new RegExp(`^[${blankRanges}]*$`, "u");

const numberOf = (text: string): number | undefined => {
  let number = 0;
  for (const c of text) {
    const digit = "0123456789".indexOf(c);
    if (digit < 0) return undefined;
    number = number * 10 + digit;
  }
  return number;
};

const daysIn = (year: number, month: number): number => {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
};

const formats: Readonly<Record<"birthdate" | "e164", (text: string) => boolean>> = {
  birthdate: (text) => {
    if (text.length === 4) return (numberOf(text) ?? 0) >= 1;
    if (text.length !== 10 || text[4] !== "-" || text[7] !== "-") return false;
    const year = numberOf(text.slice(0, 4));
    const month = numberOf(text.slice(5, 7));
    const day = numberOf(text.slice(8));
    if (year === undefined || month === undefined || day === undefined) return false;
    return month >= 1 && month <= 12 && day >= 1 && day <= daysIn(year, month);
  },
  e164: (text) => text.length >= 3 && text.length <= 16 && text[0] === "+" && text[1] !== "0" && numberOf(text.slice(1)) !== undefined,
};

export const idType = <T>(type: string): Parser<T> =>
  parserOf(type, (v) => {
    if (typeof v !== "string") return "文字列ではありません";
    if (v === "") return "空の文字列です";
    // UTF-8 で表せない文字列は、ほかの言語と保存先が同じ値として扱えない
    return /\p{Surrogate}/u.test(v) ? "対になっていないサロゲートがあります" : undefined;
  });

const lengthViolation = (text: string, limits: { readonly minLength?: number; readonly maxLength?: number }): string | undefined => {
  let length = 0;
  for (const _ of text) length += 1;
  if (limits.minLength !== undefined && length < limits.minLength) return `長さが下限 ${limits.minLength} 未満です`;
  if (limits.maxLength !== undefined && length > limits.maxLength) return `長さが上限 ${limits.maxLength} を超えています`;
  return undefined;
};

export const stringType = <T>(
  type: string,
  limits: { readonly charset: keyof typeof charsets; readonly minLength?: number; readonly maxLength?: number; readonly notBlank?: true; readonly format?: keyof typeof formats },
): Parser<T> =>
  parserOf(type, (v) => {
    if (typeof v !== "string") return "文字列ではありません";
    if (!charsets[limits.charset].test(v)) return `文字集合 ${limits.charset} に含まれない文字があります`;
    const violation = lengthViolation(v, limits) ?? (limits.notBlank === true && blank.test(v) ? "空か、空白や表示されない文字だけの文字列です" : undefined);
    if (violation !== undefined) return violation;
    return limits.format === undefined || formats[limits.format](v) ? undefined : `書式 ${limits.format} に合いません`;
  });

/** 秘密の文字列。比較の時間から内容を推測されず、ログや JSON に値を出さない。値が要るときだけ reveal を使う */
export class Secret {
  readonly #value: string;
  constructor(value: string) {
    this.#value = value;
  }
  reveal(): string {
    return this.#value;
  }
  // 最初に異なる文字で止まらない。長さの違いは時間に現れる
  sameAs(other: Secret): boolean {
    let difference = this.#value.length ^ other.#value.length;
    for (let i = 0; i < other.#value.length; i += 1) difference |= (this.#value.charCodeAt(i) || 0) ^ other.#value.charCodeAt(i);
    return difference === 0;
  }
  toString(): string {
    return "[秘密]";
  }
  toJSON(): string {
    return "[秘密]";
  }
  [Symbol.for("nodejs.util.inspect.custom")](): string {
    return "[秘密]";
  }
}

export const secretType = <T>(type: string, limits: Parameters<typeof stringType>[1]): Parser<T> => {
  const text = stringType<string>(type, limits);
  const parse = (input: unknown): Result<T, ParseError> => {
    if (input instanceof Secret) return parse(input.reveal());
    const r = text.parse(input);
    return r.kind === "Err" ? r : ok(new Secret(r.value) as T);
  };
  return {
    parse,
    from: (input) => {
      const r = parse(input);
      if (r.kind === "Err") throw new TypeError(`${type}: ${r.value.reason}`);
      return r.value;
    },
  };
};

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
      if (v instanceof Secret) throw new TypeError("秘密を含む値は、まとめて比較できません");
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

/** 値を持たない構成子かどうか。値の中身は比較しない */
export const isKind = (v: { readonly kind: string }, kind: string): boolean => v.kind === kind;

/** 設定値が条件に反すれば、起動を止める */
export const requireConfig = (name: string, allowed: boolean): void => {
  if (!allowed) throw new RangeError(`設定 ${name} が条件に反しています`);
};

/** 一部だけを読み込んだ集合か Map で、まだ読み込んでいない要素を参照した。key が無ければ、全体を参照した */
export class NotLoaded extends Error {
  readonly table: string;
  readonly key: { readonly value: unknown } | undefined;

  constructor(table: string, key?: { readonly value: unknown }) {
    super(`状態変数 ${table} の、読み込んでいない要素を参照しました`);
    this.table = table;
    this.key = key;
  }
}

/** 読み込んでいない残り。absent は、無いと分かっている要素 */
type Rest<T> = { readonly table: string; readonly absent: ReadonlyMap<string, T> };

const without = <T>(items: ReadonlyMap<string, T>, keys: ReadonlyMap<string, unknown>): ReadonlyMap<string, T> =>
  new Map([...items].filter(([k]) => !keys.has(k)));

export class ValueSet<T> {
  readonly #items: ReadonlyMap<string, T>;
  readonly #rest: Rest<T> | undefined;

  private constructor(items: ReadonlyMap<string, T>, rest?: Rest<T>) {
    this.#items = items;
    this.#rest = rest;
  }

  static of<T>(...items: readonly T[]): ValueSet<T> {
    return ValueSet.from(items);
  }

  static from<T>(items: Iterable<T>): ValueSet<T> {
    return new ValueSet(new Map([...items].map((x): [string, T] => [keyOf(x), x])));
  }

  /** 一部だけを読み込んだ集合。読み込んでいない要素を参照すると NotLoaded を投げる */
  static partial<T>(table: string, present: Iterable<T>, absent: Iterable<T>): ValueSet<T> {
    const known = (items: Iterable<T>) => new Map([...items].map((x): [string, T] => [keyOf(x), x]));
    return new ValueSet(known(present), { table, absent: known(absent) });
  }

  get #all(): ReadonlyMap<string, T> {
    if (this.#rest !== undefined) throw new NotLoaded(this.#rest.table);
    return this.#items;
  }

  /** 読み込んだか加えた要素と、無いと分かっているか除いた要素 */
  known(): { readonly present: readonly T[]; readonly absent: readonly T[]; readonly complete: boolean } {
    return { present: [...this.#items.values()], absent: [...(this.#rest?.absent.values() ?? [])], complete: this.#rest === undefined };
  }

  get size(): Int {
    return int(this.#all.size);
  }

  [Symbol.iterator](): Iterator<T> {
    return this.#all.values();
  }

  has(item: T): boolean {
    const k = keyOf(item);
    if (this.#items.has(k)) return true;
    if (this.#rest !== undefined && !this.#rest.absent.has(k)) throw new NotLoaded(this.#rest.table, { value: item });
    return false;
  }

  union(other: ValueSet<T>): ValueSet<T> {
    const added = other.#all;
    const rest = this.#rest === undefined ? undefined : { ...this.#rest, absent: without(this.#rest.absent, added) };
    return new ValueSet(new Map([...this.#items, ...added]), rest);
  }

  exclude(other: ValueSet<T>): ValueSet<T> {
    const removed = other.#all;
    const rest = this.#rest === undefined ? undefined : { ...this.#rest, absent: new Map([...this.#rest.absent, ...removed]) };
    return new ValueSet(without(this.#items, removed), rest);
  }

  filter(f: (item: T) => boolean): ValueSet<T> {
    return new ValueSet(new Map([...this.#all].filter(([, x]) => f(x))));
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
  readonly #rest: Rest<K> | undefined;

  private constructor(entries: ReadonlyMap<string, readonly [K, V]>, rest?: Rest<K>) {
    this.#entries = entries;
    this.#rest = rest;
  }

  static of<K, V>(...entries: readonly (readonly [K, V])[]): ValueMap<K, V> {
    return ValueMap.from(entries);
  }

  static #index<K, V>(entries: Iterable<readonly [K, V]>): ReadonlyMap<string, readonly [K, V]> {
    const found = new Map<string, readonly [K, V]>();
    for (const entry of entries) {
      const k = keyOf(entry[0]);
      if (found.has(k)) throw new Error(`Map のキーが重複しています: ${k}`);
      found.set(k, entry);
    }
    return found;
  }

  static from<K, V>(entries: Iterable<readonly [K, V]>): ValueMap<K, V> {
    return new ValueMap(ValueMap.#index(entries));
  }

  /** 一部だけを読み込んだ Map。読み込んでいないキーを参照すると NotLoaded を投げる */
  static partial<K, V>(table: string, entries: Iterable<readonly [K, V]>, absent: Iterable<K>): ValueMap<K, V> {
    return new ValueMap(ValueMap.#index(entries), { table, absent: new Map([...absent].map((k): [string, K] => [keyOf(k), k])) });
  }

  get #all(): ReadonlyMap<string, readonly [K, V]> {
    if (this.#rest !== undefined) throw new NotLoaded(this.#rest.table);
    return this.#entries;
  }

  /** 読み込んだか書いたキーと値 */
  known(): { readonly present: readonly (readonly [K, V])[]; readonly complete: boolean } {
    return { present: [...this.#entries.values()], complete: this.#rest === undefined };
  }

  get size(): Int {
    return int(this.#all.size);
  }

  [Symbol.iterator](): Iterator<readonly [K, V]> {
    return this.#all.values();
  }

  keys(): ValueSet<K> {
    const keys = [...this.#entries.values()].map(([k]) => k);
    return this.#rest === undefined ? ValueSet.from(keys) : ValueSet.partial(this.#rest.table, keys, this.#rest.absent.values());
  }

  has(key: K): boolean {
    const k = keyOf(key);
    if (this.#entries.has(k)) return true;
    if (this.#rest !== undefined && !this.#rest.absent.has(k)) throw new NotLoaded(this.#rest.table, { value: key });
    return false;
  }

  get(key: K): V {
    const found = this.has(key) ? this.#entries.get(keyOf(key)) : undefined;
    if (found === undefined) throw new Error("Map にキーがありません");
    return found[1];
  }

  put(key: K, value: V): ValueMap<K, V> {
    return new ValueMap(new Map([...this.#entries, [keyOf(key), [key, value]]]), this.#rest);
  }
}

export const split = <T extends string>(text: string, separator: string): readonly T[] =>
  text === "" ? [] : (text.split(separator) as readonly string[] as readonly T[]);

export const join = <T extends string>(items: readonly string[], separator: string): T => items.join(separator) as T;

export const filterList = <T>(items: readonly T[], accepts: (item: T) => boolean): readonly T[] => items.filter((item) => accepts(item));

export const foldList = <A, T>(items: readonly T[], init: A, f: (acc: A, item: T) => A): A =>
  items.reduce<A>((acc, item) => f(acc, item), init);
