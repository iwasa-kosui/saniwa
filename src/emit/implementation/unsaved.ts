import { walkExpr } from "../../ir/transform.ts";
import type { Lowered } from "./lower.ts";

/** 集合でも Map でもない状態変数は、保存先を作るときに渡す値のままなので、操作が変えると失われる */
export const unsavedVars = (l: Lowered): readonly { readonly target: string; readonly reason: string }[] => {
  const state = l.module.types.find((t) => t.name === l.stateType);
  const given = state?.kind !== "record"
    ? []
    : state.fields.filter((f) => f.ty.kind !== "set" && f.ty.kind !== "map" && !l.environmentVars.includes(f.name)).map((f) => f.name);
  const found: { readonly target: string; readonly reason: string }[] = [];
  for (const name of l.operations) {
    const fn = l.module.fns.find((f) => f.name === name);
    if (fn === undefined) continue;
    walkExpr(fn.body, (e) => {
      if (e.kind !== "with" || e.target.kind !== "ref" || e.target.name !== fn.params[0]?.name) return;
      for (const u of e.updates) {
        if (given.includes(u.name)) found.push({ target: `状態変数 ${u.name}`, reason: `操作 ${name} が変えるので、集合か Map にしなければ保存できません` });
      }
    });
  }
  return found;
};
