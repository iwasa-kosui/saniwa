import type { ActionDef, ActionStep, Expr, FnDef, MatchBranch, Module, Param, TypeDecl } from "../../ir/ir.ts";
import { describeExpr } from "../../ir/describe.ts";
import { Ty } from "../../ir/ir.ts";
import { hasDistinctKeys } from "../../ir/map-keys.ts";
import { Ident, TypeName, VariantName } from "../../ir/name.ts";
import { walkScopedExpr } from "../../ir/scoped.ts";
import { children, rewriteExpr, walkExpr, walkSteps } from "../../ir/transform.ts";
import { Typer } from "../../cone/typer.ts";
import type { TypeEnv } from "../../cone/typer.ts";
import { Result } from "../../result.ts";
import { historyVarsOf, isImplemented, reachableOf } from "./reachable.ts";

export type LowerError = { readonly target: string; readonly reason: string };

export type LowerOptions = {
  // 時刻の経過のように、環境が起こすアクション。実装には含めず、変える状態は呼び出し側が与える
  readonly environment: readonly string[];
  readonly deferMappings?: true;
};

export type Lowered = {
  readonly module: Module;
  readonly stateType: TypeName;
  readonly stateVars: readonly Ident[];
  readonly operations: readonly Ident[];
  readonly environment: readonly Ident[];
  // 環境のアクションだけが変える状態変数。外側の層が、操作のたびに時計などから与える
  readonly environmentVars: readonly Ident[];
  // 操作ごとの、実装が乱数で作る入力
  readonly generatedInputs: ReadonlyMap<Ident, readonly Param[]>;
  readonly deferred: readonly LowerError[];
};

const parsed = <T>(r: Result<T, unknown>, text: string): T => {
  if (!r.ok) throw new Error(`名前として使えません: ${text}`);
  return r.value;
};
const ident = (s: string): Ident => parsed(Ident.parse(s), s);
const typeName = (s: string): TypeName => parsed(TypeName.parse(s), s);
const variantName = (s: string): VariantName => parsed(VariantName.parse(s), s);

const stateParam = ident("state");
const inputParam = ident("params");
const errorField = ident("error");
const responseField = ident("response");
const nextStateLocal = ident("nextState");
const applied = variantName("Applied");
const appliedWithError = variantName("AppliedWithError");
const refused = variantName("Refused");
const notApplicable = variantName("NotApplicable");
const errVariant = "Err";

const yes: Expr = { kind: "bool", value: true };
const no: Expr = { kind: "bool", value: false };
const ref = (name: Ident): Expr => ({ kind: "ref", name });
const fieldOf = (target: Expr, name: Ident): Expr => ({ kind: "field", target, name });
const isTrue = (e: Expr): boolean => e.kind === "bool" && e.value;
const isFalse = (e: Expr): boolean => e.kind === "bool" && !e.value;
const not = (e: Expr): Expr => (isTrue(e) ? no : isFalse(e) ? yes : e.kind === "not" ? e.operand : { kind: "not", operand: e });
const and = (a: Expr, b: Expr): Expr =>
  isTrue(a) ? b : isTrue(b) ? a : isFalse(a) || isFalse(b) ? no : { kind: "binary", op: "and", left: a, right: b };
const or = (a: Expr, b: Expr): Expr =>
  isFalse(a) ? b : isFalse(b) ? a : isTrue(a) || isTrue(b) ? yes : { kind: "binary", op: "or", left: a, right: b };
const same = (a: Expr, b: Expr): boolean => JSON.stringify(a) === JSON.stringify(b);

const operands = (e: Expr, wanted: boolean | undefined): readonly { readonly expr: Expr; readonly wanted: boolean | undefined; readonly sure: boolean }[] => {
  if (e.kind === "not") return [{ expr: e.operand, wanted: wanted === undefined ? undefined : !wanted, sure: true }];
  if (e.kind === "constraint") return [{ expr: e.body, wanted, sure: true }];
  const always = (...xs: readonly Expr[]) => xs.map((expr) => ({ expr, wanted: undefined, sure: true }));
  if (e.kind === "listFilter") return always(e.list);
  if (e.kind === "listFold") return always(e.list, e.init);
  if (e.kind === "quantify" || e.kind === "mapBy") return always(e.set);
  if (e.kind === "fold") return always(e.set, e.init);
  if (e.kind === "if") return always(e.cond);
  if (e.kind === "match") return always(e.scrutinee);
  if (e.kind === "let") return always(e.value);
  if (e.kind !== "binary" || (e.op !== "and" && e.op !== "or" && e.op !== "implies")) {
    return children(e).map((expr) => ({ expr, wanted: undefined, sure: true }));
  }
  const whole = wanted === (e.op === "and");
  const left = e.op === "implies" ? true : wanted;
  return [
    { expr: e.left, wanted: whole ? left : undefined, sure: true },
    { expr: e.right, wanted: whole ? wanted : undefined, sure: whole },
  ];
};

