import type { Expr, Format, Module, Ty, TypeDecl } from "../../src/ir/ir.ts";
import { walkExpr } from "../../src/ir/transform.ts";
import { evaluateExpr, key, referenceExterns } from "../../src/eval/eval.ts";
import type { ExternImplementations, Value } from "../../src/eval/eval.ts";
import { digestOf } from "../../generated/typescript/std.ts";

type Constructible = { readonly from: (input: Iterable<unknown>) => Iterable<unknown> };
type Entry = readonly [unknown, unknown];
export type Runtime = {
  readonly Secret: new (value: string) => unknown;
  readonly ValueSet: Constructible;
  readonly ValueMap: { readonly from: (input: Iterable<Entry>) => Iterable<unknown> };
};

const declOf = (m: Module, name: string) => {
  const d = m.types.find((t) => t.name === name);
  if (d === undefined) throw new Error(`型 ${name} がありません`);
  return d;
};

const isSecret = (m: Module, name: string): boolean => {
  const d = declOf(m, name);
  return d.kind === "string" && d.secret === true;
};

const variant = (tag: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag } : { kind: "variant", tag, payload });

const payloadTy = (m: Module, t: Ty, tag: string): Ty | undefined => {
  if (t.kind === "option") return tag === "Some" ? t.inner : undefined;
  if (t.kind === "result") return tag === "Ok" ? t.ok : t.err;
  if (t.kind !== "named") throw new Error(`構成子を持たない型です: ${t.kind}`);
  const d = declOf(m, t.name);
  return d.kind === "sum" ? d.variants.find((v) => v.name === tag)?.payload : undefined;
};

export const toTypeScript = (m: Module, rt: Runtime, t: Ty, v: Value): unknown => {
  const go = (ty: Ty, x: Value): unknown => toTypeScript(m, rt, ty, x);
  if (typeof v !== "object" || !("kind" in v)) return t.kind === "named" && isSecret(m, t.name) ? new rt.Secret(String(v)) : v;
  switch (v.kind) {
    case "set":
      if (t.kind !== "set") throw new Error("集合の型ではありません");
      return rt.ValueSet.from(v.items.map((x) => go(t.elem, x)));
    case "list":
      if (t.kind !== "list") throw new Error("列の型ではありません");
      return v.items.map((x) => go(t.elem, x));
    case "map":
      if (t.kind !== "map") throw new Error("Map の型ではありません");
      return rt.ValueMap.from(v.entries.map(([k, x]): Entry => [go(t.key, k), go(t.value, x)]));
    case "record": {
      const d = t.kind === "named" ? declOf(m, t.name) : undefined;
      if (d?.kind !== "record") throw new Error("レコードの型ではありません");
      return Object.fromEntries(d.fields.map((f) => [f.name, go(f.ty, v.fields[f.name] ?? false)]));
    }
    case "variant": {
      if (t.kind === "named" && declOf(m, t.name).kind === "enum") return v.tag;
      const inner = payloadTy(m, t, v.tag);
      return v.payload === undefined || inner === undefined ? { kind: v.tag } : { kind: v.tag, value: go(inner, v.payload) };
    }
  }
};

const field = (v: unknown, name: string): unknown => {
  if (typeof v !== "object" || v === null) throw new Error("オブジェクトではありません");
  return Object.entries(v).find(([k]) => k === name)?.[1];
};

export const fromTypeScript = (m: Module, t: Ty, v: unknown): Value => {
  const go = (ty: Ty, x: unknown): Value => fromTypeScript(m, ty, x);
  const items = (x: unknown): readonly unknown[] => {
    if (typeof x !== "object" || x === null || !(Symbol.iterator in x)) throw new Error("反復できません");
    return [...(x as Iterable<unknown>)];
  };
  const tagged = (): Value => {
    const tag = String(field(v, "kind"));
    const inner = payloadTy(m, t, tag);
    return inner === undefined ? variant(tag) : variant(tag, go(inner, field(v, "value")));
  };
  switch (t.kind) {
    case "bool":
      if (typeof v !== "boolean") throw new Error("真偽ではありません");
      return v;
    case "int":
      if (typeof v !== "number") throw new Error("整数ではありません");
      return v;
    case "set":
      return { kind: "set", items: items(v).map((x) => go(t.elem, x)) };
    case "list":
      return { kind: "list", items: items(v).map((x) => go(t.elem, x)) };
    case "map":
      return { kind: "map", entries: items(v).map((x) => { const [k, y] = items(x); return [go(t.key, k), go(t.value, y)] as const; }) };
    case "option":
    case "result":
      return tagged();
    case "named": {
      const d = declOf(m, t.name);
      switch (d.kind) {
        case "enum":
          return variant(String(v));
        case "sum":
          return tagged();
        case "record": {
          const names = Object.keys(v as object).sort();
          if (names.join() !== d.fields.map((f) => f.name).sort().join()) throw new Error(`型 ${d.name} のフィールドが宣言と違います: ${names.join()}`);
          return { kind: "record", fields: Object.fromEntries(d.fields.map((f) => [f.name, go(f.ty, field(v, f.name))])) };
        }
        default:
          if (isSecret(m, t.name)) return (v as { readonly reveal: () => string }).reveal();
          if (typeof v === "string" || typeof v === "number" || v instanceof Uint8Array) return v;
          throw new Error(`型 ${d.name} の値ではありません`);
      }
    }
  }
};

