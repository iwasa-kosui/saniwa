import type { Expr, MapEntry } from "./ir.ts";

const composed = (parts: readonly (string | undefined)[]): string | undefined =>
  parts.includes(undefined) ? undefined : JSON.stringify(parts);

const constantKey = (e: Expr): string | undefined => {
  switch (e.kind) {
    case "bool":
    case "int":
    case "idLit":
    case "strLit":
      return JSON.stringify([e.kind, e.value]);
    case "enumLit":
      return JSON.stringify([e.kind, e.member]);
    case "durationLit":
      return JSON.stringify([e.kind, e.seconds]);
    case "variant":
      return composed([e.kind, e.name, ...(e.payload === undefined ? [] : [constantKey(e.payload)])]);
    case "some":
    case "ok":
    case "err":
      return composed([e.kind, constantKey(e.value)]);
    case "none":
      return composed([e.kind]);
    case "record":
      return composed([e.kind, ...e.fields.toSorted((a, b) => a.name.localeCompare(b.name)).map((f) => composed([f.name, constantKey(f.value)]))]);
    default:
      return undefined;
  }
};

export const duplicableKeys = (entries: readonly MapEntry[]): readonly Expr[] => {
  const keys = entries.map((x) => constantKey(x.key));
  return entries
    .filter((_, i) => keys.some((other, j) => i !== j && (other === undefined || keys[i] === undefined || other === keys[i])))
    .map((x) => x.key);
};

export const hasDistinctKeys = (entries: readonly MapEntry[]): boolean => duplicableKeys(entries).length === 0;