const conjuncts = (e: Expr): readonly Expr[] =>
  e.kind === "constraint" ? conjuncts(e.body) : e.kind === "binary" && e.op === "and" ? [...conjuncts(e.left), ...conjuncts(e.right)] : [e];

type PresentKey = { readonly map: Expr; readonly key: Expr };
type MapGet = Extract<Expr, { readonly kind: "mapGet" }>;

const presentWhen = (cond: Expr, holds: boolean): readonly PresentKey[] => {
  switch (cond.kind) {
    case "constraint":
      return presentWhen(cond.body, holds);
    case "not":
      return presentWhen(cond.operand, !holds);
    case "contains":
      return holds && cond.set.kind === "mapKeys" ? [{ map: cond.set.map, key: cond.item }] : [];
    case "binary":
      if (cond.op === "and") return holds ? [...presentWhen(cond.left, true), ...presentWhen(cond.right, true)] : [];
      if (cond.op === "or") return holds ? [] : [...presentWhen(cond.left, false), ...presentWhen(cond.right, false)];
      if (cond.op === "implies") return holds ? [] : [...presentWhen(cond.left, true), ...presentWhen(cond.right, false)];
      return [];
    default:
      return [];
  }
};

const presentIn = (map: Expr, key: Expr, present: readonly PresentKey[]): boolean => {
  if (present.some((p) => same(p.map, map) && same(p.key, key))) return true;
  switch (map.kind) {
    case "mapPut":
      return same(map.key, key) || presentIn(map.map, key, present);
    case "mapLit":
      return hasDistinctKeys(map.entries) && map.entries.some((x) => same(x.key, key));
    case "mapBy":
      return map.set.kind === "mapKeys" && presentIn(map.set.map, key, present);
    default:
      return false;
  }
};

const mentions = (e: Expr, names: readonly Ident[]): boolean => {
  let found = false;
  walkExpr(e, (x) => {
    if (x.kind === "ref" && names.includes(x.name)) found = true;
  });
  return found;
};

const uncheckedGets = (body: Expr): readonly MapGet[] => {
  const found: MapGet[] = [];
  const visit = (e: Expr, present: readonly PresentKey[]): void => {
    const under = (inner: Expr, names: readonly Ident[], added: readonly PresentKey[] = []): void =>
      visit(inner, [...present.filter((p) => !mentions(p.map, names) && !mentions(p.key, names)), ...added]);
    const elementOf = (set: Expr, element: Ident, names: readonly Ident[]): readonly PresentKey[] =>
      set.kind === "mapKeys" && !mentions(set.map, names) ? [{ map: set.map, key: ref(element) }] : [];
    const given = (inner: Expr, cond: Expr, holds: boolean): void => visit(inner, [...present, ...presentWhen(cond, holds)]);
    switch (e.kind) {
      case "if":
        visit(e.cond, present);
        given(e.whenTrue, e.cond, true);
        given(e.whenFalse, e.cond, false);
        return;
      case "binary":
        visit(e.left, present);
        if (e.op === "and" || e.op === "implies") given(e.right, e.left, true);
        else if (e.op === "or") given(e.right, e.left, false);
        else visit(e.right, present);
        return;
      case "let":
        visit(e.value, present);
        under(e.body, [e.name]);
        return;
      case "match":
        visit(e.scrutinee, present);
        for (const b of e.branches) under(b.body, b.binder === undefined ? [] : [b.binder]);
        return;
      case "quantify":
      case "mapBy":
        visit(e.set, present);
        under(e.body, [e.param], elementOf(e.set, e.param, [e.param]));
        return;
      case "fold":
        visit(e.set, present);
        visit(e.init, present);
        under(e.body, [e.acc, e.param], elementOf(e.set, e.param, [e.acc, e.param]));
        return;
      case "listFold":
        visit(e.list, present);
        visit(e.init, present);
        under(e.body, [e.acc, e.param]);
        return;
      case "listFilter":
        visit(e.list, present);
        under(e.body, [e.param]);
        return;
      default:
        if (e.kind === "mapGet" && !presentIn(e.map, e.key, present)) found.push(e);
        for (const c of children(e)) visit(c, present);
    }
  };
  visit(body, []);
  return found;
};

const capitalized = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

