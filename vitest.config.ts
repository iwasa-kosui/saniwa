import { defineConfig } from "vitest/config";

// 差分テストと外部のコンパイラーは、並列に実行すると既定の5秒を超えることがある
export default defineConfig({ test: { dir: "tests", testTimeout: 60_000 } });
