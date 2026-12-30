import fs from "node:fs";
import path from "node:path";
import { emitGo } from "../emit/go/emit.ts";
import type { GoError } from "../emit/go/emit.ts";
import type { Module } from "../ir/ir.ts";
import { Result } from "../result.ts";
import { implementationOptions } from "./options.ts";
import { repoRoot } from "./paths.ts";

export const goDir = path.join(repoRoot, "generated", "go");

export const genGo = (m: Module, dir: string = goDir): Result<readonly string[], readonly GoError[]> => {
  const generated = emitGo(m, implementationOptions);
  if (!generated.ok) return generated;
  fs.rmSync(dir, { recursive: true, force: true });
  const files = [...generated.value.files].map(([name, source]) => [path.join(dir, name), source] as const);
  for (const [file, source] of files) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, source);
  }
  return Result.ok(files.map(([file]) => file));
};
