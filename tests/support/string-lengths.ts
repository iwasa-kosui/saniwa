import fs from "node:fs";
import path from "node:path";

export type LengthLanguage = "typescript" | "java" | "go" | "rust" | "blood";
export type LengthVector = { readonly name: string; readonly text: string; readonly length: number; readonly languages: readonly LengthLanguage[] };
export type LengthBoundary = { readonly limit: "minLength" | "maxLength"; readonly value: number; readonly accepted: boolean };

export const lengthVectorsFile = path.join(import.meta.dirname, "..", "vectors", "string-lengths.json");

export const lengthVectorsOf = (language: LengthLanguage): readonly LengthVector[] => {
  const file: { readonly vectors: readonly LengthVector[] } = JSON.parse(fs.readFileSync(lengthVectorsFile, "utf8"));
  return file.vectors.filter((v) => v.languages.includes(language));
};

export const boundariesOf = (length: number): readonly LengthBoundary[] => [
  { limit: "minLength", value: length, accepted: true },
  { limit: "minLength", value: length + 1, accepted: false },
  { limit: "maxLength", value: length, accepted: true },
  ...(length === 0 ? [] : [{ limit: "maxLength", value: length - 1, accepted: false } as const]),
];
