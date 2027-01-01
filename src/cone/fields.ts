import { Ty } from "../ir/ir.ts";
import type { ActionBranch, ActionDef, ActionStep, Binding, Expr, FieldDecl, Module, Ty as TyType, TypeDecl } from "../ir/ir.ts";
import { Ident } from "../ir/name.ts";
import type { TypeName } from "../ir/name.ts";
import { children, mapChildren } from "../ir/transform.ts";
import { Result } from "../result.ts";
import { Typer } from "./typer.ts";
import type { TypeEnv } from "./typer.ts";

export type FieldError =
  | { readonly kind: "untyped"; readonly where: string }
  | { readonly kind: "invalidName"; readonly text: string };

export type RemovedFields = { readonly type: TypeName; readonly fields: readonly Ident[] };

const emptyEnv: TypeEnv = new Map();

const childEnvs = (typer: Typer, e: Expr, env: TypeEnv): readonly TypeEnv[] => {
  switch (e.kind) {
    case "let":
      return [env, Typer.extend(env, e.name, Typer.typeOf(typer, e.value, env))];
    case "quantify":
    case "mapBy":
      return [env, Typer.extend(env, e.param, Typer.elemOf(Typer.typeOf(typer, e.set, env)))];
    case "fold": {
      const withAcc = Typer.extend(env, e.acc, Typer.typeOf(typer, e.init, env));
      return [env, env, Typer.extend(withAcc, e.param, Typer.elemOf(Typer.typeOf(typer, e.set, env)))];
    }
    case "listFold": {
      const withAcc = Typer.extend(env, e.acc, Typer.typeOf(typer, e.init, env));
      return [env, env, Typer.extend(withAcc, e.param, Typer.elemOf(Typer.typeOf(typer, e.list, env)))];
    }
    case "listFilter":
      return [env, Typer.extend(env, e.param, Typer.elemOf(Typer.typeOf(typer, e.list, env)))];
    case "match": {
      const variants = Typer.variantsOf(typer, Typer.typeOf(typer, e.scrutinee, env));
      return [
        env,
        ...e.branches.map((b) => (b.binder === undefined ? env : Typer.extend(env, b.binder, variants?.get(b.variant)))),
      ];
    }
    default:
      return children(e).map(() => env);
  }
};

const bindEnv = (typer: Typer, env: TypeEnv, b: Binding): TypeEnv =>
  b.kind === "pick"
    ? Typer.extend(env, b.name, Typer.elemOf(Typer.typeOf(typer, b.from, env)))
    : Typer.extend(env, b.name, Typer.typeOf(typer, b.value, env));

const branchEnv = (typer: Typer, env: TypeEnv, scrutinee: Expr, b: ActionBranch): TypeEnv => {
  if (b.binder === undefined) return env;
  const variants = Typer.variantsOf(typer, Typer.typeOf(typer, scrutinee, env));
  return Typer.extend(env, b.binder, variants?.get(b.variant));
};

type Analysis = {
  readonly demand: ReadonlyMap<TypeName, ReadonlySet<Ident>>;
  readonly used: ReadonlySet<TypeName>;
};

