import { Definitions } from "../cone/definitions.ts";
import { hasStepWithoutActors } from "../emit/quint/emit.ts";
import type { ActionStep, Module } from "../ir/ir.ts";
import type { Ident } from "../ir/name.ts";

const assignedIn = (steps: readonly ActionStep[]): readonly Ident[] =>
  steps.flatMap((s): readonly Ident[] => {
    switch (s.kind) {
      case "require":
        return [];
      case "assign":
        return [s.variable];
      case "match":
        return s.branches.flatMap((b) => assignedIn(b.steps));
    }
  });

export const assignedVars = (actions: Module["actions"]): ReadonlySet<Ident> => new Set(actions.flatMap((a) => assignedIn(a.steps)));

export const actorOnlyReads = (m: Module, invariant: string): readonly Ident[] => {
  const found = m.invariants.find((i) => i.name === invariant);
  if (found === undefined || !hasStepWithoutActors(m)) return [];
  const byActors = assignedVars(m.actions.filter((a) => a.actor !== undefined));
  const byOthers = assignedVars(m.actions.filter((a) => a.actor === undefined));
  return [...Definitions.uses(Definitions.of(m), [found.formula]).vars].filter((v) => byActors.has(v) && !byOthers.has(v));
};
