import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["test/unit/**/*.{test,spec}.{ts,tsx}"],
    setupFiles: ["test/unit/setup.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**"],
      exclude: ["src/main.tsx"],
      reporter: ["text", "lcov"],
    },
  },
});
