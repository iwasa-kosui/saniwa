import type { ActionStep, Binding, Expr, Module } from "../ir/ir.ts";
import type { Ident } from "../ir/name.ts";
import { walkExpr } from "../ir/transform.ts";

export type Definitions = {
  readonly vars: ReadonlySet<Ident>;
  readonly consts: ReadonlyMap<Ident, Expr>;
  readonly fns: ReadonlyMap<Ident, readonly Expr[]>;
};

export type Uses = {
  readonly vars: ReadonlySet<Ident>;
  readonly consts: ReadonlySet<Ident>;
  readonly fns: ReadonlySet<Ident>;
};

const maxNonEmptyDepth = 16;

export const bindingExpr = (b: Binding): Expr => (b.kind === "pick" ? b.from : b.value);

export const stepExprs = (steps: readonly ActionStep[]): readonly Expr[] =>
  steps.flatMap((s): readonly Expr[] => {
    switch (s.kind) {
      case "require":
        return [s.cond];
      case "assign":
        return [s.value];
      case "match":
        return [s.scrutinee, ...s.branches.flatMap((b) => stepExprs(b.steps))];
    }
  });

export const Definitions = {
  of: (m: Module): Definitions => {
    const abstracted = new Map(m.fnAbstractions.map((a): [Ident, Expr] => [a.fn, a.body]));
    return {
      vars: new Set(m.vars.map((v) => v.name)),
      consts: new Map(m.consts.map((c): [Ident, Expr] => [c.name, c.value])),
      fns: new Map(
        m.fns.map((f): [Ident, readonly Expr[]] => {
          const replacement = abstracted.get(f.name);
          return [f.name, replacement === undefined ? [f.body] : [f.body, replacement]];
        }),
      ),
    };
  },

  directRefs: (exprs: readonly Expr[]): ReadonlySet<Ident> => {
    const found = new Set<Ident>();
    for (const e of exprs) {
      walkExpr(e, (x) => {
        if (x.kind === "ref") found.add(x.name);
      });
    }
    return found;
  },

  uses: (d: Definitions, exprs: readonly Expr[]): Uses => {
    const vars = new Set<Ident>();
    const consts = new Set<Ident>();
    const fns = new Set<Ident>();
    const queue: Expr[] = [...exprs];
    for (let e = queue.pop(); e !== undefined; e = queue.pop()) {
      walkExpr(e, (x) => {
        if (x.kind === "ref") {
          if (d.vars.has(x.name)) vars.add(x.name);
          const value = d.consts.get(x.name);
          if (value !== undefined && !consts.has(x.name)) {
            consts.add(x.name);
            queue.push(value);
          }
        } else if (x.kind === "call" && !fns.has(x.fn)) {
          fns.add(x.fn);
          queue.push(...(d.fns.get(x.fn) ?? []));
        }
      });
    }
    return { vars, consts, fns };
  },

  isNonEmptySet: (d: Definitions, e: Expr, depth: number = 0): boolean => {
    if (depth > maxNonEmptyDepth) return false;
    switch (e.kind) {
      case "setLit":
        return e.items.length > 0;
      case "ref": {
        const value = d.consts.get(e.name);
        return value !== undefined && Definitions.isNonEmptySet(d, value, depth + 1);
      }
      case "union":
        return Definitions.isNonEmptySet(d, e.left, depth + 1) || Definitions.isNonEmptySet(d, e.right, depth + 1);
      default:
        return false;
    }
  },

  keepBindings: (d: Definitions, binds: readonly Binding[], used: readonly Expr[]): readonly Binding[] => {
    const needed = new Set(Definitions.directRefs(used));
    const kept: Binding[] = [];
    for (const b of [...binds].reverse()) {
      const decides = b.kind === "pick" && !Definitions.isNonEmptySet(d, b.from);
      if (!needed.has(b.name) && !decides) continue;
      kept.unshift(b);
      for (const r of Definitions.directRefs([bindingExpr(b)])) needed.add(r);
    }
    return kept;
  },
};
