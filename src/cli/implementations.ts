import fs from "node:fs";
import path from "node:path";
import { emitGo } from "../emit/go/emit.ts";
import { emitJava } from "../emit/java/emit.ts";
import { emitRust } from "../emit/rust/emit.ts";
import { emitTypeScript } from "../emit/typescript/emit.ts";
import type { Module } from "../ir/ir.ts";
import { describePipelineError, generateImplementation } from "../pipeline.ts";
import type { Emit, ImplementationError } from "../pipeline.ts";
import { Result } from "../result.ts";
import { implementationOptions } from "./options.ts";
import { repoRoot, typescriptEntries, typescriptPlugins, typescriptRuntime, typescriptSqlite, typescriptStd } from "./paths.ts";

export type Implementation = {
  readonly name: string;
  readonly target: string;
  readonly emit: Emit;
  // 生成先の中で、ビルドの道具が作るため、生成し直しても消さないもの
  readonly kept: readonly string[];
};

export const pluginSource = (file: string): string => fs.readFileSync(file, "utf8").replaceAll("../../../generated/typescript/", "./");

const typescript: Emit = (m) => {
  const emitted = emitTypeScript(m, implementationOptions);
  if (!emitted.ok) return emitted;
  return Result.ok(new Map([
    ["runtime.ts", fs.readFileSync(typescriptRuntime, "utf8")],
    ["entries.ts", fs.readFileSync(typescriptEntries, "utf8")],
    ["sqlite.ts", fs.readFileSync(typescriptSqlite, "utf8")],
    ["std.ts", fs.readFileSync(typescriptStd, "utf8")],
    [`${m.name}.ts`, emitted.value.source],
    ["standard.ts", emitted.value.standard],
    ["storage.ts", emitted.value.storage],
    ...typescriptPlugins.map((file): readonly [string, string] => [path.basename(file), pluginSource(file)]),
  ]));
};

type EmitFiles = (m: Module, options: typeof implementationOptions) => Result<{ readonly files: ReadonlyMap<string, string> }, readonly ImplementationError[]>;

const filesOf = (emit: EmitFiles): Emit => (m) => Result.map(emit(m, implementationOptions), (output) => output.files);

export const implementations = {
  typescript: { name: "TypeScript", target: "typescript", emit: typescript, kept: [] },
  go: { name: "Go", target: "go", emit: filesOf(emitGo), kept: [] },
  java: { name: "Java", target: "java", emit: filesOf(emitJava), kept: [] },
  rust: { name: "Rust", target: "rust", emit: filesOf(emitRust), kept: ["target"] },
} as const satisfies Readonly<Record<string, Implementation>>;

export const implementationDir = (x: Implementation): string => path.join(repoRoot, "generated", x.target);

const filesIn = (dir: string, kept: readonly string[]): readonly string[] =>
  !fs.existsSync(dir)
    ? []
    : fs.readdirSync(dir, { withFileTypes: true }).flatMap((x) => {
        const file = path.join(dir, x.name);
        if (kept.includes(x.name)) return [];
        return x.isDirectory() ? filesIn(file, []) : [file];
      });

/** すべてのファイルの生成に成功してから書き、前の生成だけが作ったファイルを消す */
export const genImplementation = (m: Module, x: Implementation, dir: string = implementationDir(x)): Result<readonly string[], string> => {
  const generated = generateImplementation(m, x.name, x.emit);
  if (!generated.ok) return Result.err(describePipelineError(generated.error));
  const written = [...generated.value].map(([name, source]) => {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, source);
    return file;
  });
  for (const file of filesIn(dir, x.kept)) if (!written.includes(file)) fs.rmSync(file);
  return Result.ok(written);
};
