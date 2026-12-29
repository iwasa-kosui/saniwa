import type { Module } from "../ir/ir.ts";
import type { Ident } from "../ir/name.ts";
import { Result } from "../result.ts";
import { Cone } from "./cone.ts";
import type { ConeError, ConeTarget, Removed } from "./cone.ts";
import { FieldReduction } from "./fields.ts";
import type { FieldError, RemovedFields } from "./fields.ts";

export type ReduceError = ConeError | FieldError | { readonly kind: "notConverged" };

export type Reduced = {
  readonly module: Module;
  readonly vars: readonly Ident[];
  readonly removed: Removed & { readonly fields: readonly RemovedFields[] };
};

const maxRounds = 8;

const bindingCount = (m: Module): number => m.init.binds.length + m.actions.reduce((n, a) => n + a.binds.length, 0);

export const reduceModule = (m: Module, target: ConeTarget): Result<Reduced, ReduceError> => {
  let current = m;
  for (let round = 0; round < maxRounds; round += 1) {
    const vars = Cone.reduce(current, target);
    if (!vars.ok) return vars;
    const fields = FieldReduction.reduce(vars.value.module);
    if (!fields.ok) return fields;
    if (JSON.stringify(fields.value) === JSON.stringify(current)) {
      const module = fields.value;
      const kept = new Set(module.vars.map((v) => v.name));
      return Result.ok({
        module,
        vars: module.vars.map((v) => v.name),
        removed: {
          vars: m.vars.filter((v) => !kept.has(v.name)).map((v) => v.name),
          actions: m.actions.filter((a) => !module.actions.some((x) => x.name === a.name)).map((a) => a.name),
          consts: m.consts.filter((c) => !module.consts.some((x) => x.name === c.name)).map((c) => c.name),
          fns: m.fns.filter((f) => !module.fns.some((x) => x.name === f.name)).map((f) => f.name),
          bindings: bindingCount(m) - bindingCount(module),
          fields: FieldReduction.removedBetween(m, module),
        },
      });
    }
    current = fields.value;
  }
  return Result.err({ kind: "notConverged" });
};
