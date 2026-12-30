import fs from "node:fs";
import path from "node:path";
import type { Module } from "../ir/ir.ts";
import { describePipelineError, generateTypeScript } from "../pipeline.ts";
import { Result } from "../result.ts";
import { implementationOptions } from "./options.ts";
import { typescriptDir, typescriptEntries, typescriptPlugins, typescriptRuntime, typescriptSqlite, typescriptStd } from "./paths.ts";

export const pluginSource = (file: string): string => fs.readFileSync(file, "utf8").replaceAll("../../../generated/typescript/", "./");

export const genTypeScript = (m: Module, dir: string = typescriptDir): Result<readonly string[], string> => {
  const generated = generateTypeScript(m, implementationOptions);
  if (!generated.ok) return Result.err(describePipelineError(generated.error));
  const files = [
    ["runtime.ts", fs.readFileSync(typescriptRuntime, "utf8")],
    ["entries.ts", fs.readFileSync(typescriptEntries, "utf8")],
    ["sqlite.ts", fs.readFileSync(typescriptSqlite, "utf8")],
    ["std.ts", fs.readFileSync(typescriptStd, "utf8")],
    [`${m.name}.ts`, generated.value.source],
    ["standard.ts", generated.value.standard],
    ["storage.ts", generated.value.storage],
    ...typescriptPlugins.map((file): readonly [string, string] => [path.basename(file), pluginSource(file)]),
  ] as const;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, source] of files) fs.writeFileSync(path.join(dir, name), source);
  return Result.ok(files.map(([name]) => path.join(dir, name)));
};
