# Security model

Ariamend runs with write access to your repository and an API key, reads content that anyone could have written, and runs your project's code. This page says what it protects against and what it does not.

## Trust boundaries

```mermaid
flowchart LR
    subgraph CI["Your CI runner"]
        direction TB
        R[(Your repo)]
        T["Read-only tools<br/>inside allowed paths"]
        ST["Staged edits<br/>exact-match replacements"]
        G["Gates<br/>plain code"]
        P["Your dev server,<br/>checks and build<br/>(separate user on Linux)"]
        R --> T
        ST --> G
        G --> P
    end
    M["Claude<br/>(your API key)"]
    T -- "code snippets,<br/>page context" --> M
    M -- "proposed edits" --> ST
    G -- "only what passed" --> PR([Pull request])
    X["Shell, network,<br/>package installs,<br/>direct file writes"]
    M -. "no access" .-> X
```

Untrusted, always:

- **page content** from your dev server, including product data and anything a CMS serves;
- **repository content**, including comments and strings in source files;
- **SARIF files** imported from other tools (when supported, every imported finding is rescanned by Ariamend's own engine first);
- **model output**.

## What it protects against

### The model doing something it should not

- The model works only through [eight tools](/guide/how-it-works#_4-propose): list, read, search, read a finding, read design tokens, stage an edit, finish, give up.
- It never gets a shell, network access, package installs or direct file writes.
- Every tool call's arguments are validated. Reads stay inside the allowed paths, and `.env` files, denied paths and files over 200 KB are never returned.
- Every tool result is stripped of anything shaped like a secret before the model sees it.

### A fix that looks right but is not

- Six [gates](/accessibility/gates) written in plain code decide whether a change ships. No model is asked.
- Only markup may change. New code, handlers, links and URLs are rejected.
- A fix that hides an element, removes it or makes it unreachable fails the rescan, however it was spelled.

### Keys leaking into your project's code

- Your dev server, checks and build run without `ANTHROPIC_*`, `ARIAMEND_*`, GitHub tokens, or the files GitHub Actions uses to pass state between steps.
- Their output is redacted before it reaches logs, the model or the evidence pack.
- In the Action on Linux, they also run as a [separate user](./sandbox) that cannot read Ariamend's process or the runner's files.

### Changes to your default branch

- Ariamend commits through the GitHub API to a branch named `ariamend/debt-…`. It never pushes to the default branch, never force-pushes and never merges.
- It only adds to a pull request that its own identity opened, where every commit has its identity as author and carries GitHub's verified signature.
- It refuses to deliver unless the checkout was clean and is still the head of the default branch.
- Whole files are delivered, and each one must match the checked-out commit before Ariamend edits it, so nothing else written during the run can ride along.

### Running on untrusted code

The Action refuses to run on anything but `schedule`, `workflow_dispatch` or `push`. Pull requests, forks and comments can never start a run that holds your key and write access.

### Prompt injection

See [Prompt injection](./prompt-injection).

## What it does not prevent

- **Your project's own code runs** during the checks, rescan and build gates. Outside the Linux sandbox, it runs with the CI job's permissions. Check out with `persist-credentials: false` and give the job only `contents: write` and `pull-requests: write`.
- **Code and page snippets are sent to the Anthropic API** under your key and Anthropic's commercial terms.
- **Automated checks cannot prove a fix is right.** Every pull request needs a person to review it.

## No telemetry

Ariamend sends nothing anywhere except model calls to the Anthropic API with your key, and pull request calls to GitHub with your token.

## Reporting a vulnerability

Report security issues privately, as described in [SECURITY.md](https://github.com/riz007/ariamend/blob/main/SECURITY.md).
