import type { Module, ScopeDef } from "../ir/ir.ts";
import type { Ident } from "../ir/name.ts";
import { Result } from "../result.ts";
import { Cone, groupByCone } from "./cone.ts";
import { reduceModule } from "./reduce.ts";
import type { Reduced, ReduceError } from "./reduce.ts";

export type ScopeGroup = {
  readonly invariants: readonly Ident[];
  readonly reaches: readonly Ident[];
  readonly reduction: Reduced;
};

export const coneSlack = 1;

type Target = { readonly name: Ident; readonly invariants: readonly Ident[]; readonly reaches: readonly Ident[] };

export const planScope = (scoped: Module, scope: ScopeDef): Result<readonly ScopeGroup[], ReduceError> => {
  const noNames: readonly Ident[] = [];
  const targets: readonly Target[] = [
    ...scope.invariants.map((name): Target => ({ name, invariants: [name], reaches: noNames })),
    ...scope.reaches.map((name): Target => ({ name, invariants: noNames, reaches: [name] })),
  ];
  const cones: { readonly name: string; readonly vars: ReadonlySet<Ident> }[] = [];
  for (const t of targets) {
    const cone = Cone.of(scoped, t);
    if (!cone.ok) return cone;
    cones.push({ name: t.name, vars: cone.value });
  }
  const groups: ScopeGroup[] = [];
  for (const names of groupByCone(cones, coneSlack)) {
    const members = targets.filter((t) => names.includes(t.name));
    const reduction = reduceModule(scoped, {
      invariants: members.flatMap((t) => t.invariants),
      reaches: members.flatMap((t) => t.reaches),
    });
    if (!reduction.ok) return reduction;
    groups.push({
      invariants: members.flatMap((t) => t.invariants),
      reaches: members.flatMap((t) => t.reaches),
      reduction: reduction.value,
    });
  }
  return Result.ok(groups);
};

export const groupFileSuffix = (index: number, count: number): string => (count === 1 ? "" : `.${index + 1}`);
