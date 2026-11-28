# Changelog

## Unreleased

- A React on Vite fixture storefront with the same ten seeded violations, fixture tests and ten eval cases. First run: 10 of 10 pass (`evals/results/2026-11-28-claude-fable-5-2-react.json`). No change to the published package.

## 0.2.0 (2026-11-28)

Next.js and React on Vite join Nuxt. Upgrading from 0.1.0 needs no config change. If you use the Action, read the `isolate` input below: it is on by default where the runner allows it, and the evidence pack moves to the runner's temp folder when it is. Keep using the `evidence-path` output rather than a fixed `.ariamend/` path.

Eval results on the fixture storefronts (`evals/results/2026-11-28-*`): 10 of 10 Next.js cases and 10 of 10 Nuxt cases pass, with no regressions, at about $0.15 per accepted fix.

- `ariamend --version`. The package now includes its licence file.

- **Next.js and React.** New adapters for Next.js (App Router) and React on Vite. Source hints come from React's dev-only component owners, matched to the components declared in your source. A Next.js 16 fixture storefront has the same ten seeded violations as the Nuxt one, with ten eval cases.
- The safety gate reads `.tsx` and `.jsx` files with your project's own TypeScript. Only JSX can change; any change to code outside it (imports, hooks, handlers, types) is rejected, and so is new code in braces.
- The rescan fails a fix when the fixed element is gone, no longer visible, inside `aria-hidden` or `inert`, or when its finding moves to axe's "needs review" results.
- Every axe rule now runs. Violations outside the configured tags are not reported, but a fix that causes one is rejected as a regression.
- The visual gate also compares each fixed element on its own, so a small visible change no longer hides inside a whole-page ratio.
- The fallback model is used when the primary one is overloaded or unreachable, not only when it refuses.
- The safety gate rejects generic names ("button", "link", "icon"), a `value` on anything but a button-type input, a positive `tabindex`, and names that leave out the visible text. Visible text is now read from the whole control, including child elements, and a name is flagged for review when part of that text comes from code.
- Files are read by opening them once without following links, and checked to be inside the project through the open handle. Every tool result is stripped of secrets before it reaches the model.
- In the Action, a file that no longer matches the checked-out commit when Ariamend first edits it is refused, so nothing a project command wrote during the run can travel with a fix.
- In JSX, HTML entities are decoded before any check, and new text or values that contain one are rejected. Props cannot move past a `{...spread}`, and an element with a spread cannot gain a fixed `type`, `name`, `id` or similar attribute it may already set.
- The rescan no longer fails a fix because the element's selector stopped matching (a new `<label>` shifts `:nth-child`). Each fixed element is compared on the area both crops share, so a one-pixel rounding change is not counted as a visual change.
- Tiers: `aria-valid-attr-value`, `aria-hidden-focus` and `frame-title` are `auto-review`; `nested-interactive` and `duplicate-id-aria` are `suggest`.
- `pnpm evals` runs only the fix groups the selected cases need.
- **The Action runs your project's commands as a separate user** on Linux runners with passwordless sudo. That user, `ariamend-sandbox`, cannot read `.git`, the runner's temp folder or Ariamend's process, and cannot change `node_modules`. The switch to that user is made with `setpriv`, so it works with any `sudo` (Ubuntu 26.04 ships sudo-rs), and the user runs with `no_new_privs`. Every process it started is stopped when the run ends, and everything it created is removed. When it is in use, the evidence pack is written under the runner's temp folder (the `evidence-path` output says where). New input `isolate`: `auto` (default) warns and carries on where it cannot be set up, `true` fails instead, `false` turns it off. A CI job checks the boundary on a real runner.

## 0.1.0 (2026-11-15)

First release. Nuxt and Vue projects; Next.js is next. Early: expect rough edges, and review every pull request it opens.

- **Renamed from AltShift to Ariamend.** The package is `ariamend`, the config file `ariamend.config.ts`, environment variables `ARIAMEND_*`, the evidence folder `.ariamend/` and branches `ariamend/debt-*`.
- One public package, `ariamend`: the command line plus `defineConfig` and `defineJourney`. Everything else is bundled into it.
- The GitHub Action runs the project's installed `ariamend` (add it as a dev dependency). New input `working-directory`. New command `ariamend install-browser`.

- `ariamend scan`: starts the dev server, scans page targets and journeys with axe-core in Chromium, and prints findings with their fix tier, or a deterministic JSON report with `--json`.
- Config moved to the `app`, `targets`, `scan` and `fix` shape. `journeys`, `minImpact`, `rules`, `exclude`, `baseline`, `fix.delivery` and `fix.maxFindingsPerRun` are gone (`fix.maxFixesPerRun` replaces the last one).
- Findings carry a versioned SHA-256 fingerprint built from a normalized selector, so the same element matches across scans.
- Nuxt 4 fixture storefront with seeded violations, and `pnpm test:fixtures`.
- Nuxt adapter: framework detection, prompt notes, and source hints read from Vue's dev-only component metadata.
- Fix engine building blocks, with no model involved yet: a path guard, the eight agent tools, the six gates (scope, safety, checks, rescan, visual, build), a workspace that applies and reverts fixes, and deterministic triage.
- Commands Ariamend runs for the project (dev server, checks, build) no longer receive API keys or tokens in their environment.
- `ariamend fix --dry-run`: scans, groups findings by component, asks Claude for a fix per group, runs each through scope, safety, checks, rescan and visual gates, runs the build gate on everything kept, prints diffs and gate results, and restores the working tree. `--finding` limits it to one finding.
- The safety gate allows only changes to a Vue component's `<template>`, from an allowlist of tags, attributes and simple bindings. `html-has-lang`, `html-lang-valid` and `document-title` moved from the `auto` tier to `suggest`.
- Cost is metered per call from published prices and capped by `fix.budgetUsd`. A model with no price stops the run before it starts.
- `pnpm evals` and ten eval cases for the Nuxt fixture. First results are in `evals/results/`.
- `.gitignore` now covers every `.env*` file except `.env.example`.
- The repo is MIT licensed.
- Repo scaffold: spec, agent instructions, workspace tooling, core and fix type contracts.
