import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    env: {
      DATABASE_URL: "postgresql://user:pass@localhost:5432/unit_placeholder",
      AUTH_SECRET: "unit-test-secret-unit-test-secret-1234",
    },
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