export const adaptExterns = (m: Module, rt: Runtime, implementations: ExternImplementations): Readonly<Record<string, (...args: readonly unknown[]) => unknown>> =>
  Object.fromEntries(
    m.externs.map((x) => [
      x.name as string,
      (...args: readonly unknown[]): unknown => {
        const impl = implementations[x.runtime];
        if (impl === undefined) throw new Error(`外部関数 ${x.name} の実装がありません`);
        const r = impl(x.params.map((p, i) => fromTypeScript(m, p.ty, args[i])));
        if (x.failure === undefined) {
          if (!r.ok) throw new Error(r.error.message);
          return toTypeScript(m, rt, x.returns, r.value);
        }
        if (r.ok) return { kind: "Ok", value: toTypeScript(m, rt, x.returns, r.value) };
        if (r.error.failure === undefined) throw new Error(r.error.message);
        return { kind: "Err", value: toTypeScript(m, rt, x.failure, r.error.failure) };
      },
    ]),
  );

const formatSamples: Readonly<Record<Format, readonly string[]>> = {
  birthdate: ["1990-04-01", "1985"],
  e164: Array.from({ length: 14 }, (_, i) => `+1${"0".repeat(i + 1)}`),
};

const samplesOf = (d: TypeDecl): readonly string[] => {
  if (d.kind !== "string") return ["a"];
  if (d.format === undefined) return ["a".repeat(d.notBlank === true ? Math.max(d.minLength ?? 1, 1) : (d.minLength ?? 1))];
  return formatSamples[d.format].filter((x) => x.length >= (d.minLength ?? 0) && x.length <= (d.maxLength ?? Number.POSITIVE_INFINITY));
};

export type Generator = { readonly tuple: (ts: readonly Ty[]) => readonly Value[] };

const registrationsOf = (m: Module): readonly (readonly [Value, Value])[] => {
  const table = m.consts.find((c) => c.name === "registeredClients");
  if (table === undefined) return [];
  const r = evaluateExpr(m, referenceExterns, table.value, new Map());
  if (!r.ok || typeof r.value !== "object" || !("kind" in r.value) || r.value.kind !== "map") throw new Error("registeredClients を評価できません");
  return r.value.entries.flatMap(([client, registration]) => {
    const uris = typeof registration === "object" && "kind" in registration && registration.kind === "record" ? registration.fields["redirectUris"] : undefined;
    if (uris === undefined || typeof uris !== "object" || !("kind" in uris) || uris.kind !== "set") throw new Error("redirectUris がありません");
    return uris.items.map((uri) => [client, uri] as const);
  });
};

