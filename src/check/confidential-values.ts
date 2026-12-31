import { historyVarsOf } from "../emit/implementation/reachable.ts";
import type { ActionDef, Module, Ty } from "../ir/ir.ts";
import type { CheckErrorKind } from "./check.ts";

type Fail = (kind: CheckErrorKind, location: string, message: string) => void;

/** 秘密の型に行き着く道筋。無ければ undefined */
const pathToSecret = (m: Module, root: Ty): string | undefined => {
  const types = new Map(m.types.map((t) => [t.name as string, t]));
  const visited = new Set<string>();
  const visit = (t: Ty, path: string): string | undefined => {
    switch (t.kind) {
      case "bool":
      case "int":
        return undefined;
      case "set":
      case "list":
        return visit(t.elem, path);
      case "map":
        return visit(t.key, path) ?? visit(t.value, path);
      case "option":
        return visit(t.inner, path);
      case "result":
        return visit(t.ok, path) ?? visit(t.err, path);
      case "named": {
        const d = types.get(t.name);
        if (d?.kind === "string") return d.secret === true ? `${path} の型 ${d.name}` : undefined;
        if (d === undefined || visited.has(t.name)) return undefined;
        visited.add(t.name);
        const parts: readonly (readonly [string, Ty | undefined])[] =
          d.kind === "record" ? d.fields.map((f) => [f.name, f.ty]) : d.kind === "sum" ? d.variants.map((v) => [v.name, v.payload]) : [];
        for (const [name, part] of parts) {
          const found = part === undefined ? undefined : visit(part, `${path}.${name}`);
          if (found !== undefined) return found;
        }
        return undefined;
      }
    }
  };
  return visit(root, "");
};

const opSideOf = (m: Module): Module => ({
  ...m,
  actions: [
    ...m.actions,
    ...(m.operations ?? []).map((o): ActionDef => ({
      name: o.name,
      summary: "",
      binds: [...o.binds, { kind: "let", name: o.request.name, value: o.reply }],
      steps: o.steps,
    })),
  ],
});

/**
 * 秘密の値は、保存する状態にも設定にも置けない。保存した値を読まれても、認証に使えないようにする。
 * 検査だけに使う履歴と、検査で値を選ぶ定数は、実装に無いため対象にしない
 */
export const checkSecrets = (m: Module, fail: Fail): void => {
  const history = historyVarsOf(opSideOf(m));
  const advice = "秘密の値は、平文で保存できません。ダイジェストを保存してください";
  for (const v of m.vars) {
    if (history.has(v.name)) continue;
    const found = pathToSecret(m, v.ty);
    if (found !== undefined) fail("storedSecret", `状態変数 ${v.name}`, `${v.name}${found} は秘密です。${advice}`);
  }
  for (const c of m.consts) {
    if (c.role === "choice") continue;
    const found = pathToSecret(m, c.ty);
    if (found !== undefined) fail("storedSecret", `定数 ${c.name}`, `${c.name}${found} は秘密です。${advice}`);
  }
};
