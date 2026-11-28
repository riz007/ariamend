import { defineConfig } from "ariamend";

export default defineConfig({
  app: {
    framework: "vite",
    dev: { command: "pnpm dev", url: "http://localhost:3212" },
    build: "pnpm build",
  },
  targets: {
    // "/shipping" has no seeded violations. It guards against false positives.
    pages: ["/", "/products/trail-mug", "/shipping"],
    journeys: "./journeys/*.journey.ts",
  },
  fix: {
    allowPaths: ["src/**"],
    budgetUsd: 1.5,
  },
});
