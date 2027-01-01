import type {
  ActionStep,
  Binding,
  Charset,
  Expr,
  FnAbstraction,
  Module,
  Param,
  Ty as TyType,
  TypeDecl,
} from "../ir/ir.ts";
import { blankRanges, multilineTextRanges, onlyWithin, textRanges } from "../ir/charsets.ts";
import { describeExpr } from "../ir/describe.ts";
import { formats } from "../ir/formats.ts";
import { Ty } from "../ir/ir.ts";
import { duplicableKeys } from "../ir/map-keys.ts";
import { Result } from "../result.ts";
import { knownViolatedIn } from "../scope/known.ts";
import { checkActors } from "./actors.ts";
import { checkAttackerKnowledge } from "./attacker-knowledge.ts";
import { analyzeJudgement } from "./judgement.ts";
import { checkProvenance } from "./provenance.ts";
import { checkRules } from "./rules.ts";
import { checkSecrets } from "./confidential-values.ts";

export type CheckErrorKind =
  | "duplicateName"
  | "undefinedReference"
  | "typeMismatch"
  | "arity"
  | "nonExhaustiveMatch"
  | "missingSource"
  | "missingReason"
  | "invalidSource"
  | "hiddenJudgement"
  | "unaddressedRequirement"
  | "unreferencedRequirement"
  | "impureReference"
  | "invalidActionStructure"
  | "invalidInit"
  | "invalidLiteral"
  | "invalidConstraint"
  | "invalidAbstraction"
  | "invalidScope"
  | "invalidRule"
  | "storedSecret"
  | "callOrder"
  | "actorBoundary"
  | "forgedValue"
  | "invalidActor";

export type CheckError = {
  readonly kind: CheckErrorKind;
  readonly location: string;
  readonly message: string;
};

type Scope = ReadonlyMap<string, TyType>;
type Mode = "pure" | "state" | "init";

const charsetPatterns: Readonly<Record<Charset, RegExp>> = {
  ascii: /^[\x20-\x7e]*$/u,
  base64url: /^[A-Za-z0-9_-]*$/u,
  unreserved: /^[A-Za-z0-9\-._~]*$/u,
  text: onlyWithin(textRanges),
  multilineText: onlyWithin(multilineTextRanges),
};
const blankPattern = onlyWithin(blankRanges);

const charsetInclusion: Readonly<Record<Charset, Readonly<Record<Charset, boolean>>>> = {
  ascii: { ascii: true, base64url: false, unreserved: false, text: true, multilineText: true },
  base64url: { ascii: true, base64url: true, unreserved: true, text: true, multilineText: true },
  unreserved: { ascii: true, base64url: false, unreserved: true, text: true, multilineText: true },
  text: { ascii: false, base64url: false, unreserved: false, text: true, multilineText: true },
  multilineText: { ascii: false, base64url: false, unreserved: false, text: false, multilineText: true },
};
const isWithinCharset = (inner: Charset | undefined, outer: Charset): boolean => inner !== undefined && charsetInclusion[inner][outer];
const charsetOf = (decl: TypeDecl | undefined): Charset | undefined => {
  switch (decl?.kind) {
    case "string":
      return decl.charset;
    case "uri":
      return "ascii";
    default:
      return undefined;
  }
};

const asciiOnlyRuntimes: ReadonlySet<string> = new Set(["std.ascii", "std.digest"]);

const loneSurrogate = /\p{Surrogate}/u;
const loneSurrogateMessage = "対になっていないサロゲートがあります";

export const describeConstraintViolation = (decl: TypeDecl, value: string): string | undefined => {
  switch (decl.kind) {
    case "string": {
      if (!charsetPatterns[decl.charset].test(value)) return `文字集合 ${decl.charset} に含まれない文字があります`;
      const length = [...value].length;
      if (decl.minLength !== undefined && length < decl.minLength) return `長さが下限 ${decl.minLength} 未満です`;
      if (decl.maxLength !== undefined && length > decl.maxLength) return `長さが上限 ${decl.maxLength} を超えています`;
      if (decl.notBlank === true && blankPattern.test(value)) return "空か、空白や表示されない文字だけの文字列です";
      if (decl.format !== undefined && !formats[decl.format].matches(value)) return `書式 ${decl.format} に合いません`;
      return undefined;
    }
    case "uri": {
      const parsed = URL.parse(value);
      if (parsed === null) return "URI として解釈できません";
      const scheme = parsed.protocol.replace(/:$/u, "");
      if (decl.schemes !== undefined && !decl.schemes.includes(scheme)) return `スキーム ${scheme} は許可されていません`;
      return undefined;
    }
    case "bytes": {
      if (!/^(?:[0-9a-f]{2})*$/u.test(value)) return "16進数の文字列ではありません";
      if (decl.length !== undefined && value.length !== decl.length * 2) return `長さが ${decl.length} バイトではありません`;
      return undefined;
    }
    case "duration":
      return undefined;
    default:
      return "値を持てない型です";
  }
};

const describeWrittenViolation = (decl: TypeDecl, value: string): string | undefined => {
  if (loneSurrogate.test(value)) return loneSurrogateMessage;
  if (decl.kind === "uri" && !charsetPatterns.ascii.test(value)) return "文字集合 ascii に含まれない文字があります";
  return describeConstraintViolation(decl, value);
};

export type CheckOptions = { readonly coverage: boolean };

