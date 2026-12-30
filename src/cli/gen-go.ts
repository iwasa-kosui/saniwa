import fs from "node:fs";
import path from "node:path";
import { emitGo } from "../emit/go/emit.ts";
import type { GoError } from "../emit/go/emit.ts";
import type { Module } from "../ir/ir.ts";
import { Result } from "../result.ts";
import { implementationOptions } from "./options.ts";
import { repoRoot } from "./paths.ts";

export const goDir = path.join(repoRoot, "generated", "go");

// 静的検査を通したモデルから生成したファイルを書く。前の生成物は残さない
export const writeGo = (files: ReadonlyMap<string, string>, dir: string = goDir): readonly string[] => {
  fs.rmSync(dir, { recursive: true, force: true });
  return [...files].map(([name, source]) => {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, source);
    return file;
  });
};

export const genGo = (m: Module, dir: string = goDir): Result<readonly string[], readonly GoError[]> => {
  const generated = emitGo(m, implementationOptions);
  return generated.ok ? Result.ok(writeGo(generated.value.files, dir)) : generated;
};
