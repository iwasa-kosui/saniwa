import type { ActionBranch, ActionStep, Binding, Expr, FieldInit, MapEntry, MatchBranch, Module } from "./ir.ts";

const mapFields = (fields: readonly FieldInit[], f: (e: Expr) => Expr): FieldInit[] =>
  fields.map((x) => ({ name: x.name, value: f(x.value) }));

const mapEntries = (entries: readonly MapEntry[], f: (e: Expr) => Expr): MapEntry[] =>
  entries.map((x) => ({ key: f(x.key), value: f(x.value) }));

const mapBranches = (branches: readonly MatchBranch[], f: (e: Expr) => Expr): MatchBranch[] =>
  branches.map((b) => ({
    variant: b.variant,
    ...(b.binder === undefined ? {} : { binder: b.binder }),
    body: f(b.body),
    ...(b.constraint === undefined ? {} : { constraint: b.constraint }),
  }));

export const mapChildren = (e: Expr, f: (child: Expr) => Expr): Expr => {
  switch (e.kind) {
    case "bool":
    case "int":
    case "idLit":
    case "enumLit":
    case "strLit":
    case "durationLit":
    case "ref":
    case "none":
    case "representatives":
      return e;
    case "durationSeconds":
      return { kind: e.kind, value: f(e.value) };
    case "field":
      return { kind: e.kind, target: f(e.target), name: e.name };
    case "record":
      return { kind: e.kind, type: e.type, fields: mapFields(e.fields, f) };
    case "with":
      return { kind: e.kind, target: f(e.target), updates: mapFields(e.updates, f) };
    case "variant":
      return e.payload === undefined
        ? e
        : { kind: e.kind, type: e.type, name: e.name, payload: f(e.payload) };
    case "some":
      return { kind: e.kind, value: f(e.value), inner: e.inner };
    case "ok":
      return { kind: e.kind, value: f(e.value), okTy: e.okTy, errTy: e.errTy };
    case "err":
      return { kind: e.kind, value: f(e.value), okTy: e.okTy, errTy: e.errTy };
    case "constraint":
      return { kind: e.kind, constraint: e.constraint, body: f(e.body) };
    case "not":
      return { kind: e.kind, operand: f(e.operand) };
    case "binary":
      return { kind: e.kind, op: e.op, left: f(e.left), right: f(e.right) };
    case "if":
      return { kind: e.kind, cond: f(e.cond), whenTrue: f(e.whenTrue), whenFalse: f(e.whenFalse) };
    case "match":
      return {
        kind: e.kind,
        scrutinee: f(e.scrutinee),
        scrutineeTy: e.scrutineeTy,
        branches: mapBranches(e.branches, f),
        ...(e.constraint === undefined ? {} : { constraint: e.constraint }),
      };
    case "let":
      return { kind: e.kind, name: e.name, value: f(e.value), body: f(e.body) };
    case "call":
      return { kind: e.kind, fn: e.fn, args: e.args.map(f) };
    case "setLit":
    case "listLit":
      return { kind: e.kind, elem: e.elem, items: e.items.map(f) };
    case "contains":
      return { kind: e.kind, set: f(e.set), item: f(e.item) };
    case "union":
    case "exclude":
      return { kind: e.kind, left: f(e.left), right: f(e.right) };
    case "size":
      return { kind: e.kind, set: f(e.set) };
    case "quantify":
      return { kind: e.kind, op: e.op, set: f(e.set), param: e.param, body: f(e.body) };
    case "fold":
      return { kind: e.kind, set: f(e.set), init: f(e.init), acc: e.acc, param: e.param, body: f(e.body) };
    case "split":
      return { kind: e.kind, value: f(e.value), separator: e.separator, into: e.into };
    case "join":
      return { kind: e.kind, list: f(e.list), separator: e.separator, into: e.into };
    case "listFilter":
      return { kind: e.kind, list: f(e.list), param: e.param, body: f(e.body) };
    case "listFold":
      return { kind: e.kind, list: f(e.list), init: f(e.init), acc: e.acc, param: e.param, body: f(e.body) };
    case "mapLit":
      return { kind: e.kind, key: e.key, value: e.value, entries: mapEntries(e.entries, f) };
    case "mapBy":
      return { kind: e.kind, set: f(e.set), param: e.param, body: f(e.body) };
    case "mapGet":
      return { kind: e.kind, map: f(e.map), key: f(e.key) };
    case "mapPut":
      return { kind: e.kind, map: f(e.map), key: f(e.key), value: f(e.value) };
    case "mapKeys":
      return { kind: e.kind, map: f(e.map) };
  }
};

