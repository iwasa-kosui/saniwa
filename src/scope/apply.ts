import type { Module, ScopeDef } from "../ir/ir.ts";

export const applyScope = (m: Module, scope: ScopeDef): Module => {
  const overrides = new Map(scope.values.map((v) => [v.name, v.value]));
  return {
    ...m,
    consts: m.consts.map((c) => {
      const value = overrides.get(c.name);
      return value === undefined ? c : { ...c, value };
    }),
    actions: m.actions.filter((a) => scope.actions.includes(a.name)),
    invariants: m.invariants.filter((i) => scope.invariants.includes(i.name)),
    reaches: m.reaches.filter((r) => scope.reaches.includes(r.name)),
    scopes: [],
  };
};
