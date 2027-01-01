import type { Expr, FieldInit } from "./ir.ts";

const describeFields = (fields: readonly FieldInit[]): string => fields.map((f) => `${f.name}: ${describeExpr(f.value)}`).join(", ");

export const describeExpr = (e: Expr): string => {
  switch (e.kind) {
    case "ref":
      return e.name;
    case "field":
      return `${describeExpr(e.target)}.${e.name}`;
    case "mapGet":
      return `${describeExpr(e.map)}.at(${describeExpr(e.key)})`;
    case "mapPut":
      return `${describeExpr(e.map)}.put(${describeExpr(e.key)}, ${describeExpr(e.value)})`;
    case "mapLit":
      return `mapLit(${e.entries.map((x) => `${describeExpr(x.key)}: ${describeExpr(x.value)}`).join(", ")})`;
    case "mapBy":
      return `${describeExpr(e.set)}.mapBy(${e.param}, ${describeExpr(e.body)})`;
    case "mapKeys":
      return `${describeExpr(e.map)}.keys()`;
    case "join":
      return `join(${describeExpr(e.list)}, ${JSON.stringify(e.separator)}, ${e.into})`;
    case "listFilter":
      return `listFilter(${describeExpr(e.list)}, ${e.param}, ${describeExpr(e.body)})`;
    case "call":
      return `${e.fn}(${e.args.map(describeExpr).join(", ")})`;
    case "bool":
    case "int":
    case "idLit":
      return `${e.value}`;
    case "enumLit":
      return e.member;
    case "strLit":
      return JSON.stringify(e.value);
    case "durationLit":
      return `${e.seconds}`;
    case "record":
      return `{ ${describeFields(e.fields)} }`;
    case "variant":
      return e.payload === undefined ? e.name : `${e.name}(${describeExpr(e.payload)})`;
    case "some":
      return `some(${describeExpr(e.value)})`;
    case "none":
      return "none";
    case "ok":
      return `ok(${describeExpr(e.value)})`;
    case "err":
      return `err(${describeExpr(e.value)})`;
    default:
      return `<${e.kind}>`;
  }
};
