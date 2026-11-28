# Configuration

Ariamend reads `ariamend.config.ts` from your project root. Every field is optional, and the whole file is validated with clear errors. `defineConfig` only adds types and editor hints; a plain `export default { … }` works the same.

```ts
import { defineConfig } from "ariamend";

export default defineConfig({
  app: {
    framework: "auto",
    dev: { command: "pnpm dev", url: "http://localhost:3000" },
    build: "pnpm build",
    checks: ["pnpm typecheck", "pnpm lint"],
  },
  targets: {
    pages: ["/", "/products/test-shirt", "/cart"],
    journeys: "./journeys/*.journey.ts",
    exclude: [".third-party-chat-widget"],
  },
  scan: {
    engine: "axe",
    tags: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
  },
  fix: {
    allowPaths: ["components/**", "pages/**", "layouts/**", "app/**"],
    denyPaths: ["**/*.test.*", "**/*.spec.*", "public/**"],
    maxFixesPerRun: 10,
    budgetUsd: 5,
  },
});
```

## `app`

| Field                       | Default        | Description |
| --------------------------- | -------------- | ----------- |
| `framework`                 | `"auto"`       | `auto`, `nuxt`, `next` or `vite` (React on Vite). Others are reserved. |
| `dev.command`               | from adapter   | Starts your dev server. |
| `dev.url`                   | from adapter   | Where it listens. `http` or `https` only. |
| `dev.readyTimeoutSeconds`   | `90`           | How long to wait for the dev server to respond. |
| `build`                     | none           | Your build command, for the build gate. |
| `checks`                    | `[]`           | Commands that must pass with each fix applied, such as typecheck and lint. |
| `commandTimeoutSeconds`     | `600`          | Time limit for each check and build. |

## `targets`

| Field      | Default  | Description |
| ---------- | -------- | ----------- |
| `pages`    | `["/"]`  | Paths on the dev server. Never full URLs, so a config cannot point a scan at a live site. |
| `journeys` | none     | A glob of journey files, relative to the config. |
| `exclude`  | `[]`     | Selectors to leave out of every scan, such as third-party widgets. |

## `scan`

| Field    | Default                                              | Description |
| -------- | ---------------------------------------------------- | ----------- |
| `engine` | `"axe"`                                              | The scan engine. |
| `tags`   | `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` | axe rule tags whose violations are reported and fixed. Other rules still run, to catch regressions. |

## `fix`

| Field                   | Default                                                   | Description |
| ----------------------- | --------------------------------------------------------- | ----------- |
| `allowPaths`            | `app/**`, `pages/**`, `components/**`, `src/**`, `layouts/**` | Globs the model may read and edit. |
| `denyPaths`             | `**/*.test.*`, `**/*.spec.*`, `public/**`                 | Globs it may never touch. Manifests, lockfiles, config and dotfiles are always denied. |
| `maxFixesPerRun`        | `10`                                                      | Groups of findings to work on per run (at most 50). |
| `maxAttemptsPerFinding` | `2`                                                       | Tries per group, including the retry with gate output (1 to 3). |
| `budgetUsd`             | `5`                                                       | Spend cap for the run (at most 100). |
| `visualDiffThreshold`   | `0.02`                                                    | Share of page pixels a fix may change. |
| `ruleTiers`             | `{}`                                                      | Per-rule tier overrides: `auto`, `auto-review`, `suggest` or `report`. |
| `models.fix`            | Claude Fable 5.2                                          | Model for the fix step. |
| `models.triage`         | Claude Haiku 5.5                                          | Model for triage. |
| `models.fallback`       | Claude Sonnet 5.5                                         | Used when the fix model refuses, is overloaded or cannot be reached. |

Globs are relative to the project root, with no leading `/` or `!`, and no character classes. These would otherwise silently match nothing, which for `denyPaths` would fail open.

## Environment variables

| Variable                   | Purpose |
| -------------------------- | ------- |
| `ANTHROPIC_API_KEY`        | Your Anthropic key, for `fix`. |
| `GITHUB_TOKEN`             | For `fix` without `--dry-run`, to open the pull request. |
| `GITHUB_REPOSITORY`        | `owner/name`, for the same. |
| `ARIAMEND_MODEL_FIX`, `ARIAMEND_MODEL_TRIAGE`, `ARIAMEND_MODEL_FALLBACK` | Override the models. |

None of these is ever passed to your dev server, checks or build.
