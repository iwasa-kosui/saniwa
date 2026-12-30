import path from "node:path";

export const repoRoot = path.resolve(import.meta.dirname, "..", "..");
export const generatedDir = path.join(repoRoot, "generated", "quint");
export const typescriptDir = path.join(repoRoot, "generated", "typescript");
export const typescriptRuntime = path.join(repoRoot, "src", "emit", "typescript", "runtime.ts");
export const typescriptStd = path.join(repoRoot, "src", "emit", "typescript", "std.ts");
export const typescriptEntries = path.join(repoRoot, "src", "emit", "typescript", "entries.ts");
export const typescriptSqlite = path.join(repoRoot, "src", "emit", "typescript", "sqlite.ts");
export const traceDir = path.join(repoRoot, "generated", "trace");
export const checkOutDir = path.join(repoRoot, ".check-out");
export const quintBin = path.join(repoRoot, "node_modules", ".bin", "quint");
export const scopeFileName = (scope: string, suffix: string = ""): string => `session.${scope}${suffix}.qnt`;
export const tlcTmpRoot = path.join(checkOutDir, "tmp");
