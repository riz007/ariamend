#!/usr/bin/env bash
# Creates the user that runs the project's commands (dev server, checks, build) in the Action.
#
# Those commands run code from the repository and code the model edited. Withholding our variables from
# them is not enough on its own: as the runner user they could read Ariamend's files, the runner's temp
# folder or credentials on disk. As this user they can reach the workspace and nothing else of ours.
#
# Usage: sandbox-user.sh <auto|true|false> <workspace>
#        sandbox-user.sh cleanup <workspace> <.git inode>   (last step of the Action, always runs)
# Writes `user=<name>` to $GITHUB_OUTPUT when the user is ready. With `auto`, a runner that cannot do this
# (not Linux, no passwordless sudo) gets a warning and the commands run as the runner user, as before.
set -euo pipefail

mode="${1:-auto}"
workspace="${2:?workspace path required}"
user="ariamend-sandbox"

# After the run: stop anything the sandbox left running, and make sure the .git that later steps
# (checkout's post step, any git command) will use is still the one checkout made.
if [ "$mode" = "cleanup" ]; then
  id -u "$user" >/dev/null 2>&1 || exit 0
  sudo -n -u "$user" -- /bin/sh -c 'kill -9 -1' 2>/dev/null || true
  expected="${3:-}"
  if [ -n "$expected" ] && [ "$(stat -c %i "$workspace/.git" 2>/dev/null)" != "$expected" ]; then
    echo "::error::$workspace/.git was replaced during the run. Removing it so no later step runs git in it."
    rm -rf "${workspace:?}/.git"
    exit 1
  fi
  exit 0
fi

case "$mode" in
  auto | true | false) ;;
  *)
    echo "::error::isolate must be auto, true or false, not '${mode}'"
    exit 1
    ;;
esac

if [ "$mode" = "false" ]; then
  echo "::warning::isolate is false: the project's commands run as the runner user."
  exit 0
fi

unavailable() {
  if [ "$mode" = "true" ]; then
    echo "::error::isolate is true, but $1"
    exit 1
  fi
  echo "::warning::The project's commands run as the runner user: $1"
  exit 0
}

[ "$(uname -s)" = "Linux" ] || unavailable "a separate user is only set up on Linux runners."
sudo -n true 2>/dev/null || unavailable "the runner has no passwordless sudo."
if ! command -v setfacl >/dev/null 2>&1; then
  sudo -n apt-get install -y -qq acl >/dev/null 2>&1 || unavailable "setfacl is missing and could not be installed."
fi

workspace="$(cd "$workspace" && pwd -P)"
runner="$(id -un)"

if ! id -u "$user" >/dev/null 2>&1; then
  sudo -n useradd --system --create-home --shell /usr/sbin/nologin "$user"
fi

# Reach the workspace without being able to list what is around it: search (x) only, on each parent
# that does not already allow it.
dir="$workspace"
while [ "$dir" != "/" ]; do
  dir="$(dirname "$dir")"
  if [ "$(stat -c %A "$dir" | cut -c10)" != "x" ]; then
    sudo -n setfacl -m "u:${user}:x" "$dir"
  fi
done

# Read and write the workspace. The default entries cover files created later, by either user, so the
# runner can read the build output and the sandbox can read files Ariamend writes.
sudo -n setfacl -R -m "u:${user}:rwX,d:u:${user}:rwX,d:u:${runner}:rwX" "$workspace"

# Dependencies are read-only: Ariamend loads code from node_modules (the project's TypeScript and Vue
# compiler, lazy imports) while project commands run, and that code must not be one they wrote. Only the
# cache folders dev servers write to stay writable.
while IFS= read -r -d '' modules; do
  sudo -n setfacl -R -m "u:${user}:rX,d:u:${user}:rX" "$modules"
  for cache in .cache .vite .vite-temp; do
    mkdir -p "$modules/$cache"
    sudo -n setfacl -R -m "u:${user}:rwX,d:u:${user}:rwX" "$modules/$cache"
  done
  # Sticky, like /tmp: the sandbox can add files next to node_modules but not rename or delete ours.
  chmod +t "$(dirname "$modules")"
done < <(find "$workspace" -name node_modules -type d -prune -print0)
chmod +t "$workspace"

# .git may hold a token that actions/checkout persisted. The project's commands never need it.
if [ -e "$workspace/.git" ]; then
  sudo -n setfacl -R -x "u:${user}" "$workspace/.git"
  sudo -n setfacl -R -k "$workspace/.git"
  chmod -R o-rwx "$workspace/.git"
fi

# Step scripts land in the runner's temp folder, with any secrets a workflow wrote inline.
if [ -n "${RUNNER_TEMP:-}" ] && [ -d "$RUNNER_TEMP" ]; then
  chmod 700 "$RUNNER_TEMP"
fi

# Check the boundary instead of assuming it.
if sudo -n -u "$user" -- test -r "$workspace/.git/config" 2>/dev/null; then
  echo "::error::The sandbox user can still read .git. Not running project commands as it."
  exit 1
fi
sudo -n -u "$user" -- test -w "$workspace" || unavailable "the sandbox user cannot write the workspace."
if [ -d "$workspace/node_modules" ] && sudo -n -u "$user" -- test -w "$workspace/node_modules" 2>/dev/null; then
  echo "::error::The sandbox user can still write node_modules. Not running project commands as it."
  exit 1
fi

echo "Project commands will run as ${user}."
{
  echo "user=${user}"
  echo "git-inode=$(stat -c %i "$workspace/.git" 2>/dev/null || true)"
} >>"$GITHUB_OUTPUT"
