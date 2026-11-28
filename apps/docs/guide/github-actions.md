# GitHub Actions

The Action runs Ariamend on a schedule, opens or updates one pull request, and uploads the evidence pack.

## Set up

1. Add `ariamend` as a dev dependency, so the Action runs the version your lockfile pins and downloads nothing while the job holds your secrets.
2. Add an `ANTHROPIC_API_KEY` repository secret.
3. Under **Settings → Actions → General**, turn on **Allow GitHub Actions to create and approve pull requests**.
4. Add the workflow below.

```yaml
name: Accessibility debt

on:
  schedule:
    - cron: "0 6 * * 1"
  workflow_dispatch:

permissions:
  contents: write
  pull-requests: write

jobs:
  debt:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      # Ariamend commits through the GitHub API, so the checkout keeps no token on disk.
      - uses: actions/checkout@v5
        with:
          persist-credentials: false
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v5
        with:
          node-version: 24
          cache: pnpm
      - run: pnpm install --frozen-lockfile

      - id: ariamend
        uses: riz007/ariamend@v0
        with:
          anthropic-api-key: ${{ secrets.ANTHROPIC_API_KEY }}
          budget-usd: "5"

      - name: Upload the evidence pack
        if: always() && steps.ariamend.outputs.evidence-path != ''
        uses: actions/upload-artifact@v4
        with:
          name: ariamend-evidence
          path: ${{ steps.ariamend.outputs.evidence-path }}
```

Pin each action to a full commit SHA in production, as [`examples/workflows/accessibility.yml`](https://github.com/riz007/ariamend/blob/main/examples/workflows/accessibility.yml) does.

## Safe triggers only

The Action refuses to run on anything but `schedule`, `workflow_dispatch` or `push`. Pull requests, forks and comments can never trigger a run that holds your API key and write access.

::: danger Never use these triggers
Do not run Ariamend from `pull_request_target`, or from an `issue_comment` workflow that checks out pull request code. Both would run untrusted code with your secrets.
:::

## Isolation

On Linux runners with passwordless sudo, such as GitHub's hosted Ubuntu runners, the Action runs your dev server, checks and build as a separate user that cannot read the API key. See [Isolating your project's code](/security/sandbox).

## Inputs and outputs

See [Action inputs and outputs](/reference/action).
