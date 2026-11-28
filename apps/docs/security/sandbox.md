# Isolating your project's code

To prove a fix, Ariamend has to run your project: the dev server for the rescan, your checks, your build. That code comes from your repository and its dependencies, and the model just edited some of it. Withholding environment variables is not enough on its own: running as the same user, that code could read Ariamend's process, the runner's temporary files or credentials on disk.

So in the GitHub Action, on Linux runners with passwordless sudo (GitHub's hosted Ubuntu runners), Ariamend runs every project command as a separate user, `ariamend-sandbox`.

## What the sandbox user can and cannot do

| | |
| --- | --- |
| Read and write the workspace | Yes, except as below |
| Read `.git` (where checkout may keep a token) | No |
| Change `node_modules` | No, apart from the `.cache`, `.vite` and `.vite-temp` folders dev servers write to |
| Rename `.git` or `node_modules` | No |
| Read the runner's temp folder, or the evidence pack written there | No |
| Read Ariamend's process environment, which holds the API key | No |
| Gain privileges through `sudo` or a setuid program | No (`no_new_privs`) |
| Reach the network | Yes |
| Read files on the machine that any user can read | Yes |

## How it works

1. A setup step creates the user and grants it the workspace through ACLs, with search-only access to the folders above it.
2. It removes the user's access to `.git`, makes `node_modules` read-only, sets the sticky bit on the workspace and project folders so the user cannot rename what it does not own, and locks the runner's temp folder.
3. It **checks** the boundary: the sandbox user must not be able to read `.git` or write `node_modules`. If a check fails, the step prints diagnostics and stops.
4. During the run, every project command starts through `sudo` and `setpriv`, with exactly the scrubbed environment and its own home folder, in its own process group.
5. While commands run, Ariamend reads files by opening them once, without following links, and checks through the open handle that each one is inside the project. Each file must still match the checked-out commit when Ariamend first edits it.
6. When the run ends, a final step that always runs kills every process the sandbox user owns, removes everything it created, resets tracked files to the commit, and checks that `.git` was not replaced.

## Settings

The `isolate` input controls it:

| Value            | Behaviour                                                                            |
| ---------------- | ------------------------------------------------------------------------------------ |
| `auto` (default) | Isolate where possible. Elsewhere, warn and run project commands as the runner user. |
| `true`           | Isolate, or fail the job.                                                            |
| `false`          | Never isolate.                                                                       |

```yaml
- uses: riz007/ariamend@v0
  with:
    anthropic-api-key: ${{ secrets.ANTHROPIC_API_KEY }}
    isolate: true
```

## Where it does not apply

macOS and Windows runners, runners without passwordless sudo, `isolate: false` and local runs all run project commands as your own user. Code that ran before Ariamend, such as install scripts during `pnpm install`, ran as the runner and is not contained.

In every case, check out with `persist-credentials: false` and give the job only the permissions it needs.
