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

export const textTypeNames = ["ShortText", "ShortMultilineText", "FreeText", "FreeMultilineText"] as const;
export type TextTypeName = (typeof textTypeNames)[number];

export const textTypes: readonly TypeDecl[] = [
  { kind: "string", name: typeName("ShortText"), charset: "text", minLength: 1, maxLength: 4, notBlank: true },
  { kind: "string", name: typeName("ShortMultilineText"), charset: "multilineText", minLength: 1, maxLength: 8, notBlank: true },
  { kind: "string", name: typeName("FreeText"), charset: "text" },
  { kind: "string", name: typeName("FreeMultilineText"), charset: "multilineText" },
];

const fns: readonly FnDef[] = textTypeNames.map((name) => ({
  name: ident(`same${name}`),
  summary: `${name} の比較`,
  params: ["a", "b"].map((p) => ({ name: ident(p), ty: Ty.named(typeName(name)) })),
  returns: Ty.bool,
  body: { kind: "binary", op: "eq", left: { kind: "ref", name: ident("a") }, right: { kind: "ref", name: ident("b") } },
}));

export const textModule: Module = {
  name: ident("texts"),
  documents: [],
  requirements: [],
  decisions: [],
  unaddressed: [],
  notApplied: [],
  types: textTypes,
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

export type TextLanguage = "typescript" | "java" | "go" | "rust" | "blood";
export type TextVector = { readonly name: string; readonly text: string; readonly accepted: readonly TextTypeName[]; readonly languages: readonly TextLanguage[] };
export type TextProbe = { readonly name: string; readonly type: TextTypeName; readonly text: string; readonly accepted: boolean };

export const textVectorsFile = path.join(import.meta.dirname, "..", "vectors", "text-charsets.json");

export const textVectors = (): readonly TextVector[] => {
  const file: { readonly vectors: readonly TextVector[] } = JSON.parse(fs.readFileSync(textVectorsFile, "utf8"));
  return file.vectors;
};

export const textProbesOf = (language: TextLanguage): readonly TextProbe[] =>
  textVectors()
    .filter((v) => v.languages.includes(language))
    .flatMap((v) => textTypeNames.map((type) => ({ name: v.name, type, text: v.text, accepted: v.accepted.includes(type) })));