const analyze = (m: Module, typer: Typer): Result<Analysis, FieldError> => {
  const demand = new Map<TypeName, Set<Ident>>();
  const used = new Set<TypeName>();
  let changed = false;
  let problem: string | undefined;

  const live = (type: TypeName, field: Ident): boolean => demand.get(type)?.has(field) ?? false;
  const need = (type: TypeName, field: Ident): void => {
    const set = demand.get(type) ?? new Set<Ident>();
    if (!set.has(field)) {
      set.add(field);
      changed = true;
    }
    demand.set(type, set);
    used.add(type);
  };
  const freeze = (t: TyType | undefined, where: string): void => {
    if (t === undefined) {
      problem ??= where;
      return;
    }
    for (const name of Typer.recordsIn(typer, t)) {
      const d = typer.decls.get(name);
      if (d?.kind === "record") for (const f of d.fields) need(name, f.name);
    }
  };

  const walk = (e: Expr, env: TypeEnv): void => {
    const kids = children(e);
    const envs = childEnvs(typer, e, env);
    const visit = (i: number): void => {
      const kid = kids[i];
      if (kid !== undefined) walk(kid, envs[i] ?? env);
    };
    const visitAll = (): void => kids.forEach((_, i) => visit(i));
    const typeOf = (x: Expr): TyType | undefined => Typer.typeOf(typer, x, env);
    switch (e.kind) {
      case "field": {
        const t = typeOf(e.target);
        if (t?.kind === "named" && typer.decls.get(t.name)?.kind === "record") need(t.name, e.name);
        else problem ??= `フィールド ${e.name}`;
        visitAll();
        return;
      }
      case "record":
        used.add(e.type);
        e.fields.forEach((f, i) => {
          if (live(e.type, f.name)) visit(i);
        });
        return;
      case "with": {
        const t = typeOf(e.target);
        if (t?.kind !== "named") {
          problem ??= "with の対象";
          return;
        }
        used.add(t.name);
        visit(0);
        e.updates.forEach((u, i) => {
          if (live(t.name, u.name)) visit(i + 1);
        });
        return;
      }
      case "binary":
        if (e.op === "eq" || e.op === "neq") freeze(typeOf(e.left), "比較の対象");
        visitAll();
        return;
      case "contains":
        freeze(typeOf(e.item), "contains の要素");
        visitAll();
        return;
      case "exclude":
        freeze(Typer.elemOf(typeOf(e.left)), "exclude の対象");
        visitAll();
        return;
      case "size":
        freeze(Typer.elemOf(typeOf(e.set)), "size の対象");
        visitAll();
        return;
      case "fold":
        freeze(Typer.elemOf(typeOf(e.set)), "fold の対象");
        visitAll();
        return;
      case "mapBy":
        freeze(Typer.elemOf(typeOf(e.set)), "mapBy のキー");
        visitAll();
        return;
      case "mapLit":
        freeze(e.key, "Map のキー");
        visitAll();
        return;
      case "mapGet":
      case "mapPut":
      case "mapKeys": {
        const t = typeOf(e.map);
        freeze(t?.kind === "map" ? t.key : undefined, "Map のキー");
        visitAll();
        return;
      }
      default:
        visitAll();
    }
  };

  const walkSteps = (steps: readonly ActionStep[], env: TypeEnv): void => {
    for (const s of steps) {
      switch (s.kind) {
        case "require":
          walk(s.cond, env);
          break;
        case "assign":
          walk(s.value, env);
          break;
        case "match":
          walk(s.scrutinee, env);
          for (const b of s.branches) walkSteps(b.steps, branchEnv(typer, env, s.scrutinee, b));
          break;
      }
    }
  };

  const walkBinds = (binds: readonly Binding[], env: TypeEnv): TypeEnv => {
    let scope = env;
    for (const b of binds) {
      walk(b.kind === "pick" ? b.from : b.value, scope);
      scope = bindEnv(typer, scope, b);
    }
    return scope;
  };

  const abstractions = new Map(m.fnAbstractions.map((a) => [a.fn, a]));
  const pass = (): void => {
    for (const c of m.consts) walk(c.value, emptyEnv);
    for (const f of m.fns) {
      const env: TypeEnv = new Map(f.params.map((p) => [p.name, p.ty]));
      walk(f.body, env);
      const a = abstractions.get(f.name);
      if (a !== undefined) walk(a.body, new Map(a.params.map((p) => [p.name, p.ty])));
    }
    const initEnv = walkBinds(m.init.binds, emptyEnv);
    for (const i of m.init.assigns) walk(i.value, initEnv);
    for (const a of m.actions) walkSteps(a.steps, walkBinds(a.binds, emptyEnv));
    for (const i of m.invariants) walk(i.formula, emptyEnv);
    for (const r of m.reaches) walk(r.formula, emptyEnv);
  };

  for (const v of m.vars) for (const name of Typer.recordsIn(typer, v.ty)) used.add(name);
  for (const sig of typer.signatures.values()) {
    for (const t of [...sig.params, sig.returns]) for (const name of Typer.recordsIn(typer, t)) used.add(name);
  }
  do {
    changed = false;
    pass();
  } while (changed && problem === undefined);
  return problem === undefined ? Result.ok({ demand, used }) : Result.err({ kind: "untyped", where: problem });
};