export const children = (e: Expr): readonly Expr[] => {
  const found: Expr[] = [];
  mapChildren(e, (c) => {
    found.push(c);
    return c;
  });
  return found;
};

export const rewriteExpr = (e: Expr, f: (e: Expr) => Expr): Expr => f(mapChildren(e, (c) => rewriteExpr(c, f)));

export const walkExpr = (e: Expr, visit: (e: Expr) => void): void => {
  visit(e);
  for (const c of children(e)) walkExpr(c, visit);
};

const rewriteStep = (s: ActionStep, f: (e: Expr) => Expr): ActionStep => {
  switch (s.kind) {
    case "require":
      return { kind: s.kind, cond: rewriteExpr(s.cond, f) };
    case "assign":
      return { kind: s.kind, variable: s.variable, value: rewriteExpr(s.value, f) };
    case "match":
      return {
        kind: s.kind,
        scrutinee: rewriteExpr(s.scrutinee, f),
        scrutineeTy: s.scrutineeTy,
        branches: s.branches.map((b): ActionBranch => {
          const steps = b.steps.map((x) => rewriteStep(x, f));
          return b.binder === undefined
            ? { variant: b.variant, steps }
            : { variant: b.variant, binder: b.binder, steps };
        }),
      };
  }
};

const rewriteBinding = (b: Binding, f: (e: Expr) => Expr): Binding =>
  b.kind === "pick"
    ? { ...b, from: rewriteExpr(b.from, f) }
    : { kind: "let", name: b.name, value: rewriteExpr(b.value, f) };

export const rewriteModule = (m: Module, f: (e: Expr) => Expr): Module => ({
  ...m,
  consts: m.consts.map((c) => ({ ...c, value: rewriteExpr(c.value, f) })),
  fns: m.fns.map((fn) => ({ ...fn, body: rewriteExpr(fn.body, f) })),
  init: {
    binds: m.init.binds.map((b) => rewriteBinding(b, f)),
    assigns: m.init.assigns.map((i) => ({ ...i, value: rewriteExpr(i.value, f) })),
  },
  actions: m.actions.map((a) => ({
    ...a,
    binds: a.binds.map((b) => rewriteBinding(b, f)),
    steps: a.steps.map((s) => rewriteStep(s, f)),
    ...(a.response?.kind === "respond" ? { response: { ...a.response, body: rewriteExpr(a.response.body, f) } } : {}),
  })),
  invariants: m.invariants.map((i) => ({ ...i, formula: rewriteExpr(i.formula, f) })),
  reaches: m.reaches.map((r) => ({ ...r, formula: rewriteExpr(r.formula, f) })),
  fnAbstractions: m.fnAbstractions.map((a) => ({ ...a, body: rewriteExpr(a.body, f) })),
  ...(m.operations === undefined
    ? {}
    : {
        operations: m.operations.map((o) => ({
          ...o,
          binds: o.binds.map((b) => rewriteBinding(b, f)),
          steps: o.steps.map((s) => rewriteStep(s, f)),
          reply: rewriteExpr(o.reply, f),
        })),
      }),
  ...(m.actorActions === undefined
    ? {}
    : {
        actorActions: m.actorActions.map((a) => ({
          ...a,
          binds: a.binds.map((b) => rewriteBinding(b, f)),
          steps: a.steps.map((s) => rewriteStep(s, f)),
          ...(a.exchange === undefined
            ? {}
            : {
                exchange: {
                  ...a.exchange,
                  request: rewriteExpr(a.exchange.request, f),
                  steps: a.exchange.steps.map((s) => rewriteStep(s, f)),
                },
              }),
        })),
      }),
  ...(m.exposures === undefined
    ? {}
    : { exposures: m.exposures.map((e) => ({ ...e, binds: e.binds.map((b) => rewriteBinding(b, f)), steps: e.steps.map((s) => rewriteStep(s, f)) })) }),
});

export const walkSteps = (steps: readonly ActionStep[], visit: (e: Expr) => void): void => {
  for (const s of steps) {
    switch (s.kind) {
      case "require":
        walkExpr(s.cond, visit);
        break;
      case "assign":
        walkExpr(s.value, visit);
        break;
      case "match":
        walkExpr(s.scrutinee, visit);
        for (const b of s.branches) walkSteps(b.steps, visit);
        break;
    }
  }
};
