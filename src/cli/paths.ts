import path from "node:path";

export const repoRoot = path.resolve(import.meta.dirname, "..", "..");
export const generatedDir = path.join(repoRoot, "generated", "quint");
export const traceDir = path.join(repoRoot, "generated", "trace");
export const checkOutDir = path.join(repoRoot, ".check-out");
export const quintBin = path.join(repoRoot, "node_modules", ".bin", "quint");
export const scopeFileName = (scope: string, suffix: string = ""): string => `session.${scope}${suffix}.qnt`;
export const tlcTmpRoot = path.join(checkOutDir, "tmp");
