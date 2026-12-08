import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./cypress/support/unit-setup.ts", "./cypress/support/next-mocks.tsx"],
    globalSetup: "./cypress/support/mongo-global.ts",
    include: ["cypress/unit/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/dist/**", "**/.next/**"],
    // Worker threads isolate each file like forks but avoid spawning ~100
    // child processes per run, which is flaky on Windows + Node 26.
    pool: "threads",
    maxWorkers: 1,
    testTimeout: 15000,
    hookTimeout: 30000,
  },
});