export const check = (m: Module, options: CheckOptions = { coverage: true }): Result<Module, readonly CheckError[]> => {
  const errors: CheckError[] = [];
  const fail = (kind: CheckErrorKind, location: string, message: string): void => {
    errors.push({ kind, location, message });
  };

  const types = new Map<string, TypeDecl>();
  for (const t of m.types) {
    if (types.has(t.name)) fail("duplicateName", `型 ${t.name}`, "型名が重複しています");
    types.set(t.name, t);
  }

  const fnSigs = new Map<string, { readonly params: readonly Param[]; readonly returns: TyType; readonly index: number }>();
  const values = new Set<string>();
  const claim = (name: string, what: string): void => {
    if (values.has(name)) fail("duplicateName", `${what} ${name}`, "値の名前空間で名前が重複しています");
    values.add(name);
  };
  const constNames: ReadonlySet<string> = new Set(m.consts.map((c) => c.name));
  const varNames: ReadonlySet<string> = new Set(m.vars.map((v) => v.name));
  const overlapsOuter = (name: string, scope: ReadonlySet<string> | ReadonlyMap<string, unknown>): boolean =>
    scope.has(name) || constNames.has(name) || varNames.has(name);
  const overlapMessage = (name: string): string => `名前 ${name} が外側の束縛、定数、状態変数のいずれかと重なっています`;

  const validTy = (t: TyType, location: string): boolean => {
    switch (t.kind) {
      case "bool":
      case "int":
        return true;
      case "named":
        if (!types.has(t.name)) {
          fail("undefinedReference", location, `型 ${t.name} が定義されていません`);
          return false;
        }
        return true;
      case "set":
      case "list":
        return validTy(t.elem, location);
      case "map":
        return validTy(t.key, location) && validTy(t.value, location);
      case "option":
        return validTy(t.inner, location);
      case "result":
        return validTy(t.ok, location) && validTy(t.err, location);
    }
  };

  for (const t of m.types) {
    const loc = `型 ${t.name}`;
    switch (t.kind) {
      case "enum": {
        if (new Set(t.members).size !== t.members.length) fail("duplicateName", loc, "列挙の値が重複しています");
        if (t.members.length === 0) fail("invalidConstraint", loc, "列挙の値がありません");
        break;
      }
      case "record": {
        if (new Set(t.fields.map((f) => f.name)).size !== t.fields.length) fail("duplicateName", loc, "フィールド名が重複しています");
        for (const f of t.fields) validTy(f.ty, `${loc}.${f.name}`);
        break;
      }
      case "sum": {
        if (new Set(t.variants.map((v) => v.name)).size !== t.variants.length) fail("duplicateName", loc, "構成子が重複しています");
        for (const v of t.variants) if (v.payload !== undefined) validTy(v.payload, `${loc}.${v.name}`);
        break;
      }
      case "string": {
        if (t.minLength !== undefined && t.maxLength !== undefined && t.minLength > t.maxLength) {
          fail("invalidConstraint", loc, "長さの下限が上限を超えています");
        }
        if (t.notBlank === true && t.maxLength === 0) fail("invalidConstraint", loc, "空白だけの値を拒否する型の長さの上限が 0 です");
        if (t.secret === true && !isWithinCharset(t.charset, "ascii")) fail("invalidConstraint", loc, `秘密の型には文字集合 ${t.charset} を指定できません`);
        if (t.format !== undefined) {
          if (t.charset !== "ascii") fail("invalidConstraint", loc, `書式 ${t.format} は、文字集合 ascii の型にだけ指定できます`);
          if (t.secret === true) fail("invalidConstraint", loc, "秘密の型には書式を指定できません");
          const fits = formats[t.format].lengths.some((n) => n >= (t.minLength ?? 0) && n <= (t.maxLength ?? Number.POSITIVE_INFINITY));
          if (!fits) fail("invalidConstraint", loc, `書式 ${t.format} に合う長さの値がありません`);
        }
        break;
      }
      case "duration": {
        if (t.min !== undefined && t.max !== undefined && t.min > t.max) fail("invalidConstraint", loc, "期間の下限が上限を超えています");
        break;
      }
      case "id":
      case "bytes":
      case "uri":
        break;
    }
  }

  const declOf = (t: TyType): TypeDecl | undefined => (t.kind === "named" ? types.get(t.name) : undefined);

  const showTy = Ty.show;
  const expect = (actual: TyType | undefined, expected: TyType, location: string, what: string): void => {
    if (actual !== undefined && !Ty.equals(actual, expected)) {
      fail("typeMismatch", location, `${what}の型が一致しません: 期待 ${showTy(expected)}、実際 ${showTy(actual)}`);
    }
  };

  const signatureOfExtern = (e: Module["externs"][number]): TyType =>
    e.failure === undefined ? e.returns : Ty.result(e.returns, e.failure);

  for (const e of m.externs) {
    claim(e.name, "外部関数");
    for (const p of e.params) validTy(p.ty, `外部関数 ${e.name}.${p.name}`);
    validTy(e.returns, `外部関数 ${e.name}`);
    if (e.failure !== undefined) validTy(e.failure, `外部関数 ${e.name}`);
    fnSigs.set(e.name, { params: e.params, returns: signatureOfExtern(e), index: -1 });
    if (!asciiOnlyRuntimes.has(e.runtime)) continue;
    for (const p of e.params) {
      if (!isWithinCharset(charsetOf(declOf(p.ty)), "ascii")) {
        fail("typeMismatch", `外部関数 ${e.name}.${p.name}`, `標準の部品 ${e.runtime} に渡す型 ${showTy(p.ty)} の文字集合が ascii の範囲ではありません`);
      }
    }
  }

  const consts = new Map<string, TyType>();
  const vars = new Map<string, TyType>();

  const variantsOf = (
    t: TyType,
  ): ReadonlyMap<string, TyType | undefined> | undefined => {
    switch (t.kind) {
      case "option":
        return new Map<string, TyType | undefined>([["Some", t.inner], ["None", undefined]]);
      case "result":
        return new Map<string, TyType | undefined>([["Ok", t.ok], ["Err", t.err]]);
      case "named": {
        const d = types.get(t.name);
        if (d?.kind === "enum") return new Map(d.members.map((x): [string, TyType | undefined] => [x, undefined]));
        if (d?.kind === "sum") return new Map(d.variants.map((v): [string, TyType | undefined] => [v.name, v.payload]));
        return undefined;
      }
      default:
        return undefined;
    }
  };

  const checkBranches = (
    scrutTy: TyType,
    declared: TyType,
    branches: readonly { readonly variant: string; readonly binder?: string }[],
    location: string,
  ): ReadonlyMap<string, TyType | undefined> | undefined => {
    expect(scrutTy, declared, location, "match の対象の注釈");
    const variants = variantsOf(scrutTy);
    if (variants === undefined) {
      fail("typeMismatch", location, `型 ${showTy(scrutTy)} は match できません`);
      return undefined;
    }
    const seen = new Set<string>();
    for (const b of branches) {
      if (!variants.has(b.variant)) fail("undefinedReference", location, `構成子 ${b.variant} は ${showTy(scrutTy)} にありません`);
      if (seen.has(b.variant)) fail("nonExhaustiveMatch", location, `構成子 ${b.variant} の腕が重複しています`);
      seen.add(b.variant);
      if (b.binder !== undefined && variants.get(b.variant) === undefined && variants.has(b.variant)) {
        fail("typeMismatch", location, `構成子 ${b.variant} は値を持たないため束縛できません`);
      }
    }
    for (const v of variants.keys()) {
      if (!seen.has(v)) fail("nonExhaustiveMatch", location, `構成子 ${v} の腕がありません`);
    }
    return variants;
  };

  const infer = (e: Expr, scope: Scope, mode: Mode, location: string, allowedFns: ReadonlySet<string> | undefined): TyType | undefined => {
    const go = (x: Expr, s: Scope = scope): TyType | undefined => infer(x, s, mode, location, allowedFns);
    const extend = (s: Scope, name: string, t: TyType | undefined): Scope =>
      t === undefined ? s : new Map([...s, [name, t]]);
    const bound = (name: string, s: Scope): void => {
      if (overlapsOuter(name, s)) fail("duplicateName", location, overlapMessage(name));
    };
    switch (e.kind) {
      case "bool":
        return Ty.bool;
      case "int": {
        if (!Number.isSafeInteger(e.value)) fail("invalidLiteral", location, `整数リテラル ${e.value} は安全な整数の範囲の整数ではありません`);
        return Ty.int;
      }
      case "idLit": {
        if (types.get(e.type)?.kind !== "id") fail("typeMismatch", location, `型 ${e.type} は ID 型ではありません`);
        return Ty.named(e.type);
      }
      case "enumLit": {
        const d = types.get(e.type);
        if (d?.kind !== "enum") fail("typeMismatch", location, `型 ${e.type} は列挙型ではありません`);
        else if (!d.members.includes(e.member)) fail("undefinedReference", location, `${e.type} に値 ${e.member} がありません`);
        return Ty.named(e.type);
      }
      case "strLit": {
        const d = types.get(e.type);
        if (d?.kind !== "string" && d?.kind !== "uri") fail("typeMismatch", location, `型 ${e.type} は文字列型でも URI 型でもありません`);
        else {
          const v = describeWrittenViolation(d, e.value);
          if (v !== undefined) fail("invalidLiteral", location, `リテラル ${JSON.stringify(e.value)} が型 ${e.type} の制約に反します: ${v}`);
        }
        return Ty.named(e.type);
      }
      case "durationLit": {
        const d = types.get(e.type);
        if (!Number.isSafeInteger(e.seconds)) fail("invalidLiteral", location, `期間リテラル ${e.seconds} 秒は安全な整数の範囲の整数ではありません`);
        if (d?.kind !== "duration") fail("typeMismatch", location, `型 ${e.type} は期間型ではありません`);
        else if ((d.min !== undefined && e.seconds < d.min) || (d.max !== undefined && e.seconds > d.max)) {
          fail("invalidLiteral", location, `期間 ${e.seconds} 秒が型 ${e.type} の範囲外です`);
        }
        return Ty.named(e.type);
      }
      case "durationSeconds": {
        const t = go(e.value);
        if (t !== undefined && declOf(t)?.kind !== "duration") fail("typeMismatch", location, "durationSeconds の引数が期間型ではありません");
        return Ty.int;
      }
      case "ref": {
        const t = scope.get(e.name) ?? consts.get(e.name) ?? (mode === "state" ? vars.get(e.name) : undefined);
        if (t === undefined) {
          if (vars.has(e.name) && mode === "init") fail("invalidInit", location, `初期値の式が状態変数 ${e.name} を参照しています`);
          else if (vars.has(e.name)) fail("impureReference", location, `純粋な式が状態変数 ${e.name} を参照しています`);
          else fail("undefinedReference", location, `名前 ${e.name} が定義されていません`);
        }
        return t;
      }
      case "field": {
        const t = go(e.target);
        if (t === undefined) return undefined;
        const d = declOf(t);
        if (d?.kind !== "record") {
          fail("typeMismatch", location, `型 ${showTy(t)} はレコードではありません`);
          return undefined;
        }
        const f = d.fields.find((x) => x.name === e.name);
        if (f === undefined) fail("undefinedReference", location, `フィールド ${e.name} が ${d.name} にありません`);
        return f?.ty;
      }
      case "record": {
        const d = types.get(e.type);
        if (d?.kind !== "record") {
          fail("typeMismatch", location, `型 ${e.type} はレコードではありません`);
          return Ty.named(e.type);
        }
        for (const f of d.fields) {
          const given = e.fields.find((x) => x.name === f.name);
          if (given === undefined) fail("typeMismatch", location, `フィールド ${f.name} の値がありません`);
          else expect(go(given.value), f.ty, location, `フィールド ${f.name}`);
        }
        for (const g of e.fields) if (!d.fields.some((f) => f.name === g.name)) fail("undefinedReference", location, `フィールド ${g.name} が ${d.name} にありません`);
        return Ty.named(e.type);
      }
      case "with": {
        const t = go(e.target);
        if (t === undefined) return undefined;
        const d = declOf(t);
        if (d?.kind !== "record") {
          fail("typeMismatch", location, `型 ${showTy(t)} はレコードではありません`);
          return undefined;
        }
        for (const u of e.updates) {
          const f = d.fields.find((x) => x.name === u.name);
          if (f === undefined) fail("undefinedReference", location, `フィールド ${u.name} が ${d.name} にありません`);
          else expect(go(u.value), f.ty, location, `フィールド ${u.name}`);
        }
        return t;
      }
      case "variant": {
        const d = types.get(e.type);
        if (d?.kind !== "sum") {
          fail("typeMismatch", location, `型 ${e.type} は直和型ではありません`);
          return Ty.named(e.type);
        }
        const v = d.variants.find((x) => x.name === e.name);
        if (v === undefined) fail("undefinedReference", location, `構成子 ${e.name} が ${d.name} にありません`);
        else if (v.payload === undefined && e.payload !== undefined) fail("typeMismatch", location, `構成子 ${e.name} は値を持ちません`);
        else if (v.payload !== undefined && e.payload === undefined) fail("typeMismatch", location, `構成子 ${e.name} には値が必要です`);
        else if (v.payload !== undefined && e.payload !== undefined) expect(go(e.payload), v.payload, location, `構成子 ${e.name} の値`);
        return Ty.named(e.type);
      }
      case "some": {
        expect(go(e.value), e.inner, location, "some の注釈");
        validTy(e.inner, location);
        return Ty.option(e.inner);
      }
      case "none":
        validTy(e.inner, location);
        return Ty.option(e.inner);
      case "ok": {
        expect(go(e.value), e.okTy, location, "ok の注釈");
        validTy(e.errTy, location);
        return Ty.result(e.okTy, e.errTy);
      }
      case "err": {
        expect(go(e.value), e.errTy, location, "err の注釈");
        validTy(e.okTy, location);
        return Ty.result(e.okTy, e.errTy);
      }
      case "constraint": {
        expect(go(e.body), Ty.bool, location, `制約 ${e.constraint.id} の式`);
        return Ty.bool;
      }
      case "not": {
        expect(go(e.operand), Ty.bool, location, "not の引数");
        return Ty.bool;
      }
      case "binary": {
        const l = go(e.left);
        const r = go(e.right);
        switch (e.op) {
          case "and":
          case "or":
          case "implies":
            expect(l, Ty.bool, location, "論理演算の左辺");
            expect(r, Ty.bool, location, "論理演算の右辺");
            return Ty.bool;
          case "eq":
          case "neq":
            if (l !== undefined && r !== undefined) expect(r, l, location, "比較の右辺");
            return Ty.bool;
          case "lt":
          case "le":
          case "gt":
          case "ge":
            expect(l, Ty.int, location, "大小比較の左辺");
            expect(r, Ty.int, location, "大小比較の右辺");
            return Ty.bool;
          case "add":
          case "sub":
            expect(l, Ty.int, location, "算術演算の左辺");
            expect(r, Ty.int, location, "算術演算の右辺");
            return Ty.int;
        }
        return undefined;
      }
      case "if": {
        expect(go(e.cond), Ty.bool, location, "if の条件");
        const a = go(e.whenTrue);
        const b = go(e.whenFalse);
        if (a !== undefined && b !== undefined) expect(b, a, location, "if の else 側");
        return a ?? b;
      }
      case "match": {
        const st = go(e.scrutinee);
        let result: TyType | undefined;
        if (st === undefined) {
          for (const b of e.branches) go(b.body);
          return undefined;
        }
        const variants = checkBranches(st, e.scrutineeTy, e.branches, location);
        for (const b of e.branches) {
          const payload = variants?.get(b.variant);
          let s = scope;
          if (b.binder !== undefined) {
            bound(b.binder, s);
            s = extend(s, b.binder, payload);
          }
          const bt = go(b.body, s);
          if (result === undefined) result = bt;
          else if (bt !== undefined) expect(bt, result, location, `match の腕 ${b.variant}`);
        }
        return result;
      }
      case "let": {
        const v = go(e.value);
        bound(e.name, scope);
        return go(e.body, extend(scope, e.name, v));
      }
      case "call": {
        const sig = fnSigs.get(e.fn);
        if (sig === undefined) {
          fail("undefinedReference", location, `関数 ${e.fn} が定義されていません`);
          e.args.forEach((a) => go(a));
          return undefined;
        }
        if (allowedFns !== undefined && !allowedFns.has(e.fn)) fail("callOrder", location, `関数 ${e.fn} はこの位置より後に定義されています`);
        if (e.args.length !== sig.params.length) {
          fail("arity", location, `関数 ${e.fn} は引数 ${sig.params.length} 個ですが ${e.args.length} 個渡されています`);
        }
        e.args.forEach((a, i) => {
          const p = sig.params[i];
          const at = go(a);
          if (p !== undefined) expect(at, p.ty, location, `関数 ${e.fn} の引数 ${p.name}`);
        });
        return sig.returns;
      }
      case "setLit":
      case "listLit": {
        validTy(e.elem, location);
        for (const i of e.items) expect(go(i), e.elem, location, "要素");
        return e.kind === "setLit" ? Ty.set(e.elem) : Ty.list(e.elem);
      }
      case "contains": {
        const s = go(e.set);
        const i = go(e.item);
        if (s !== undefined && s.kind !== "set") fail("typeMismatch", location, "contains の対象が Set ではありません");
        else if (s !== undefined) expect(i, s.elem, location, "contains の要素");
        return Ty.bool;
      }
      case "union":
      case "exclude": {
        const l = go(e.left);
        const r = go(e.right);
        if (l !== undefined && l.kind !== "set") fail("typeMismatch", location, "集合演算の左辺が Set ではありません");
        else if (l !== undefined && r !== undefined) expect(r, l, location, "集合演算の右辺");
        return l;
      }
      case "size": {
        const s = go(e.set);
        if (s !== undefined && s.kind !== "set") fail("typeMismatch", location, "size の対象が Set ではありません");
        return Ty.int;
      }
      case "quantify": {
        const s = go(e.set);
        if (s !== undefined && s.kind !== "set") {
          fail("typeMismatch", location, "量化の対象が Set ではありません");
          return undefined;
        }
        bound(e.param, scope);
        const bt = go(e.body, extend(scope, e.param, s?.kind === "set" ? s.elem : undefined));
        if (e.op === "mapSet") return bt === undefined ? undefined : Ty.set(bt);
        expect(bt, Ty.bool, location, "述語");
        return e.op === "filter" ? s : Ty.bool;
      }
      case "fold": {
        const s = go(e.set);
        const init = go(e.init);
        if (s !== undefined && s.kind !== "set") fail("typeMismatch", location, "fold の対象が Set ではありません");
        bound(e.acc, scope);
        bound(e.param, scope);
        const inner = extend(extend(scope, e.acc, init), e.param, s?.kind === "set" ? s.elem : undefined);
        const bt = go(e.body, inner);
        if (init !== undefined) expect(bt, init, location, "fold の本体");
        return init;
      }
      case "split": {
        const v = go(e.value);
        const from = v === undefined ? undefined : declOf(v);
        const sourceCharset = charsetOf(from);
        if (v !== undefined && sourceCharset === undefined) fail("typeMismatch", location, `split の対象の型 ${showTy(v)} に文字集合の制約がありません`);
        if (from?.kind === "string" && from.secret === true) fail("typeMismatch", location, `split の対象の型 ${from.name} が秘密です`);
        const into = types.get(e.into);
        if (into?.kind !== "string") fail("typeMismatch", location, `split の要素型 ${e.into} が文字列型ではありません`);
        else {
          if (into.secret === true) fail("typeMismatch", location, `split の要素型 ${into.name} が秘密です`);
          if (into.notBlank === true) fail("typeMismatch", location, `split の要素型 ${into.name} は空白だけの値を拒否します`);
          if (into.format !== undefined) fail("typeMismatch", location, `split の要素型 ${into.name} に書式 ${into.format} があります`);
          if (from !== undefined && sourceCharset !== undefined && !isWithinCharset(sourceCharset, into.charset)) {
            fail("typeMismatch", location, `split の対象の型 ${from.name} の文字集合 ${sourceCharset} が、要素型 ${into.name} の文字集合 ${into.charset} に含まれません`);
          }
        }
        if (e.separator.length === 0) fail("invalidLiteral", location, "split の区切りが空です");
        if (loneSurrogate.test(e.separator)) fail("invalidLiteral", location, `split の区切りに${loneSurrogateMessage}`);
        return Ty.list(Ty.named(e.into));
      }
      case "join": {
        const l = go(e.list);
        const elem = l?.kind === "list" ? declOf(l.elem) : undefined;
        if (l !== undefined && l.kind !== "list") fail("typeMismatch", location, "join の対象が List ではありません");
        else if (l !== undefined) {
          if (elem?.kind !== "string") fail("typeMismatch", location, "join の要素型が文字列型ではありません");
          else if (elem.secret === true) fail("typeMismatch", location, `join の要素型 ${elem.name} が秘密です`);
        }
        if (e.separator.length === 0) fail("invalidLiteral", location, "join の区切りが空です");
        const into = types.get(e.into);
        if (into?.kind !== "string") {
          fail("typeMismatch", location, `join の結果の型 ${e.into} が文字列型ではありません`);
        } else {
          if (into.secret === true) fail("typeMismatch", location, `join の結果の型 ${e.into} が秘密です`);
          if (elem?.kind === "string" && !isWithinCharset(charsetOf(elem), into.charset)) {
            fail("typeMismatch", location, `join の要素型 ${elem.name} の文字集合 ${elem.charset} が、結果の型 ${into.name} の文字集合 ${into.charset} に含まれません`);
          }
          if (into.maxLength !== undefined) fail("typeMismatch", location, `join の結果の型 ${e.into} に長さの上限があります`);
          if (into.minLength !== undefined && into.minLength > 0) fail("typeMismatch", location, `join の結果の型 ${e.into} の長さの下限が 0 ではありません`);
          if (into.notBlank === true) fail("typeMismatch", location, `join の結果の型 ${e.into} は空白だけの値を拒否します`);
          if (into.format !== undefined) fail("typeMismatch", location, `join の結果の型 ${e.into} に書式 ${into.format} があります`);
          const violation = e.separator.length === 0 ? undefined : describeWrittenViolation(into, e.separator);
          if (violation !== undefined) fail("invalidLiteral", location, `join の区切りが型 ${e.into} の制約に反します: ${violation}`);
        }
        return Ty.named(e.into);
      }
      case "listFold": {
        const l = go(e.list);
        const init = go(e.init);
        if (l !== undefined && l.kind !== "list") fail("typeMismatch", location, "listFold の対象が List ではありません");
        bound(e.acc, scope);
        bound(e.param, scope);
        const inner = extend(extend(scope, e.acc, init), e.param, l?.kind === "list" ? l.elem : undefined);
        const bt = go(e.body, inner);
        if (init !== undefined) expect(bt, init, location, "listFold の本体");
        return init;
      }
      case "listFilter": {
        const l = go(e.list);
        if (l !== undefined && l.kind !== "list") fail("typeMismatch", location, "listFilter の対象が List ではありません");
        bound(e.param, scope);
        const bt = go(e.body, extend(scope, e.param, l?.kind === "list" ? l.elem : undefined));
        expect(bt, Ty.bool, location, "述語");
        return l?.kind === "list" ? l : undefined;
      }
      case "mapLit": {
        validTy(e.key, location);
        validTy(e.value, location);
        for (const en of e.entries) {
          expect(go(en.key), e.key, location, "Map のキー");
          expect(go(en.value), e.value, location, "Map の値");
        }
        const duplicable = duplicableKeys(e.entries);
        if (duplicable.length > 0) {
          const keys = [...new Set(duplicable.map(describeExpr))].join("、");
          const puts = e.entries.map((en) => `.put(${describeExpr(en.key)}, ${describeExpr(en.value)})`).join("");
          fail(
            "invalidLiteral",
            location,
            `Map のリテラルのキーが重複するおそれがあります。重複しうるキーの式: ${keys}。空の Map に put で順に加えてください: mapLit(キーの型, 値の型, [])${puts}。put は、同じキーを加えると後の値で上書きします`,
          );
        }
        return Ty.map(e.key, e.value);
      }
      case "mapBy": {
        const s = go(e.set);
        if (s !== undefined && s.kind !== "set") {
          fail("typeMismatch", location, "mapBy の対象が Set ではありません");
          return undefined;
        }
        bound(e.param, scope);
        const bt = go(e.body, extend(scope, e.param, s?.kind === "set" ? s.elem : undefined));
        return s?.kind === "set" && bt !== undefined ? Ty.map(s.elem, bt) : undefined;
      }
      case "mapGet": {
        const mt = go(e.map);
        const k = go(e.key);
        if (mt === undefined) return undefined;
        if (mt.kind !== "map") {
          fail("typeMismatch", location, "Map ではありません");
          return undefined;
        }
        expect(k, mt.key, location, "Map のキー");
        return mt.value;
      }
      case "mapPut": {
        const mt = go(e.map);
        const k = go(e.key);
        const v = go(e.value);
        if (mt === undefined) return undefined;
        if (mt.kind !== "map") {
          fail("typeMismatch", location, "Map ではありません");
          return undefined;
        }
        expect(k, mt.key, location, "Map のキー");
        expect(v, mt.value, location, "Map の値");
        return mt;
      }
      case "mapKeys": {
        const mt = go(e.map);
        if (mt !== undefined && mt.kind !== "map") {
          fail("typeMismatch", location, "Map ではありません");
          return undefined;
        }
        return mt === undefined ? undefined : Ty.set(mt.key);
      }
      case "representatives": {
        const d = types.get(e.type);
        if (d === undefined) fail("undefinedReference", location, `型 ${e.type} が定義されていません`);
        else if (mode === "pure") fail("impureReference", location, "代表値の集合は純粋関数と抽象の本体から参照できません");
        return Ty.set(Ty.named(e.type));
      }
    }
  };

  for (const c of m.consts) {
    claim(c.name, "定数");
    validTy(c.ty, `定数 ${c.name}`);
    expect(infer(c.value, new Map(), "pure", `定数 ${c.name}`, undefined), c.ty, `定数 ${c.name}`, "値");
    consts.set(c.name, c.ty);
  }
  m.fns.forEach((f, index) => fnSigs.set(f.name, { params: f.params, returns: f.returns, index }));
  for (const v of m.vars) vars.set(v.name, v.ty);
  m.fns.forEach((f, index) => {
    const loc = `関数 ${f.name}`;
    claim(f.name, "関数");
    const names = new Set<string>();
    for (const p of f.params) {
      if (names.has(p.name)) fail("duplicateName", loc, `引数 ${p.name} が重複しています`);
      names.add(p.name);
      validTy(p.ty, `${loc}.${p.name}`);
    }
    validTy(f.returns, loc);
    const allowed = new Set([...m.externs.map((x) => x.name), ...m.fns.slice(0, index).map((x) => x.name)]);
    const scope = new Map(f.params.map((p): [string, TyType] => [p.name, p.ty]));
    expect(infer(f.body, scope, "pure", loc, allowed), f.returns, loc, "戻り値");
    if (f.exception !== undefined && f.exception.reason.trim() === "") fail("missingReason", loc, "判断の例外に理由がありません");
  });

  for (const v of m.vars) {
    claim(v.name, "状態変数");
    validTy(v.ty, `状態変数 ${v.name}`);
  }

  const initialized = new Set<string>();
  let initScope: Scope = new Map();
  for (const b of m.init.binds) {
    if (overlapsOuter(b.name, initScope)) fail("duplicateName", "init", overlapMessage(b.name));
    if (b.kind === "pick") {
      const ft = infer(b.from, initScope, "init", "init", undefined);
      if (ft !== undefined && ft.kind !== "set") fail("typeMismatch", "init", "pick の対象が Set ではありません");
      else if (ft !== undefined) initScope = new Map([...initScope, [b.name, ft.elem]]);
    } else {
      const vt = infer(b.value, initScope, "init", "init", undefined);
      if (vt !== undefined) initScope = new Map([...initScope, [b.name, vt]]);
    }
  }
  for (const i of m.init.assigns) {
    const t = vars.get(i.variable);
    if (t === undefined) fail("undefinedReference", "init", `状態変数 ${i.variable} がありません`);
    if (initialized.has(i.variable)) fail("invalidInit", "init", `状態変数 ${i.variable} が複数回初期化されています`);
    initialized.add(i.variable);
    const vt = infer(i.value, initScope, "init", `init ${i.variable}`, undefined);
    if (t !== undefined) expect(vt, t, `init ${i.variable}`, "初期値");
  }
  for (const v of vars.keys()) if (!initialized.has(v)) fail("invalidInit", "init", `状態変数 ${v} が初期化されていません`);

  const checkSteps = (steps: readonly ActionStep[], scope: Scope, assigned: ReadonlySet<string>, location: string): void => {
    const seen = new Set(assigned);
    steps.forEach((s, i) => {
      switch (s.kind) {
        case "require":
          expect(infer(s.cond, scope, "state", location, undefined), Ty.bool, location, "require の条件");
          break;
        case "assign": {
          const t = vars.get(s.variable);
          if (t === undefined) fail("undefinedReference", location, `状態変数 ${s.variable} がありません`);
          if (seen.has(s.variable)) fail("invalidActionStructure", location, `状態変数 ${s.variable} が同じ経路で複数回代入されています`);
          seen.add(s.variable);
          const vt = infer(s.value, scope, "state", location, undefined);
          if (t !== undefined) expect(vt, t, location, `${s.variable} への代入`);
          break;
        }
        case "match": {
          if (i !== steps.length - 1) fail("invalidActionStructure", location, "match はステップ列の最後でなければなりません");
          const st = infer(s.scrutinee, scope, "state", location, undefined);
          const variants = st === undefined ? undefined : checkBranches(st, s.scrutineeTy, s.branches, location);
          for (const b of s.branches) {
            if (b.binder !== undefined && overlapsOuter(b.binder, scope)) fail("duplicateName", location, overlapMessage(b.binder));
            const payload = variants?.get(b.variant);
            const inner = b.binder !== undefined && payload !== undefined ? new Map([...scope, [b.binder, payload]]) : scope;
            checkSteps(b.steps, inner, seen, location);
          }
          break;
        }
      }
    });
  };

  const bindScope = (binds: readonly Binding[], outer: Scope, loc: string): Scope => {
    let scope = outer;
    for (const b of binds) {
      if (overlapsOuter(b.name, scope)) fail("duplicateName", loc, overlapMessage(b.name));
      if (b.kind === "pick") {
        const ft = infer(b.from, scope, "state", loc, undefined);
        if (ft !== undefined && ft.kind !== "set") fail("typeMismatch", loc, "pick の対象が Set ではありません");
        else if (ft !== undefined) scope = new Map([...scope, [b.name, ft.elem]]);
      } else {
        const vt = infer(b.value, scope, "state", loc, undefined);
        if (vt !== undefined) scope = new Map([...scope, [b.name, vt]]);
      }
    }
    return scope;
  };

  for (const a of m.actions) {
    const loc = `アクション ${a.name}`;
    claim(a.name, "アクション");
    const scope = bindScope(a.binds, new Map(), loc);
    checkSteps(a.steps, scope, new Set(), loc);
    if (a.response?.kind !== "respond") continue;
    const { ty, refusal, applied, body } = a.response;
    validTy(ty, loc);
    validTy(refusal.ty, loc);
    if (overlapsOuter(refusal.name, scope)) fail("duplicateName", loc, overlapMessage(refusal.name));
    const withRefusal = new Map([...scope, [refusal.name, Ty.option(refusal.ty)]]);
    if (overlapsOuter(applied, withRefusal)) fail("duplicateName", loc, overlapMessage(applied));
    expect(infer(body, new Map([...withRefusal, [applied, Ty.bool]]), "state", loc, undefined), ty, loc, "応答の式");
  }

  for (const o of m.operations ?? []) {
    const loc = `操作 ${o.name}`;
    validTy(o.request.ty, loc);
    validTy(o.response, loc);
    if (overlapsOuter(o.request.name, new Set())) fail("duplicateName", loc, overlapMessage(o.request.name));
    const scope = bindScope(o.binds, new Map([[o.request.name, o.request.ty]]), loc);
    checkSteps(o.steps, scope, new Set(), loc);
    expect(infer(o.reply, scope, "state", loc, undefined), o.response, loc, "応答の式");
    if (o.modelOnly !== undefined && o.modelOnly.trim() === "") fail("missingReason", loc, "modelOnly の理由がありません");
  }
  for (const a of m.actorActions ?? []) {
    const { exchange } = a;
    const operation = m.operations?.find((o) => o.name === exchange?.operation);
    if (exchange === undefined || operation === undefined) continue;
    const loc = `登場人物のアクション ${a.name}`;
    const scope = bindScope(a.binds, new Map(), loc);
    expect(infer(exchange.request, scope, "state", loc, undefined), operation.request.ty, loc, "要求の式");
  }

  for (const i of m.invariants) {
    const loc = `不変条件 ${i.name}`;
    claim(i.name, "不変条件");
    expect(infer(i.formula, new Map(), "state", loc, undefined), Ty.bool, loc, "式");
  }
  for (const r of m.reaches) {
    const loc = `到達確認 ${r.name}`;
    claim(r.name, "到達確認");
    expect(infer(r.formula, new Map(), "state", loc, undefined), Ty.bool, loc, "式");
  }

  const scopeNames = new Set<string>();
  const sameNames = (names: readonly string[], known: ReadonlySet<string>, what: string, loc: string): void => {
    if (new Set(names).size !== names.length) fail("invalidScope", loc, `${what}が重複しています`);
    for (const n of names) if (!known.has(n)) fail("invalidScope", loc, `${what} ${n} がモジュールにありません`);
  };
  for (const sc of m.scopes) {
    const loc = `検査範囲 ${sc.name}`;
    if (scopeNames.has(sc.name)) fail("duplicateName", loc, "検査範囲の名前が重複しています");
    scopeNames.add(sc.name);
    if (sc.summary.trim() === "") fail("invalidScope", loc, "検査範囲の説明が空です");
    const choices = m.consts.filter((c) => c.role === "choice");
    const given = new Map(sc.values.map((v): [string, Expr] => [v.name, v.value]));
    if (given.size !== sc.values.length) fail("invalidScope", loc, "同じ定数に値が複数あります");
    for (const v of sc.values) {
      const c = choices.find((x) => x.name === v.name);
      if (c === undefined) {
        fail("invalidScope", loc, `定数 ${v.name} は検査範囲で選ぶ値ではありません`);
        continue;
      }
      expect(infer(v.value, new Map(), "pure", `${loc} ${v.name}`, undefined), c.ty, `${loc} ${v.name}`, "値");
      if (v.value.kind === "setLit") {
        if (v.value.items.length === 0) fail("invalidScope", loc, `定数 ${v.name} の集合が空です`);
        const items = v.value.items.map((i) => JSON.stringify(i));
        if (new Set(items).size !== items.length) fail("invalidScope", loc, `定数 ${v.name} の集合に重複した値があります`);
        if (c.value.kind === "setLit") {
          const universe = new Set(c.value.items.map((i) => JSON.stringify(i)));
          if (items.some((i) => !universe.has(i))) fail("invalidScope", loc, `定数 ${v.name} の値がモデル全体の値の集合に含まれません`);
        }
      }
    }
    for (const c of choices) if (!given.has(c.name)) fail("invalidScope", loc, `定数 ${c.name} の値がありません`);
    sameNames(sc.actions, new Set(m.actions.map((x) => x.name)), "アクション", loc);
    sameNames(sc.invariants, new Set(m.invariants.map((x) => x.name)), "不変条件", loc);
    sameNames(sc.reaches, new Set(m.reaches.map((x) => x.name)), "到達確認", loc);
    if (new Set(sc.mutants).size !== sc.mutants.length) fail("invalidScope", loc, "変異が重複しています");
    if (sc.actions.length === 0) fail("invalidScope", loc, "有効にするアクションがありません");
    if (sc.invariants.length === 0) fail("invalidScope", loc, "対象の不変条件がありません");
    if (sc.reaches.length === 0) fail("invalidScope", loc, "到達確認がありません");
    const known = sc.knownViolations ?? [];
    if (new Set(known.map((k) => k.invariant)).size !== known.length) fail("invalidScope", loc, "既知の違反が重複しています");
    for (const k of known) {
      if (!sc.invariants.includes(k.invariant)) fail("invalidScope", loc, `不変条件 ${k.invariant} は、この検査範囲の対象ではありません`);
      if (k.reason.trim() === "") fail("missingReason", loc, `不変条件 ${k.invariant} の既知の違反に理由がありません`);
    }
  }
  for (const name of knownViolatedIn(m.scopes)) {
    const controlled = m.scopes.some((sc) => sc.invariants.includes(name) && !knownViolatedIn([sc]).has(name));
    if (!controlled) {
      fail("invalidScope", `不変条件 ${name}`, "既知の違反としていますが、成立を確かめる対照の検査範囲がありません");
    }
  }

  const abstractedTypes = new Set<string>();
  for (const a of m.typeAbstractions) {
    const loc = `型の抽象 ${a.concrete}`;
    const d = types.get(a.concrete);
    if (d === undefined) {
      fail("invalidAbstraction", loc, "抽象の対象の型が定義されていません");
      continue;
    }
    if (abstractedTypes.has(a.concrete)) fail("invalidAbstraction", loc, "同じ型の抽象が複数あります");
    abstractedTypes.add(a.concrete);
    if (a.kind === "integer") {
      if (d.kind !== "duration") fail("invalidAbstraction", loc, "整数への抽象は期間型にだけ宣言できます");
      continue;
    }
    if (d.kind !== "string" && d.kind !== "uri" && d.kind !== "bytes") {
      fail("invalidAbstraction", loc, "代表値への抽象は文字列型・URI 型・バイト列型にだけ宣言できます");
      continue;
    }
    if (a.representatives.length === 0) fail("invalidAbstraction", loc, "代表値がありません");
    if (new Set(a.representatives.map((r) => r.label)).size !== a.representatives.length) fail("invalidAbstraction", loc, "代表値の名前が重複しています");
    if (new Set(a.representatives.map((r) => r.value)).size !== a.representatives.length) fail("invalidAbstraction", loc, "代表値が指す具体値が重複しています");
    for (const r of a.representatives) {
      const v = describeWrittenViolation(d, r.value);
      if (v !== undefined) fail("invalidAbstraction", loc, `代表値 ${r.label} の具体値が型の制約に反します: ${v}`);
    }
  }

  const checkAbstraction = (a: FnAbstraction): void => {
    const loc = `関数の抽象 ${a.fn}`;
    const idx = m.fns.findIndex((f) => f.name === a.fn);
    const f = m.fns[idx];
    if (f === undefined) {
      fail("invalidAbstraction", loc, "抽象の対象は具体定義を持つ純粋関数でなければなりません");
      return;
    }
    if (f.params.length !== a.params.length || f.params.some((p, i) => p.name !== a.params[i]?.name || !Ty.equals(p.ty, a.params[i]?.ty ?? Ty.bool))) {
      fail("invalidAbstraction", loc, "引数が具体定義と一致しません");
    }
    if (!Ty.equals(f.returns, a.returns)) fail("invalidAbstraction", loc, "戻り値の型が具体定義と一致しません");
    const allowed = new Set([...m.externs.map((x) => x.name), ...m.fns.slice(0, idx).map((x) => x.name)]);
    const scope = new Map(a.params.map((p): [string, TyType] => [p.name, p.ty]));
    expect(infer(a.body, scope, "pure", loc, allowed), a.returns, loc, "抽象の本体");
  };
  const abstractedFns = new Set<string>();
  for (const a of m.fnAbstractions) {
    if (abstractedFns.has(a.fn)) fail("invalidAbstraction", `関数の抽象 ${a.fn}`, "同じ関数の抽象が複数あります");
    abstractedFns.add(a.fn);
    checkAbstraction(a);
  }

  checkActors(m, fail);
  checkAttackerKnowledge(m, fail);
  checkRules(m, fail);
  checkSecrets(m, fail);
  checkProvenance(m, fail, options.coverage);
  if (options.coverage) for (const p of analyzeJudgement(m).problems) fail("hiddenJudgement", `関数 ${p.fn}`, p.message);

  return errors.length === 0 ? Result.ok(m) : Result.err(errors);
};