type Assigned = { readonly variable: Ident; readonly value: Expr };
type Context = {
  readonly assigned: readonly Assigned[];
  readonly known: readonly Expr[];
  readonly env: TypeEnv;
  // 直前に分岐した規則の失敗。前提条件で止まったとき、呼び出し側に理由を返すために使う
  readonly failure?: { readonly value: Expr; readonly ty: Ty };
};

// 秘密を含む値の比較は、秘密どうしの等価比較と、値を持たない構成子との比較だけを許す。
// 集合の要素や Map のキーにすると、実装が秘密を順序やハッシュで比べ、時間から値を推測できる
const secretErrors = (m: Module): readonly LowerError[] => {
  const typer = Typer.of(m);
  const { fns, types } = reachableOf(m);
  const isSecret = (t: Ty | undefined): boolean => {
    const d = t?.kind === "named" ? typer.decls.get(t.name) : undefined;
    return d?.kind === "string" && d.secret === true;
  };
  const holds = (t: Ty | undefined): boolean => {
    switch (t?.kind) {
      case undefined:
      case "bool":
      case "int":
        return false;
      case "set":
      case "list":
        return holds(t.elem);
      case "map":
        return holds(t.key) || holds(t.value);
      case "option":
        return holds(t.inner);
      case "result":
        return holds(t.ok) || holds(t.err);
      case "named": {
        const d = typer.decls.get(t.name);
        if (d?.kind === "record") return d.fields.some((f) => holds(f.ty));
        if (d?.kind === "sum") return d.variants.some((v) => holds(v.payload));
        return isSecret(t);
      }
    }
  };
  const compared = (t: Ty): readonly Ty[] => {
    switch (t.kind) {
      case "set":
        return [t.elem, ...compared(t.elem)];
      case "list":
        return compared(t.elem);
      case "map":
        return [t.key, ...compared(t.key), ...compared(t.value)];
      case "option":
        return compared(t.inner);
      case "result":
        return [...compared(t.ok), ...compared(t.err)];
      default:
        return [];
    }
  };
  const errors: LowerError[] = [];
  for (const d of m.types.filter((t) => types.has(t.name))) {
    const parts = d.kind === "record" ? d.fields.map((f) => f.ty) : d.kind === "sum" ? d.variants.flatMap((v) => v.payload ?? []) : [];
    if (parts.flatMap(compared).some(holds)) errors.push({ target: `型 ${d.name}`, reason: "秘密を含む値を、集合の要素か Map のキーにしています" });
  }
  const bare = (e: Expr): boolean => e.kind === "variant" && e.payload === undefined;
  for (const f of m.fns.filter((x) => fns.has(x.name))) {
    const fail = (reason: string): void => {
      errors.push({ target: `関数 ${f.name}`, reason });
    };
    if ([...f.params.map((p) => p.ty), f.returns].flatMap(compared).some(holds)) fail("秘密を含む値を、集合の要素か Map のキーにしています");
    const visit = (e: Expr, env: TypeEnv): void => {
      const type = (x: Expr): Ty | undefined => Typer.typeOf(typer, x, env);
      if (e.kind === "binary" && (e.op === "eq" || e.op === "neq") && !bare(e.left) && !bare(e.right)) {
        const t = type(e.left) ?? type(e.right);
        if (holds(t) && !isSecret(t)) fail("秘密を含む値を、まとめて比較しています。秘密どうしを比較してください");
      }
      if ((e.kind === "setLit" && holds(e.elem)) || (e.kind === "mapLit" && holds(e.key)) || (e.kind === "quantify" && e.op === "mapSet" && holds(type(e)))) {
        fail("秘密を含む値を、集合の要素か Map のキーにしています");
      }
      if (e.kind === "let") {
        visit(e.value, env);
        visit(e.body, Typer.extend(env, e.name, type(e.value)));
      } else if (e.kind === "match") {
        visit(e.scrutinee, env);
        const variants = Typer.variantsOf(typer, e.scrutineeTy);
        for (const b of e.branches) visit(b.body, b.binder === undefined ? env : Typer.extend(env, b.binder, variants?.get(b.variant)));
      } else if (e.kind === "quantify" || e.kind === "mapBy") {
        visit(e.set, env);
        visit(e.body, Typer.extend(env, e.param, Typer.elemOf(type(e.set))));
      } else if (e.kind === "fold" || e.kind === "listFold") {
        const from = e.kind === "fold" ? e.set : e.list;
        visit(from, env);
        visit(e.init, env);
        visit(e.body, Typer.extend(Typer.extend(env, e.acc, type(e.init)), e.param, Typer.elemOf(type(from))));
      } else if (e.kind === "listFilter") {
        visit(e.list, env);
        visit(e.body, Typer.extend(env, e.param, Typer.elemOf(type(e.list))));
      } else for (const c of children(e)) visit(c, env);
    };
    visit(f.body, new Map(f.params.map((p) => [p.name, p.ty])));
  }
  return errors;
};

