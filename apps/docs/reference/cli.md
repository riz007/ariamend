# Command line

```text
ariamend scan  [--config path] [--json]
ariamend fix   [--config path] [--finding fingerprint] [--dry-run] [--json]
ariamend install-browser [--with-deps]
```

## `ariamend scan`

Starts the dev server, scans every configured page and journey, stops the server and lists the findings with their tier.

| Flag       | Description |
| ---------- | ----------- |
| `--config` | Path to the config file. Defaults to `ariamend.config.ts` in the current folder. |
| `--json`   | Print a deterministic JSON report. Two scans of the same build are byte-identical. |

Exit codes: `0` the scan completed (findings are a normal result); `2` the config, dev server, browser or a target failed.

## `ariamend fix`

Scans, asks Claude for a fix per group of findings, runs each through the gates, writes the evidence pack, and opens or updates one pull request. Your working tree is left as it was.

Needs `ANTHROPIC_API_KEY`, plus `GITHUB_TOKEN` and `GITHUB_REPOSITORY` unless `--dry-run` is given. Refuses to run on a checkout with uncommitted changes.

| Flag          | Description |
| ------------- | ----------- |
| `--dry-run`   | Print the diffs and gate results, and open nothing. |
| `--finding`   | Work on one finding, by fingerprint (from `scan --json`). Only with `--dry-run`. |
| `--config`    | Path to the config file. |
| `--json`      | Print the run report as JSON. |

Exit codes: `0` the run completed, even if some fixes failed; `1` the run completed but nothing could be fixed; `2` config, environment, scan or engine failure.

## `ariamend install-browser`

Installs the Chromium build this version of Ariamend expects. `--with-deps` also installs the system libraries it needs, for Linux CI.

## `ariamend action`

Runs as the GitHub Action. The Action calls it; you do not need to.
