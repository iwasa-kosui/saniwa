import type { ActionDef, Expr, Module, OperationDef } from "../ir/ir.ts";
import type { Ident } from "../ir/name.ts";
import { stepBinders, walkScopedBinds, walkScopedExpr, walkScopedSteps } from "../ir/scoped.ts";
import type { Bound, ScopedVisit } from "../ir/scoped.ts";
import type { CheckErrorKind } from "./check.ts";

type Fail = (kind: CheckErrorKind, location: string, message: string) => void;

type Access = {
  readonly location: string;
  readonly readable: ReadonlySet<Ident>;
  readonly writable: ReadonlySet<Ident>;
};

type Names = {
  readonly consts: ReadonlySet<Ident>;
  readonly vars: ReadonlySet<Ident>;
  readonly owners: ReadonlyMap<Ident, readonly Ident[]>;
};

const describeVar = (names: Names, v: Ident): string => {
  const owners = names.owners.get(v);
  return owners === undefined ? `OP の状態変数 ${v}` : `登場人物 ${owners.join("、")} の状態変数 ${v}`;
};

const visitorOf = (names: Names, access: Access, fail: Fail): ScopedVisit => ({
  expr: (root, bound) =>
    walkScopedExpr(root, bound, (e, inner) => {
      if (e.kind !== "ref" || inner.has(e.name) || names.consts.has(e.name) || access.readable.has(e.name)) return;
      if (names.vars.has(e.name)) {
        fail("actorBoundary", access.location, `${describeVar(names, e.name)} を参照しています。要求と応答だけで値を受け渡してください`);
      } else {
        fail("actorBoundary", access.location, `名前 ${e.name} は、この定義の束縛ではありません。別の定義の束縛は参照できません`);
      }
    }),
  assign: (v) => {
    if (!access.writable.has(v)) fail("actorBoundary", access.location, `状態変数 ${v} に代入できません`);
  },
});

const unique = <T>(items: readonly T[], nameOf: (x: T) => Ident, what: string, fail: Fail): ReadonlyMap<Ident, T> => {
  const found = new Map<Ident, T>();
  for (const item of items) {
    const name = nameOf(item);
    if (found.has(name)) fail("duplicateName", `${what} ${name}`, `${what}の名前が重複しています`);
    found.set(name, item);
  }
  return found;
};

const collisions = (location: string, sections: readonly (readonly [string, readonly Ident[]])[], fail: Fail): void => {
  const seen = new Map<Ident, string>();
  for (const [section, names] of sections) {
    for (const name of new Set(names)) {
      const other = seen.get(name);
      if (other === undefined) seen.set(name, section);
      else fail("duplicateName", location, `束縛した名前 ${name} が、${other}と${section}で重なっています。展開すると同じ名前になります`);
    }
  }
};

const rejectGenerated = (location: string, binds: ActionDef["binds"], fail: Fail): void => {
  for (const b of binds) {
    if (b.kind === "pick" && b.origin === "generated") {
      fail("invalidActor", location, `束縛 ${b.name}: generated は操作だけで使えます。登場人物の定義では pick を使ってください`);
    }
  }
};

const refersTo = (root: Expr, names: ReadonlySet<Ident>): boolean => {
  let found = false;
  walkScopedExpr(root, new Set(), (e, bound) => {
    if (e.kind === "ref" && !bound.has(e.name) && names.has(e.name)) found = true;
  });
  return found;
};

const rejectDependentPicks = (o: OperationDef, fail: Fail): void => {
  const dependent = new Set<Ident>([o.request.name]);
  for (const b of o.binds) {
    if (!refersTo(b.kind === "pick" ? b.from : b.value, dependent)) continue;
    dependent.add(b.name);
    if (b.kind !== "pick") continue;
    fail(
      "invalidActionStructure",
      `操作 ${o.name}`,
      `束縛 ${b.name} の集合は、要求から決まる値に依存できません。登場人物の前提条件より先に評価されます。前提条件に依存しない集合から選び、guard で絞ってください`,
    );
  }
};

