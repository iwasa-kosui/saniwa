import fs from "node:fs";
import path from "node:path";
import { Ty } from "../../src/ir/ir.ts";
import type { FnDef, Module, TypeDecl } from "../../src/ir/ir.ts";
import { Ident, TypeName } from "../../src/ir/name.ts";

const must = <T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown }): T => {
  if (!r.ok) throw new Error(`名前が不正です: ${JSON.stringify(r.error)}`);
  return r.value;
};
const ident = (s: string) => must(Ident.parse(s));
const typeName = (s: string) => must(TypeName.parse(s));

export const formatTypeNames = ["BirthDate", "FullBirthDate", "PhoneNumber", "ShortPhoneNumber"] as const;
export type FormatTypeName = (typeof formatTypeNames)[number];

export const formatTypes: readonly TypeDecl[] = [
  { kind: "string", name: typeName("BirthDate"), charset: "ascii", format: "birthdate" },
  { kind: "string", name: typeName("FullBirthDate"), charset: "ascii", minLength: 10, notBlank: true, format: "birthdate" },
  { kind: "string", name: typeName("PhoneNumber"), charset: "ascii", format: "e164" },
  { kind: "string", name: typeName("ShortPhoneNumber"), charset: "ascii", maxLength: 5, format: "e164" },
];

const fns: readonly FnDef[] = formatTypeNames.map((name) => ({
  name: ident(`same${name}`),
  summary: `${name} の比較`,
  params: ["a", "b"].map((p) => ({ name: ident(p), ty: Ty.named(typeName(name)) })),
  returns: Ty.bool,
  body: { kind: "binary", op: "eq", left: { kind: "ref", name: ident("a") }, right: { kind: "ref", name: ident("b") } },
}));

export const formatModule: Module = {
  name: ident("formats"),
  documents: [],
  requirements: [],
  decisions: [],
  unaddressed: [],
  notApplied: [],
  types: formatTypes,
  externs: [],
  consts: [],
  fns,
  configRules: [],
  publicFns: fns.map((f) => f.name),
  ruleSets: [],
  vars: [],
  init: { binds: [], assigns: [] },
  actions: [],
  invariants: [],
  reaches: [],
  typeAbstractions: [],
  fnAbstractions: [],
  scopes: [],
};

export type FormatVector = { readonly name: string; readonly text: string; readonly accepted: readonly FormatTypeName[] };
export type FormatProbe = { readonly name: string; readonly type: FormatTypeName; readonly text: string; readonly accepted: boolean };

export const formatVectorsFile = path.join(import.meta.dirname, "..", "vectors", "string-formats.json");

export const formatProbes = (): readonly FormatProbe[] => {
  const file: { readonly vectors: readonly FormatVector[] } = JSON.parse(fs.readFileSync(formatVectorsFile, "utf8"));
  return file.vectors.flatMap((v) => formatTypeNames.map((type) => ({ name: v.name, type, text: v.text, accepted: v.accepted.includes(type) })));
};
