# Action inputs and outputs

```yaml
- id: ariamend
  uses: riz007/ariamend@v0
  with:
    anthropic-api-key: ${{ secrets.ANTHROPIC_API_KEY }}
```

The Action runs the copy of `ariamend` your project installed, so add it as a dev dependency and install dependencies before this step.

## Inputs

| Input               | Default              | Description |
| ------------------- | -------------------- | ----------- |
| `anthropic-api-key` | required             | Your Anthropic API key. |
| `config`            | `ariamend.config.ts` | Config path, relative to the repository root. |
| `working-directory` | `.`                  | Folder whose `node_modules` has `ariamend` installed. |
| `github-token`      | the job's `github.token` | Token for the GitHub API. |
| `max-fixes`         | from config          | Overrides `fix.maxFixesPerRun`. |
| `budget-usd`        | from config          | Overrides `fix.budgetUsd`. |
| `isolate`           | `auto`               | Run project commands as a separate user: `auto`, `true` or `false`. See [Isolating your project's code](/security/sandbox). |
| `mode`              | `debt`               | `debt` for scheduled or manual runs. `pr` is not available yet. |
| `license-key`       | none                 | Reserved. |

## Outputs

| Output            | Description |
| ----------------- | ----------- |
| `fixes-accepted`  | Fixes that passed every gate. |
| `fixes-rejected`  | Fixes dropped because a gate failed. |
| `fixes-suggested` | Proposals listed in the evidence pack and not applied. |
| `cost-usd`        | Model cost of the run. |
| `pr-url`          | The pull request that was opened or updated. |
| `evidence-path`   | Folder holding the evidence pack. Upload it as an artifact. |

## Requirements

- An `ANTHROPIC_API_KEY` repository secret.
- **Allow GitHub Actions to create and approve pull requests**, under Settings, Actions, General.
- Job permissions `contents: write` and `pull-requests: write`.
- A `schedule`, `workflow_dispatch` or `push` trigger. Any other event is refused.