export const checkActors = (m: Module, fail: Fail): void => {
  const actors = unique(m.actors ?? [], (a) => a.name, "登場人物", fail);
  const operations = unique(m.operations ?? [], (o) => o.name, "操作", fail);
  const constNames: ReadonlySet<Ident> = new Set(m.consts.map((c) => c.name));
  const varNames: ReadonlySet<Ident> = new Set(m.vars.map((v) => v.name));

  const fnNames: ReadonlySet<Ident> = new Set(m.fns.map((f) => f.name));

  const owners = new Map<Ident, readonly Ident[]>();
  for (const a of actors.values()) {
    for (const v of a.vars) {
      if (!varNames.has(v)) fail("undefinedReference", `登場人物 ${a.name}`, `状態変数 ${v} がありません`);
      owners.set(v, [...(owners.get(v) ?? []), a.name]);
    }
    for (const c of a.innate) {
      if (!constNames.has(c)) fail("undefinedReference", `登場人物 ${a.name}`, `innate の定数 ${c} がありません`);
    }
    for (const f of a.computes) {
      if (!fnNames.has(f)) fail("undefinedReference", `登場人物 ${a.name}`, `computes の関数 ${f} がありません`);
    }
  }
  for (const [v, names] of owners) {
    if (names.length > 1) fail("duplicateName", `状態変数 ${v}`, `複数の登場人物が所有しています: ${names.join("、")}`);
  }

  const names: Names = { consts: constNames, vars: varNames, owners };
  const opVars: ReadonlySet<Ident> = new Set([...varNames].filter((v) => !owners.has(v)));
  const none: Bound = new Set();
  const actorOf = (name: Ident, location: string): ReadonlySet<Ident> => {
    const found = actors.get(name);
    if (found === undefined) fail("undefinedReference", location, `登場人物 ${name} がモジュールにありません`);
    return new Set(found?.vars ?? []);
  };

  for (const a of m.actorActions ?? []) {
    const location = `登場人物のアクション ${a.name}`;
    const own = actorOf(a.actor, location);
    const visit = visitorOf(names, { location, readable: own, writable: own }, fail);
    const bound = walkScopedBinds(a.binds, none, visit);
    walkScopedSteps(a.steps, bound, visit);
    rejectGenerated(location, a.binds, fail);
    const { exchange } = a;
    if (exchange === undefined) continue;
    visit.expr(exchange.request, bound);
    walkScopedSteps(exchange.steps, new Set([...bound, exchange.binder]), visit);
    const operation = operations.get(exchange.operation);
    if (operation === undefined) {
      fail("undefinedReference", location, `操作 ${exchange.operation} がモジュールにありません`);
      continue;
    }
    collisions(
      location,
      [
        ["登場人物の束縛", [...a.binds.map((b) => b.name), ...stepBinders(a.steps)]],
        ["要求の束縛", [operation.request.name]],
        ["操作の束縛", [...operation.binds.map((b) => b.name), ...stepBinders(operation.steps)]],
        ["応答の束縛", [exchange.binder]],
        ["受信の束縛", stepBinders(exchange.steps)],
      ],
      fail,
    );
  }

  for (const o of operations.values()) {
    rejectDependentPicks(o, fail);
    const visit = visitorOf(names, { location: `操作 ${o.name}`, readable: opVars, writable: opVars }, fail);
    const bound = walkScopedBinds(o.binds, new Set([o.request.name]), visit);
    walkScopedSteps(o.steps, bound, visit);
    visit.expr(o.reply, bound);
  }

  for (const e of m.exposures ?? []) {
    const location = `露出 ${e.name}`;
    const from = actorOf(e.from, location);
    const to = actorOf(e.to, location);
    if (e.from === e.to) fail("invalidActor", location, "元と先は、別の登場人物にしてください");
    const visit = visitorOf(names, { location, readable: new Set([...from, ...to]), writable: to }, fail);
    walkScopedSteps(e.steps, walkScopedBinds(e.binds, none, visit), visit);
    rejectGenerated(location, e.binds, fail);
  }

  const expanded: ReadonlySet<Ident> = new Set([...(m.actorActions ?? []), ...(m.exposures ?? [])].map((x) => x.name));
  for (const a of m.actions) {
    if (expanded.has(a.name)) continue;
    const location = `アクション ${a.name}`;
    if (a.actor !== undefined) fail("invalidActor", location, "登場人物の定義から展開したアクションではありません。actorAction か expose で宣言してください");
    const forbid = (v: Ident, what: string): void => {
      if (owners.has(v)) fail("actorBoundary", location, what);
    };
    const visit: ScopedVisit = {
      expr: (root, bound) =>
        walkScopedExpr(root, bound, (e, inner) => {
          if (e.kind === "ref" && !inner.has(e.name)) forbid(e.name, `${describeVar(names, e.name)} を参照しています。通常のアクションは OP の状態だけを扱います`);
        }),
      assign: (v) => forbid(v, `状態変数 ${v} に代入できません。登場人物の状態は、登場人物の定義だけが変えます`),
    };
    const bound = walkScopedBinds(a.binds, none, visit);
    walkScopedSteps(a.steps, bound, visit);
    if (a.response?.kind === "respond") visit.expr(a.response.body, new Set([...bound, a.response.refusal.name, a.response.applied]));
  }
};