const placeholderBase = "present";

const placeholderOf = (fields: readonly FieldDecl[]): Result<FieldDecl, FieldError> => {
  const only = fields.length === 1 ? fields[0] : undefined;
  if (only !== undefined && only.ty.kind === "bool") return Result.ok({ name: only.name, ty: Ty.bool });
  for (let n = 0; n <= fields.length; n += 1) {
    const text = n === 0 ? placeholderBase : `${placeholderBase}${n}`;
    if (fields.some((f) => f.name === text)) continue;
    const name = Ident.parse(text);
    return name.ok ? Result.ok({ name: name.value, ty: Ty.bool }) : Result.err({ kind: "invalidName", text: name.error.text });
  }
  return Result.err({ kind: "invalidName", text: placeholderBase });
};

const reduceFields = (m: Module): Result<Module, FieldError> => {
  const typer = Typer.of(m);
  const analyzed = analyze(m, typer);
  if (!analyzed.ok) return analyzed;
  const { demand, used } = analyzed.value;

  const reducible = (type: TypeName): boolean => used.has(type);
  const isWanted = (type: TypeName, field: Ident): boolean => demand.get(type)?.has(field) ?? false;
  const isLive = (type: TypeName, field: Ident): boolean => {
    const d = typer.decls.get(type);
    return d?.kind === "record" && reducible(type) ? isWanted(type, field) : true;
  };

  const placeholders = new Map<TypeName, FieldDecl>();
  for (const d of m.types) {
    if (d.kind !== "record" || !reducible(d.name) || d.fields.some((f) => isWanted(d.name, f.name))) continue;
    const placeholder = placeholderOf(d.fields);
    if (!placeholder.ok) return placeholder;
    placeholders.set(d.name, placeholder.value);
  }

  const types = m.types.map((d): TypeDecl => {
    if (d.kind !== "record" || !reducible(d.name)) return d;
    const placeholder = placeholders.get(d.name);
    return { ...d, fields: placeholder === undefined ? d.fields.filter((f) => isWanted(d.name, f.name)) : [placeholder] };
  });

  const rewrite = (e: Expr, env: TypeEnv): Expr => {
    const envs = childEnvs(typer, e, env);
    let index = 0;
    const mapped = mapChildren(e, (c) => {
      const scope = envs[index] ?? env;
      index += 1;
      return rewrite(c, scope);
    });
    switch (mapped.kind) {
      case "record": {
        const d = typer.decls.get(mapped.type);
        if (d?.kind !== "record" || !reducible(d.name)) return mapped;
        const placeholder = placeholders.get(d.name);
        if (placeholder !== undefined) return { ...mapped, fields: [{ name: placeholder.name, value: { kind: "bool", value: true } }] };
        return { ...mapped, fields: mapped.fields.filter((f) => isLive(mapped.type, f.name)) };
      }
      case "with": {
        const t = Typer.typeOf(typer, e.kind === "with" ? e.target : e, env);
        if (t?.kind !== "named") return mapped;
        return { ...mapped, updates: mapped.updates.filter((u) => isLive(t.name, u.name)) };
      }
      default:
        return mapped;
    }
  };

  const rewriteBinds = (binds: readonly Binding[], env: TypeEnv): { readonly binds: readonly Binding[]; readonly env: TypeEnv } => {
    let scope = env;
    const out: Binding[] = [];
    for (const b of binds) {
      out.push(b.kind === "pick" ? { ...b, from: rewrite(b.from, scope) } : { kind: "let", name: b.name, value: rewrite(b.value, scope) });
      scope = bindEnv(typer, scope, b);
    }
    return { binds: out, env: scope };
  };

  const rewriteSteps = (steps: readonly ActionStep[], env: TypeEnv): readonly ActionStep[] =>
    steps.map((s): ActionStep => {
      switch (s.kind) {
        case "require":
          return { kind: "require", cond: rewrite(s.cond, env) };
        case "assign":
          return { kind: "assign", variable: s.variable, value: rewrite(s.value, env) };
        case "match":
          return {
            kind: "match",
            scrutinee: rewrite(s.scrutinee, env),
            scrutineeTy: s.scrutineeTy,
            branches: s.branches.map((b): ActionBranch => {
              const inner = rewriteSteps(b.steps, branchEnv(typer, env, s.scrutinee, b));
              return b.binder === undefined ? { variant: b.variant, steps: inner } : { variant: b.variant, binder: b.binder, steps: inner };
            }),
          };
      }
    });

  const abstractions = new Map(m.fnAbstractions.map((a) => [a.fn, a]));
  const init = rewriteBinds(m.init.binds, emptyEnv);
  const isIntact = (type: TypeName): boolean => {
    const d = typer.decls.get(type);
    return d?.kind === "record" && d.fields.every((f) => isLive(type, f.name));
  };
  const module: Module = {
    ...m,
    types,
    ruleSets: m.ruleSets.filter((rs) => isIntact(rs.findings)),
    consts: m.consts.map((c) => ({ ...c, value: rewrite(c.value, emptyEnv) })),
    fns: m.fns.map((f) => ({ ...f, body: rewrite(f.body, new Map(f.params.map((p) => [p.name, p.ty]))) })),
    fnAbstractions: m.fnAbstractions.map((a) => ({ ...a, body: rewrite(a.body, new Map((abstractions.get(a.fn) ?? a).params.map((p) => [p.name, p.ty]))) })),
    init: {
      binds: init.binds,
      assigns: m.init.assigns.map((i) => ({ variable: i.variable, value: rewrite(i.value, init.env) })),
    },
    actions: m.actions.map((a): ActionDef => {
      const bound = rewriteBinds(a.binds, emptyEnv);
      return { ...a, binds: bound.binds, steps: rewriteSteps(a.steps, bound.env) };
    }),
    invariants: m.invariants.map((i) => ({ ...i, formula: rewrite(i.formula, emptyEnv) })),
    reaches: m.reaches.map((r) => ({ ...r, formula: rewrite(r.formula, emptyEnv) })),
  };

  return Result.ok(module);
};

const removedFields = (before: Module, after: Module): readonly RemovedFields[] => {
  const typer = Typer.of(after);
  const reachable = new Set<TypeName>();
  for (const v of after.vars) for (const name of Typer.recordsIn(typer, v.ty)) reachable.add(name);
  for (const sig of typer.signatures.values()) {
    for (const t of [...sig.params, sig.returns]) for (const name of Typer.recordsIn(typer, t)) reachable.add(name);
  }
  const removed: RemovedFields[] = [];
  for (const b of before.types) {
    const a = after.types.find((x) => x.name === b.name);
    if (b.kind !== "record" || a?.kind !== "record" || !reachable.has(b.name)) continue;
    const gone = b.fields.filter((f) => !a.fields.some((x) => x.name === f.name)).map((f) => f.name);
    if (gone.length > 0) removed.push({ type: b.name, fields: gone });
  }
  return removed;
};

export const FieldReduction = { reduce: reduceFields, removedBetween: removedFields } as const;
