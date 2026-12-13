import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  // tsconfig.json keeps "jsx": "preserve" for Next.js; Vitest needs JSX compiled.
  oxc: { jsx: { runtime: "automatic", importSource: "react" } },
  test: {
    environment: "node",
    exclude: ["e2e/**", "node_modules/**", "engine/**", ".next/**"],
  },
});
