# Evidence pack

Every run writes an evidence pack: a record a reviewer, or an agency's client, can read to see what was fixed and how each fix was checked.

## Where it goes

- Locally, `.ariamend/` next to your config.
- In the Action with isolation on, the runner's temp folder, out of reach of your project's code. The `evidence-path` output always says where.

## What it contains

| File                     | Contents |
| ------------------------ | -------- |
| `ariamend-evidence.md`   | What was fixed, what was only proposed, what could not be fixed and why. A table of gate results and a diff for every change. |
| `ariamend-evidence.json` | The same, for tooling. Schema version 1. |
| `screenshots/`           | Before and after images of every page a fix touched. |

The pull request body carries the summary table. The full pack is attached to the workflow run as an artifact.

## For each fix

- the findings it cleared, with rule, page or journey checkpoint and WCAG criteria;
- the diff;
- every gate's result and detail;
- anything flagged for review, such as "Draft: please review. New aria-label: …";
- attempts and cost.

## For each fix that failed

- the gate that stopped it, and why;
- or the model's `give_up` reason, saying what a person needs to do.

## For each proposal

Rules in the `suggest` tier, such as contrast, get a proposed diff that was never applied.

## The statement it always carries

> These automated findings were fixed on the tested pages and states. Automated tools find only part of WCAG issues, so manual testing is still needed.

Output is deterministic: lists are sorted, so two runs with the same result produce the same pack.