export const lowerActions = (m: Module, options: LowerOptions): Result<Lowered, readonly LowerError[]> => {
  const errors: LowerError[] = [];
  const unconfirmed: LowerError[] = [];
  const typer = Typer.of(m);
  const history = historyVarsOf(m);
  const stateVars = m.vars.filter((v) => !history.has(v.name));
  const stateNames: ReadonlySet<Ident> = new Set(stateVars.map((v) => v.name));
  const choices: ReadonlySet<Ident> = new Set(m.consts.filter((c) => c.role === "choice").map((c) => c.name));
  const stateType = typeName(`${capitalized(m.name)}State`);
  for (const name of options.environment) {
    if (!m.actions.some((a) => a.name === name)) errors.push({ target: `環境のアクション ${name}`, reason: "モデルにありません" });
  }

  for (const x of m.externs.filter((e) => e.runtime === "std.sha256")) {
    const { returns } = x;
    const d = returns.kind === "named" ? m.types.find((t) => t.name === returns.name) : undefined;
    if (d?.kind !== "bytes" || d.length === undefined || d.length === 32) continue;
    errors.push({ target: `外部関数 ${x.name}`, reason: `std.sha256 の結果は32バイトですが、型 ${d.name} の長さは ${d.length} バイトです` });
  }

  for (const o of m.operations ?? []) {
    if (o.modelOnly !== undefined) continue;
    errors.push({ target: `操作 ${o.name}`, reason: "操作の実装への変換は、まだ対応していません。実装へ生成しない操作には、modelOnly に理由を指定してください" });
  }

  const externArg = (e: Expr | undefined, runtime: string): Expr | undefined =>
    e?.kind === "call" && e.args.length === 1 && m.externs.some((x) => x.name === e.fn && x.runtime === runtime) ? e.args[0] : undefined;

  const s256Input = (e: Expr): Expr | undefined => {
    if (e.kind !== "call") return undefined;
    const returns = m.externs.find((x) => x.name === e.fn)?.returns;
    const encoded = returns?.kind === "named" ? m.types.find((d) => d.name === returns.name) : undefined;
    if (encoded?.kind !== "string" || encoded.charset !== "base64url" || encoded.minLength !== 43 || encoded.maxLength !== 43) return undefined;
    return externArg(externArg(externArg(e, "std.base64url"), "std.sha256"), "std.ascii");
  };

  const covers = (e: Expr, covered: ReadonlySet<Ident>): boolean => {
    switch (e.kind) {
      case "ref":
        return covered.has(e.name);
      case "constraint":
        return covers(e.body, covered);
      case "match":
        return (
          e.scrutineeTy.kind === "option" &&
          covers(e.scrutinee, covered) &&
          e.branches.every((b) =>
            b.variant === "None"
              ? b.body.kind === "none"
              : b.binder !== undefined && b.body.kind === "some" && covers(b.body.value, new Set([b.binder])))
        );
      case "call": {
        const input = s256Input(e);
        if (input !== undefined) return covers(input, covered);
        const fn = m.fns.find((f) => f.name === e.fn);
        const [param, ...others] = fn?.params ?? [];
        const [arg] = e.args;
        if (fn === undefined || param === undefined || others.length > 0 || arg === undefined) return false;
        return covers(arg, covered) && covers(fn.body, new Set([param.name]));
      }
      default:
        return false;
    }
  };

  type LoweredAction = { readonly types: readonly TypeDecl[]; readonly fn: FnDef; readonly response?: FnDef; readonly generated: readonly Param[] };

  const lowerAction = (a: ActionDef): LoweredAction => {
    const target = `アクション ${a.name}`;
    const fail = (reason: string): Expr => {
      if (!errors.some((e) => e.target === target && e.reason === reason)) errors.push({ target, reason });
      return no;
    };
    const prefix = capitalized(a.name);
    const inputType = typeName(`${prefix}Input`);
    const outcomeType = typeName(`${prefix}Outcome`);
    const failureType = typeName(`${prefix}Failure`);
    const appliedType = typeName(`${prefix}Applied`);
    const refusedType = typeName(`${prefix}Refused`);
    const responseName = ident(`${a.name}Response`);
    const declared = a.response;
    const responding = declared?.kind === "respond" ? declared : undefined;
    const hasInput = a.binds.some((b) => b.kind === "pick");
    if (declared === undefined) fail("応答の宣言がありません。respond か withoutResponse を指定してください");
    if (declared?.kind === "withoutResponse" && declared.reason.trim() === "") fail("応答を返さない理由がありません");
    const picks: Param[] = [];
    const generated: Param[] = [];
    const refusals: Ty[] = [];
    let failureSaved = false;

    // 検査のために値を選ぶ集合は、実装では「その型の任意の値」になる
    const membership = (input: Ident, set: Expr, item: Expr): Expr => {
      const within = (x: Expr): Expr => membership(input, x, item);
      switch (set.kind) {
        case "ref":
          return choices.has(set.name) ? yes : { kind: "contains", set, item };
        case "exclude":
          return and(within(set.left), not(within(set.right)));
        case "union":
          return or(within(set.left), within(set.right));
        case "quantify":
          if (set.op !== "mapSet" || !isTrue(within(set.set))) return { kind: "contains", set, item };
          if (!covers(set.body, new Set([set.param]))) {
            unconfirmed.push({ target, reason: `入力 ${input} の集合は、検査のための定数を写像しています。結果が型の全体になると確認できる写像 (恒等写像、Option の有無を保つ写像、S256) ではないため、写像が課す制約を実装に反映できません` });
          }
          return yes;
        default:
          return { kind: "contains", set, item };
      }
    };

    const inline = (e: Expr): Expr => {
      walkExpr(e, (x) => {
        if (x.kind === "ref" && choices.has(x.name)) fail(`検査のために値を選ぶ定数 ${x.name} を、入力の選択以外で参照しています`);
        if (x.kind === "representatives") fail(`型 ${x.type} の代表値の集合を参照しています`);
      });
      return rewriteExpr(e, (x) => {
        if (x.kind !== "ref") return x;
        if (picks.some((p) => p.name === x.name)) return fieldOf(ref(inputParam), x.name);
        return stateNames.has(x.name) ? fieldOf(ref(stateParam), x.name) : x;
      });
    };

    // Map に無いキーを引くと評価が失敗する。先に存在を確かめ、無ければ NotApplicable にする
    const lookups = (e: Expr, where: string, known: readonly Expr[], wanted?: boolean): readonly Expr[] => {
      const found: Expr[] = [];
      const skippable: { readonly get: MapGet; readonly earlier: readonly Expr[]; readonly assumed: readonly PresentKey[] }[] = [];
      const hasKey = (get: MapGet): Expr => ({ kind: "contains", set: { kind: "mapKeys", map: get.map }, item: get.key });
      const held = (get: MapGet, assumed: readonly PresentKey[]): boolean =>
        presentIn(get.map, get.key, [...assumed, ...[...known, ...found].flatMap((k) => presentWhen(k, true))]);
      const visit = (x: Expr, value: boolean | undefined, sure: boolean, earlier: readonly Expr[], assumed: readonly PresentKey[]): void => {
        const left = x.kind === "binary" && x.op === "and" && value === true ? conjuncts(x.left) : [];
        const shortCircuit = x.kind === "binary" && (x.op === "and" || x.op === "or" || x.op === "implies") ? x : undefined;
        // 条件の前に置く確認は短絡より先に評価するので、その中では外側の左辺で分かる存在を前提にしない
        const inherited = x.kind === "mapGet" && sure ? [] : assumed;
        const onRight = shortCircuit === undefined ? inherited : [...inherited, ...presentWhen(shortCircuit.left, shortCircuit.op !== "or")];
        operands(x, value).forEach((c, i) =>
          visit(c.expr, c.wanted, sure && c.sure, i === 0 ? earlier : [...earlier, ...left], i === 0 ? inherited : onRight));
        if (x.kind !== "mapGet") return;
        if (!sure) skippable.push({ get: x, earlier, assumed });
        else if (!held(x, [])) found.push(hasKey(x));
      };
      visit(e, wanted, true, [], []);
      for (const x of skippable) {
        if (!held(x.get, x.assumed) && !x.earlier.some((k) => same(k, hasKey(x.get)))) fail(`評価されるとは限らない位置で ${describeExpr(x.get)} を引いています。式は${where}です。キーが無いときの結果が評価器と変わります。条件式 (ifElse) でキーの存在を確かめてから引いてください`);
      }
      return found;
    };

    const outcome = (name: VariantName, payload?: Expr): Expr =>
      payload === undefined ? { kind: "variant", type: outcomeType, name } : { kind: "variant", type: outcomeType, name, payload };

    const record = (type: TypeName, fields: readonly (readonly [Ident, Expr])[]): Expr =>
      ({ kind: "record", type, fields: fields.map(([name, value]) => ({ name, value })) });

    const responseAt = (r: NonNullable<typeof responding>, state: Expr, wasApplied: boolean, error?: Expr): Expr => ({
      kind: "call",
      fn: responseName,
      args: [
        state,
        ...(hasInput ? [ref(inputParam)] : []),
        error === undefined ? { kind: "none", inner: r.refusal.ty } : { kind: "some", value: error, inner: r.refusal.ty },
        wasApplied ? yes : no,
      ],
    });

    const stopped = (c: Context): Expr => {
      const state = ref(stateParam);
      if (c.failure === undefined) return outcome(notApplicable, responding && responseAt(responding, state, false));
      refusals.push(c.failure.ty);
      const error = inline(c.failure.value);
      return outcome(refused, responding === undefined ? error : record(refusedType, [[errorField, error], [responseField, responseAt(responding, state, false, error)]]));
    };

    const guarded = (conds: readonly Expr[], c: Context, rest: (next: Context) => Expr): Expr => {
      const [cond, ...others] = conds.filter((x) => !isTrue(x));
      if (cond === undefined) return rest(c);
      if (isFalse(cond)) return stopped(c);
      return {
        kind: "if",
        cond: not(inline(cond)),
        whenTrue: stopped(c),
        whenFalse: guarded(others, { ...c, known: [...c.known, ...conjuncts(cond)] }, rest),
      };
    };

    const finish = (c: Context): Expr => {
      const updates = c.assigned.map((x) => ({ name: x.variable, value: inline(x.value) }));
      const next: Expr = updates.length === 0 ? ref(stateParam) : { kind: "with", target: ref(stateParam), updates };
      const shared = responding !== undefined && updates.length > 0;
      const state = shared ? ref(nextStateLocal) : next;
      const sharing = (body: Expr): Expr => (shared ? { kind: "let", name: nextStateLocal, value: next, body } : body);
      if (c.failure === undefined) {
        return sharing(outcome(applied, responding === undefined
          ? state
          : record(appliedType, [[stateParam, state], [responseField, responseAt(responding, state, true)]])));
      }
      failureSaved = true;
      refusals.push(c.failure.ty);
      const error = inline(c.failure.value);
      return sharing(outcome(appliedWithError, record(failureType, [
        [stateParam, state],
        [errorField, error],
        ...(responding === undefined ? [] : [[responseField, responseAt(responding, state, true, error)] as const]),
      ])));
    };

    const stepNumbers = new Map<ActionStep, number>();
    const numberSteps = (all: readonly ActionStep[]): void => {
      for (const s of all) {
        stepNumbers.set(s, stepNumbers.size + 1);
        if (s.kind === "match") for (const b of s.branches) numberSteps(b.steps);
      }
    };
    numberSteps(a.steps);

    const steps = (all: readonly ActionStep[], c: Context): Expr => {
      const [s, ...rest] = all;
      if (s === undefined) return finish(c);
      const at = `手順 ${stepNumbers.get(s)} の `;
      switch (s.kind) {
        case "require":
          return guarded([...lookups(s.cond, `${at}require の条件`, c.known, true), s.cond], c, (next) => steps(rest, next));
        case "assign":
          if (history.has(s.variable)) return steps(rest, c);
          return guarded(lookups(s.value, `${at}${s.variable} への代入の値`, c.known), c, (next) =>
            steps(rest, { ...next, assigned: [...next.assigned, { variable: s.variable, value: s.value }] }));
        case "match": {
          const variants = Typer.variantsOf(typer, s.scrutineeTy);
          return guarded(lookups(s.scrutinee, `${at}match の対象`, c.known), c, (next) => ({
            kind: "match",
            scrutinee: inline(s.scrutinee),
            scrutineeTy: s.scrutineeTy,
            branches: s.branches.map((b): MatchBranch => {
              const payload = variants?.get(b.variant);
              const failed = s.scrutineeTy.kind === "result" && b.variant === errVariant;
              const binder = b.binder ?? (failed ? errorField : undefined);
              const env = binder === undefined || payload === undefined ? next.env : new Map([...next.env, [binder, payload]]);
              // 腕の束縛が同じ名前を隠すので、その名前を含む確認は引き継がない
              const known = binder === undefined ? next.known : next.known.filter((k) => !mentions(k, [binder]));
              const inner: Context =
                failed && binder !== undefined && payload !== undefined
                  ? { ...next, env, known, failure: { value: ref(binder), ty: payload } }
                  : { ...next, env, known };
              const body = steps([...b.steps, ...rest], inner);
              return binder === undefined ? { variant: b.variant, body } : { variant: b.variant, binder, body };
            }),
          }));
        }
      }
    };

    const binds = (all: ActionDef["binds"], c: Context): Expr => {
      const [b, ...rest] = all;
      if (b === undefined) return steps(a.steps, c);
      if (b.kind === "let") {
        return guarded(lookups(b.value, `bind ${b.name} の値`, c.known), c, (next) => {
          const t = Typer.typeOf(typer, b.value, next.env);
          return {
            kind: "let",
            name: b.name,
            value: inline(b.value),
            body: binds(rest, t === undefined ? next : { ...next, env: new Map([...next.env, [b.name, t]]) }),
          };
        });
      }
      const elem = Typer.elemOf(Typer.typeOf(typer, b.from, c.env));
      if (elem === undefined) return fail(`入力 ${b.name} の型を決められません`);
      picks.push({ name: b.name, ty: elem });
      if (b.origin === "generated") generated.push({ name: b.name, ty: elem });
      return guarded([...lookups(b.from, `入力 ${b.name} の選択元`, c.known), membership(b.name, b.from, ref(b.name))], { ...c, env: new Map([...c.env, [b.name, elem]]) }, (next) => binds(rest, next));
    };

    const bound: Ident[] = a.binds.map((b) => b.name);
    const binders = (all: readonly ActionStep[]): void => {
      for (const s of all) {
        if (s.kind !== "match") continue;
        for (const b of s.branches) {
          if (b.binder !== undefined) bound.push(b.binder);
          binders(b.steps);
        }
      }
    };
    binders(a.steps);
    if (responding !== undefined) {
      const { name } = responding.refusal;
      if (name === responding.applied) fail(`拒否の引数と適用の引数が、同じ名前 ${name} です`);
      for (const argument of [name, responding.applied]) {
        if (a.binds.some((b) => b.name === argument)) fail(`束縛した名前 ${argument} が、入力か bind で束縛した名前と重なっています`);
        bound.push(argument);
      }
    }
    const taken = new Set<string>([...m.vars.map((v) => v.name), stateParam, inputParam, errorField, ...(responding === undefined ? [] : [nextStateLocal])]);
    for (const name of bound) {
      if (taken.has(name)) fail(`束縛した名前 ${name} が、状態変数か、生成物が使う名前と重なっています`);
    }
    const inner = (e: Expr): void => {
      const own = "param" in e ? [e.param, ...("acc" in e ? [e.acc] : [])] : e.kind === "let" ? [e.name] : e.kind === "match" ? e.branches.flatMap((b) => b.binder ?? []) : [];
      for (const name of own) {
        if (taken.has(name) || a.binds.some((b) => b.name === name)) fail(`式の中で束縛した名前 ${name} が、状態変数か入力と重なっています`);
      }
    };
    for (const b of a.binds) walkExpr(b.kind === "pick" ? b.from : b.value, inner);
    walkSteps(a.steps, inner);
    if (responding !== undefined) walkExpr(responding.body, inner);

    const body = binds(a.binds, { assigned: [], known: [], env: new Map() });
    const [errorTy] = refusals;
    if (errorTy !== undefined && refusals.some((t) => !Ty.equals(t, errorTy))) fail("失敗の型が1つに決まりません");

    const stateAndInput: readonly Param[] = [
      { name: stateParam, ty: Ty.named(stateType) },
      ...(picks.length > 0 ? [{ name: inputParam, ty: Ty.named(inputType) }] : []),
    ];

    const responseFn = (r: NonNullable<typeof responding>): FnDef => {
      const lets: ReadonlySet<Ident> = new Set(a.binds.filter((b) => b.kind === "let").map((b) => b.name));
      walkScopedExpr(r.body, new Set([r.refusal.name, r.applied]), (e, local) => {
        if (e.kind !== "ref" || local.has(e.name) || stateNames.has(e.name) || choices.has(e.name) || picks.some((p) => p.name === e.name)) return;
        if (history.has(e.name)) fail(`応答の式が、検査だけに使う履歴の変数 ${e.name} を参照しています`);
        else if (lets.has(e.name)) fail(`応答の式が、bind で束縛した名前 ${e.name} を参照しています。NotApplicable は bind を評価する前に決まることがあります`);
        else fail(`応答の式が参照できるのは、状態変数、入力、拒否の引数だけです: ${e.name}`);
      });
      if (errorTy !== undefined && !Ty.equals(r.refusal.ty, errorTy)) fail("拒否の引数の型が、操作の失敗の型と異なります");
      for (const get of uncheckedGets(r.body)) {
        fail(`応答の式が、キーの存在を確かめずに ${describeExpr(get)} を引いています。条件式 (ifElse) でキーの存在を確かめてから引いてください`);
      }
      return {
        name: responseName,
        summary: `${a.name} の後の状態で、ブラウザに返す応答を決める`,
        params: [...stateAndInput, { name: r.refusal.name, ty: Ty.option(r.refusal.ty) }, { name: r.applied, ty: Ty.bool }],
        returns: r.ty,
        body: inline(r.body),
      };
    };
    const response = responding === undefined ? undefined : responseFn(responding);
    const responseProperty: readonly Param[] = responding === undefined ? [] : [{ name: responseField, ty: responding.ty }];
    const stateProperty: Param = { name: stateParam, ty: Ty.named(stateType) };

    const types: TypeDecl[] = [];
    if (picks.length > 0) types.push({ kind: "record", name: inputType, fields: picks });
    if (responding !== undefined) {
      types.push({ kind: "record", name: appliedType, fields: [stateProperty, ...responseProperty] });
      if (errorTy !== undefined) types.push({ kind: "record", name: refusedType, fields: [{ name: errorField, ty: errorTy }, ...responseProperty] });
    }
    if (failureSaved && errorTy !== undefined) {
      types.push({ kind: "record", name: failureType, fields: [stateProperty, { name: errorField, ty: errorTy }, ...responseProperty] });
    }
    types.push({
      kind: "sum",
      name: outcomeType,
      variants: [
        { name: applied, payload: Ty.named(responding === undefined ? stateType : appliedType) },
        ...(failureSaved ? [{ name: appliedWithError, payload: Ty.named(failureType) }] : []),
        ...(errorTy === undefined ? [] : [{ name: refused, payload: responding === undefined ? errorTy : Ty.named(refusedType) }]),
        responding === undefined ? { name: notApplicable } : { name: notApplicable, payload: responding.ty },
      ],
    });
    return {
      types,
      generated,
      ...(response === undefined ? {} : { response }),
      fn: { name: a.name, summary: a.summary, params: stateAndInput, returns: Ty.named(outcomeType), body },
    };
  };

  const actions = m.actions.filter(isImplemented);
  const operations = actions.filter((a) => !options.environment.includes(a.name)).map(lowerAction);
  const added: readonly TypeDecl[] =
    operations.length === 0 ? [] : [{ kind: "record", name: stateType, fields: stateVars }, ...operations.flatMap((o) => o.types)];
  const responses = operations.flatMap((o) => o.response ?? []);
  const generatedFns = operations.flatMap((o) => (o.response === undefined ? [o.fn] : [o.response, o.fn]));
  // 応答の関数は公開しないが、秘密の値を比べていないかは検査する
  errors.push(...secretErrors({ ...m, types: [...m.types, ...added], fns: [...m.fns, ...generatedFns], publicFns: [...m.publicFns, ...responses.map((f) => f.name)] }));
  for (const t of added) if (m.types.some((x) => x.name === t.name)) errors.push({ target: `型 ${t.name}`, reason: "生成物が使う名前と重なっています" });
  for (const o of operations) if (m.fns.some((f) => f.name === o.fn.name)) errors.push({ target: `関数 ${o.fn.name}`, reason: "アクションと関数の名前が重なっています" });
  const defined: ReadonlySet<Ident> = new Set([...m.fns, ...m.externs, ...m.consts, ...m.vars, ...m.actions].map((d) => d.name));
  for (const f of responses) if (defined.has(f.name)) errors.push({ target: `関数 ${f.name}`, reason: "応答の関数の名前が、ほかの定義と重なっています" });
  if (options.deferMappings !== true) errors.push(...unconfirmed);
  if (errors.length > 0) return Result.err(errors);
  const assignedBy = (environment: boolean): ReadonlySet<Ident> => {
    const found = new Set<Ident>();
    const visit = (all: readonly ActionStep[]): void => {
      for (const s of all) {
        if (s.kind === "assign") found.add(s.variable);
        if (s.kind === "match") for (const b of s.branches) visit(b.steps);
      }
    };
    for (const a of actions) if (options.environment.includes(a.name) === environment) visit(a.steps);
    return found;
  };
  const byOperations = assignedBy(false);
  const environmentVars = [...assignedBy(true)].filter((v) => stateNames.has(v) && !byOperations.has(v));
  return Result.ok({
    environmentVars,
    deferred: options.deferMappings === true ? unconfirmed : [],
    generatedInputs: new Map(operations.map((o) => [o.fn.name, o.generated])),
    module: {
      ...m,
      types: [...m.types, ...added],
      fns: [...m.fns, ...generatedFns],
      publicFns: [...m.publicFns, ...operations.map((o) => o.fn.name)],
      vars: [],
      init: { binds: [], assigns: [] },
      actions: [],
      invariants: [],
      reaches: [],
      scopes: [],
    },
    stateType,
    stateVars: stateVars.map((v) => v.name),
    operations: operations.map((o) => o.fn.name),
    environment: m.actions.filter((a) => options.environment.includes(a.name)).map((a) => a.name),
  });
};