export const generatorOf = (m: Module, seed: number): Generator => {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const below = (n: number): number => Math.floor(next() * n);
  const choose = <T>(items: readonly T[], what: string): T => {
    const found = items[below(items.length)];
    if (found === undefined) throw new Error(`${what} の候補がありません`);
    return found;
  };

  const pools = new Map<string, Set<string>>();
  const pool = (type: string, value: string): void => {
    pools.set(type, (pools.get(type) ?? new Set()).add(value));
  };
  const collect = (root: Expr): void =>
    walkExpr(root, (e) => {
      if (e.kind === "idLit" || e.kind === "strLit") pool(e.type, e.value);
    });
  for (const f of m.fns) collect(f.body);
  for (const c of m.consts) collect(c.value);
  for (const a of m.typeAbstractions) if (a.kind === "representatives") for (const r of a.representatives) pool(a.concrete, r.value);
  for (const x of m.externs) {
    const [source] = x.params;
    if (x.runtime !== "std.digest" || source?.ty.kind !== "named" || x.returns.kind !== "named") continue;
    for (const sample of pools.get(source.ty.name) ?? []) pool(x.returns.name, digestOf(sample));
  }

  // 代表の URI だけでは、クエリの有無とスキームの違いで結果が分かれない
  for (const d of m.types) {
    const [sample] = pools.get(d.name) ?? [];
    if (d.kind !== "uri" || sample === undefined) continue;
    pool(d.name, `${sample}?query=1`);
    if (d.schemes === undefined || d.schemes.includes("http")) pool(d.name, "http://plain.example/path");
  }

  // どれか1つの誤りで拒否されると、後の規則まで進む入力がほとんど出ない。受け付ける値を多めに選ぶ
  const preferred: Readonly<Record<string, Value>> = {
    RegistrationSource: variant("Preregistered"),
    ResponseTypeParam: "code",
    ScopeParam: "openid",
    ChallengeMethodParam: "S256",
    RequestObjectUse: variant("Absent"),
  };

  const registrations = registrationsOf(m);

  // 独立に選ぶと、複数の項目が一致する入力がほとんど出ない。1組の入力の中で、同じ型の値を使い回す
  const recent = new Map<string, Value[]>();
  const value = (t: Ty): Value => {
    if (t.kind !== "named") return fresh(t);
    const usual = preferred[t.name];
    if (usual !== undefined && next() < 0.75) return usual;
    const seen = recent.get(t.name) ?? [];
    const v = seen.length > 0 && next() < 0.6 ? varied(t, choose(seen, t.name)) : fresh(t);
    recent.set(t.name, [...seen, v]);
    return v;
  };
  const varied = (t: Ty, v: Value): Value => {
    const d = t.kind === "named" ? declOf(m, t.name) : undefined;
    if (d?.kind !== "record" || typeof v !== "object" || !("kind" in v) || v.kind !== "record" || next() < 0.3) return v;
    const f = choose(d.fields, d.name);
    return { kind: "record", fields: { ...v.fields, [f.name]: fresh(f.ty) } };
  };
  const fresh = (t: Ty): Value => {
    switch (t.kind) {
      case "bool":
        return next() < 0.5;
      case "int":
        return below(5);
      case "set":
        return { kind: "set", items: [...new Map(Array.from({ length: below(4) }, () => value(t.elem)).map((v) => [JSON.stringify(v), v])).values()] };
      case "list":
        return { kind: "list", items: Array.from({ length: below(4) }, () => value(t.elem)) };
      case "map": {
        const keys = value({ kind: "set", elem: t.key });
        if (typeof keys !== "object" || !("kind" in keys) || keys.kind !== "set") throw new Error("集合ではありません");
        return { kind: "map", entries: keys.items.map((k) => [k, value(t.value)] as const) };
      }
      case "option":
        return next() < 0.35 ? variant("None") : variant("Some", value(t.inner));
      case "result":
        return next() < 0.5 ? variant("Ok", value(t.ok)) : variant("Err", value(t.err));
      case "named": {
        const d = declOf(m, t.name);
        switch (d.kind) {
          case "enum":
            return variant(choose(d.members, d.name));
          case "sum": {
            const v = choose(d.variants, d.name);
            return v.payload === undefined ? variant(v.name) : variant(v.name, value(v.payload));
          }
          case "record": {
            const fields = Object.fromEntries(d.fields.map((f) => [f.name, value(f.ty)]));
            if (d.name === "Code" && registrations.length > 0 && next() >= 0.25) {
              const registered = registrations.some(([client]) => key(client) === key(fields["client"] ?? false));
              return { kind: "record", fields: { ...fields, source: variant(registered ? "Preregistered" : "Document") } };
            }
            if (d.name !== "AuthRequest" || registrations.length === 0 || next() < 0.25) return { kind: "record", fields };
            const [client, redirectUri] = choose(registrations, d.name);
            recent.set("ClientId", [client]);
            return { kind: "record", fields: { ...fields, client, redirectUri, source: variant("Preregistered") } };
          }
          case "duration":
            return Math.min(d.max ?? 3, (d.min ?? 0) + below(4));
          case "id":
            return choose([...(pools.get(d.name) ?? [`${d.name.toLowerCase()}1`, `${d.name.toLowerCase()}2`])], d.name);
          case "string":
          case "uri":
            return choose([...(pools.get(d.name) ?? samplesOf(d))], d.name);
          case "bytes":
            return new Uint8Array(d.length ?? 3).map(() => below(256));
        }
      }
    }
  };
  return {
    tuple: (ts) => {
      recent.clear();
      return ts.map(value);
    },
  };
};
