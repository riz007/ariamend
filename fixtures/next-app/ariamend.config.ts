import { defineConfig } from "ariamend";

export default defineConfig({
  app: {
    framework: "next",
    dev: { command: "pnpm dev", url: "http://localhost:3211", readyTimeoutSeconds: 120 },
    build: "pnpm build",
  },
  targets: {
    // "/shipping" has no seeded violations. It guards against false positives.
    pages: ["/", "/products/trail-mug", "/shipping"],
    journeys: "./journeys/*.journey.ts",
  },
  fix: {
    allowPaths: ["app/**", "components/**"],
    budgetUsd: 1.5,
  },
});
