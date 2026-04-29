import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@trenchflow/types": path.resolve(root, "packages/types/src"),
      "@trenchflow/shared": path.resolve(root, "packages/shared/src"),
      "@trenchflow/scoring": path.resolve(root, "packages/scoring/src"),
      "@trenchflow/solana": path.resolve(root, "packages/solana/src"),
      "@trenchflow/data": path.resolve(root, "packages/data/src")
    }
  },
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["tests/e2e/**"],
    globals: true,
    coverage: {
      reporter: ["text", "html"],
      include: ["packages/**/*.ts", "apps/**/*.ts"]
    }
  }
});
