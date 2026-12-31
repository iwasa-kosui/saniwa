import { defineConfig } from "vitest/config";

// 差分テストと外部のコンパイラーは、並列に実行すると既定の制限時間を超えることがある
export default defineConfig({ test: { dir: "tests", testTimeout: 60_000, hookTimeout: 60_000 } });
