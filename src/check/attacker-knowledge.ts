import type { ActorDecl, Expr, FnAbstraction, FnDef, Module, TypeDecl } from "../ir/ir.ts";
import type { Ident, TypeName } from "../ir/name.ts";
import { walkScopedBinds, walkScopedExpr, walkScopedSteps } from "../ir/scoped.ts";
import type { Bound, ScopedVisit } from "../ir/scoped.ts";
import type { CheckErrorKind } from "./check.ts";

type Fail = (kind: CheckErrorKind, location: string, message: string) => void;

type Route = {
  readonly literal: (type: TypeName, yieldsValue: boolean) => string | undefined;
  readonly readsTables?: true;
};

export const checkAttackerKnowledge = (m: Module, fail: Fail): void => {
  const types = new Map<TypeName, TypeDecl>(m.types.map((t) => [t.name, t]));
  const consts = new Map(m.consts.map((c) => [c.name, c]));
  const fns = new Map<Ident, FnDef>(m.fns.map((f) => [f.name, f]));
  const abstractions = new Map<Ident, FnAbstraction>(m.fnAbstractions.map((a) => [a.fn, a]));
  const attackers = new Map((m.actors ?? []).filter((a) => a.kind === "attacker").map((a) => [a.name, a]));

  const isSecret = (name: TypeName): boolean => {
    const d = types.get(name);
    return d?.kind === "string" && d.secret === true;
  };
  const isGuarded = (name: TypeName): boolean => isSecret(name) || types.get(name)?.kind === "id";

  const literalType = (e: Expr): TypeName | undefined => {
    switch (e.kind) {
      case "idLit":
        return e.type;
      case "strLit":
        return isSecret(e.type) ? e.type : undefined;
      case "representatives":
        return isGuarded(e.type) ? e.type : undefined;
      case "split":
        return isSecret(e.into) ? e.into : undefined;
      default:
        return undefined;
    }
  };

  const isTable = (name: Ident): boolean => consts.get(name)?.role !== "choice";

  const check = (location: string, owner: ActorDecl, roots: (visit: ScopedVisit) => void): void => {
    const innate: ReadonlySet<Ident> = new Set(owner.innate);
    const computes: ReadonlySet<Ident> = new Set(owner.computes);
    const found = new Set<string>();
    const entered = new Set<Ident>();
    const enteredWithTables = new Set<Ident>();

    const inspect = (root: Expr, bound: Bound, route: Route): void => {
      let operand: Expr | undefined;
      walkScopedExpr(root, bound, (e, inner, yields) => {
        const looksUp = operand === e;
        operand = e.kind === "mapGet" && route.readsTables === true ? e.map : undefined;
        const type = literalType(e);
        const message = type === undefined ? undefined : route.literal(type, yields);
        if (message !== undefined) found.add(message);
        if (e.kind === "ref" && !inner.has(e.name) && !(looksUp && isTable(e.name))) reachConst(e.name);
        if (e.kind === "call") reachFn(e.fn, route.readsTables);
      });
    };

    const reachConst = (name: Ident): void => {
      const c = consts.get(name);
      if (c === undefined || innate.has(name)) return;
      if (c.role === "choice") {
        found.add(`検査用の定数 ${name} は innate にありません`);
        return;
      }
      inspect(c.value, new Set(), {
        literal: (type) => `定数 ${name} は型 ${type} の値を持つため、innate に挙げる必要があります`,
      });
    };

    const reachFn = (name: Ident, readsTables?: true): void => {
      const f = fns.get(name);
      const visited = readsTables === true ? enteredWithTables : entered;
      if (f === undefined || visited.has(name)) return;
      visited.add(name);
      const params: Bound = new Set(f.params.map((p) => p.name));
      inspect(f.body, params, {
        literal: (type, yields) => (yields ? `関数 ${name} が型 ${type} の値をリテラルで作ります` : undefined),
        ...(readsTables === true ? { readsTables } : {}),
      });
      const abstraction = abstractions.get(name);
      if (abstraction === undefined) return;
      inspect(abstraction.body, params, computes.has(name)
        ? { literal: () => undefined, readsTables: true }
        : {
            literal: (type, yields) =>
              yields ? `関数 ${name} の抽象は型 ${type} の値を返します。攻撃者が使う場合は、computes に ${name} を挙げる必要があります` : undefined,
          });
    };

    const direct: Route = {
      literal: (type) => `型 ${type} の値を直接書いています。攻撃者は、innate の定数、自分の状態、応答からだけ値を得ます`,
    };
    roots({ expr: (root, bound) => inspect(root, bound, direct), assign: () => {} });
    for (const message of found) fail("forgedValue", location, message);
  };

  for (const a of m.actorActions ?? []) {
    const owner = attackers.get(a.actor);
    if (owner === undefined) continue;
    check(`登場人物のアクション ${a.name}`, owner, (visit) => {
      const bound = walkScopedBinds(a.binds, new Set(), visit);
      walkScopedSteps(a.steps, bound, visit);
      if (a.exchange === undefined) return;
      visit.expr(a.exchange.request, bound);
      walkScopedSteps(a.exchange.steps, new Set([...bound, a.exchange.binder]), visit);
    });
  }

  for (const e of m.exposures ?? []) {
    const owner = attackers.get(e.to) ?? attackers.get(e.from);
    if (owner === undefined) continue;
    check(`露出 ${e.name}`, owner, (visit) => walkScopedSteps(e.steps, walkScopedBinds(e.binds, new Set(), visit), visit));
  }

  const initNames: Bound = new Set(m.init.binds.map((b) => b.name));
  for (const owner of attackers.values()) {
    const vars: ReadonlySet<Ident> = new Set(owner.vars);
    for (const assign of m.init.assigns.filter((i) => vars.has(i.variable))) {
      check(`init ${assign.variable}`, owner, (visit) => {
        const needed = new Set<Ident>();
        const use = (e: Expr): void =>
          walkScopedExpr(e, new Set(), (x) => {
            if (x.kind === "ref" && initNames.has(x.name)) needed.add(x.name);
          });
        use(assign.value);
        visit.expr(assign.value, initNames);
        for (const b of [...m.init.binds].reverse()) {
          if (!needed.has(b.name)) continue;
          const value = b.kind === "pick" ? b.from : b.value;
          use(value);
          visit.expr(value, initNames);
        }
      });
    }
  }
};
