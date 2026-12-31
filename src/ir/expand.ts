import type { ActionDef, ActionStep, ActorActionDef, Binding, ExposeDef, OperationDef } from "./ir.ts";

const sequence = (first: readonly ActionStep[], rest: readonly ActionStep[]): readonly ActionStep[] => {
  if (rest.length === 0) return first;
  const last = first.at(-1);
  if (last?.kind !== "match") return [...first, ...rest];
  const branches = last.branches.map((b) => ({ ...b, steps: sequence(b.steps, rest) }));
  return [...first.slice(0, -1), { ...last, branches }];
};

export const expandActorAction = (a: ActorActionDef, operations: readonly OperationDef[]): ActionDef | undefined => {
  const base = { name: a.name, summary: a.summary, actor: a.actor };
  const { exchange } = a;
  if (exchange === undefined) return { ...base, binds: a.binds, steps: a.steps };
  const operation = operations.find((o) => o.name === exchange.operation);
  if (operation === undefined) return undefined;
  const binds: readonly Binding[] = [
    ...a.binds,
    { kind: "let", name: operation.request.name, value: exchange.request },
    ...operation.binds,
    { kind: "let", name: exchange.binder, value: operation.reply },
  ];
  const operated = sequence(a.steps, operation.steps);
  // 応答の式は操作の前提条件に守られていることがあるため、受信を最後に評価する
  return { ...base, binds, steps: sequence(operated, exchange.steps) };
};

export const expandExposure = (e: ExposeDef): ActionDef => ({
  name: e.name,
  summary: e.constraint.title,
  actor: e.to,
  binds: e.binds,
  steps: e.steps,
});
