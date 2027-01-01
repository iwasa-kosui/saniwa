import type { Expr } from "../../ir/ir.ts";
import type { Ident } from "../../ir/name.ts";
import { children } from "../../ir/transform.ts";

export type Access = { readonly root: Ident; readonly path: readonly Ident[] };

// 名前から始まるフィールドの参照を、名前とフィールドの列に分ける
export const accessOf = (e: Expr): Access | undefined => {
  if (e.kind === "ref") return { root: e.name, path: [] };
  if (e.kind !== "field") return undefined;
  const target = accessOf(e.target);
  return target === undefined ? undefined : { root: target.root, path: [...target.path, e.name] };
};

const overlaps = (a: readonly Ident[], b: readonly Ident[]): boolean =>
  a.slice(0, Math.min(a.length, b.length)).every((x, i) => x === b[i]);

// 1回の評価で、access の値か、その一部か、それを含む値を使う回数の上限。
// 分岐は多いほうを数え、繰り返し評価する本体の中の使用は2回と数える。1回だけなら、複製せずに所有権を渡せる
export const usesOf = (e: Expr, access: Access): number => {
  const go = (x: Expr): number => usesOf(x, access);
  const under = (binders: readonly (Ident | undefined)[], body: Expr): number => (binders.includes(access.root) ? 0 : go(body));
  const found = accessOf(e);
  if (found !== undefined) return found.root === access.root && overlaps(found.path, access.path) ? 1 : 0;
  switch (e.kind) {
    case "if":
      return go(e.cond) + Math.max(go(e.whenTrue), go(e.whenFalse));
    case "match":
      return go(e.scrutinee) + Math.max(0, ...e.branches.map((b) => under([b.binder], b.body)));
    case "let":
      return go(e.value) + under([e.name], e.body);
    case "quantify":
    case "mapBy":
      return go(e.set) + 2 * under([e.param], e.body);
    case "fold":
      return go(e.set) + go(e.init) + 2 * under([e.acc, e.param], e.body);
    case "listFold":
      return go(e.list) + go(e.init) + 2 * under([e.acc, e.param], e.body);
    case "listFilter":
      return go(e.list) + 2 * under([e.param], e.body);
    default:
      return children(e).reduce((n, c) => n + go(c), 0);
  }
};

export const isUsed = (e: Expr, name: Ident): boolean => usesOf(e, { root: name, path: [] }) > 0;
