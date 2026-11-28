# How it works

A run has six stages. Only one of them uses a large model.

```mermaid
flowchart LR
    A([Schedule or<br/>manual run]) --> B[Scan pages and<br/>journeys in a dev build]
    B --> C[Triage<br/>group by component,<br/>skip what needs a person]
    C --> D[Localize<br/>find the source file]
    D --> E[Propose<br/>smallest change]
    E --> F{Gates}
    F -- pass --> G[Keep the fix]
    F -- fail --> H[Retry with<br/>the gate output]
    H --> F
    H -. fails again .-> I[Could not fix:<br/>reported, not delivered]
    G --> J[Build gate on<br/>all kept fixes]
    J --> K([One pull request<br/>+ evidence pack])
```

## 1. Scan

Ariamend starts your dev server and opens each configured page and journey checkpoint in Chromium. It runs every axe-core rule once:

- **Findings** are violations of rules within your configured WCAG tags. These are reported and fixed.
- **Other violations** (best-practice rules) are never reported, but a fix that causes one is rejected as a regression.
- **Incomplete results** are ones axe could not decide. A fix that turns a finding into one of these is rejected: the finding moved out of sight, it was not fixed.

Each finding gets a versioned fingerprint built from the rule, the page or journey checkpoint, and a normalized selector, so the same element matches across scans.

## 2. Triage

Deterministic code groups findings that come from the same component, so one edit can clear many (four product cards share one wishlist button). It skips findings in the `report` tier and findings an open Ariamend pull request already covers, then orders groups by impact.

## 3. Localize

The framework adapter maps a failing element back to the source file that renders it, using metadata the dev build exposes:

- **Vue and Nuxt:** the component file recorded on each element in development.
- **React and Next.js:** the component owner chain React keeps in development, matched by name to components declared in your source.

These become **source hints** with a confidence score. The model sees them, but can also search.

## 4. Propose

Claude gets the finding, the failing HTML, the source hints and a short set of framework notes. It works only through these tools:

| Tool                | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| `list_files`        | List project files that match a glob                            |
| `read_file`         | Read one allowed file                                           |
| `search`            | Search project files with a regular expression                  |
| `get_finding`       | Read a finding: the rule, the failing element's HTML, the hints |
| `get_design_tokens` | Read the colour and spacing tokens in the project's styles      |
| `propose_edit`      | Stage an exact-match replacement in one file                    |
| `finish`            | Submit the staged edits                                         |
| `give_up`           | Stop, and say what a person needs to do                         |

Reads are limited to the allowed paths, and `.env` files, denied paths and large files are never returned. There is no shell, no network, no package installs and no direct file writes. A staged edit only touches disk when Ariamend applies it for the gates.

## 5. Gate

Every proposed change runs through six gates in order. The first failure stops it, and the model gets one more try with the gate's output. See [The gates](/accessibility/gates).

## 6. Deliver

Fixes that passed are committed through the GitHub API to a branch named `ariamend/debt-…`, and one pull request is opened, or the open one updated. The pull request body carries a summary, and the full [evidence pack](/reference/evidence-pack) is written next to it.

Ariamend never pushes to your default branch, never force-pushes and never merges. It only adds to a pull request its own identity opened and committed to.

## Models and cost

| Step     | Default model     | Override                                           |
| -------- | ----------------- | -------------------------------------------------- |
| Fix      | Claude Fable 5.2  | `fix.models.fix` or `ARIAMEND_MODEL_FIX`           |
| Triage   | Claude Haiku 5.5  | `fix.models.triage` or `ARIAMEND_MODEL_TRIAGE`     |
| Fallback | Claude Sonnet 5.5 | `fix.models.fallback` or `ARIAMEND_MODEL_FALLBACK` |

The fallback model takes over when the main one refuses, is overloaded or cannot be reached. Every call is metered from published prices and capped by `fix.budgetUsd` (default $5). A model with no known price stops the run before it starts.
