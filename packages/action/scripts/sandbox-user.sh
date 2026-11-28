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
home="/home/${user}"

# sudo only makes us root; setpriv switches to the user. Runners ship different sudo implementations
# (Ubuntu 26.04 uses sudo-rs) that treat -u and the environment differently. Must match asSandbox() in
# packages/core/src/command.ts.
as_sandbox() {
  sudo -n -- /usr/bin/setpriv --reuid="$user" --regid="$user" --init-groups --no-new-privs -- \
    /usr/bin/env -i PATH=/usr/bin:/bin HOME="$home" "$@"
}

# After the run: stop anything the sandbox left running, remove what it wrote, and make sure the .git
# that later steps (checkout's post step, any git command) will use is still the one checkout made.
if [ "$mode" = "cleanup" ]; then
  id -u "$user" >/dev/null 2>&1 || exit 0
  as_sandbox /bin/sh -c 'kill -9 -1' 2>/dev/null || true
  status=0
  expected="${3:-}"
  if [ -n "$expected" ] && [ "$(stat -c %i "$workspace/.git" 2>/dev/null)" != "$expected" ]; then
    echo "::error::$workspace/.git was replaced during the run. Removing it so no later step runs git in it."
    rm -rf "${workspace:?}/.git"
    exit 1
  fi
  # Later steps run as the runner and may run code from the workspace (a package manager reads .npmrc,
  # .pnpmfile.cjs, package.json). Anything the sandbox created is removed, and tracked files go back to
  # the commit. Ariamend's evidence pack is in the runner's temp folder, so nothing of ours is lost.
  sudo -n find "$workspace" -path "$workspace/.git" -prune -o -user "$user" -print0 |
    sudo -n xargs -0 -r rm -rf --
  git -C "$workspace" checkout -q -- . || status=1
  if [ -n "$(git -C "$workspace" status --porcelain --untracked-files=normal)" ]; then
    echo "::warning::The workspace still differs from the commit after Ariamend's run. Do not run workspace code in later steps."
  fi
  exit "$status"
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

# Each boundary check performs the real operation as the sandbox user, so the kernel answers. `test -r`
# and `test -w` are not used: Ubuntu 26.04's Rust coreutils answers them from the mode bits alone and
# ignores ACLs, which made a writable workspace look read-only.
can_write() {
  as_sandbox /bin/sh -c 'probe="$1/.ariamend-probe-$$" && : >"$probe" && rm -f "$probe"' sh "$1" 2>/dev/null
}
can_read() {
  as_sandbox /bin/cat "$1" >/dev/null 2>&1
}

# Printed when a boundary check fails, so the cause is in the log.
diagnose() {
  echo "::group::Sandbox diagnostics"
  sudo --version 2>&1 | head -1 || true
  id "$user" 2>&1 || true
  as_sandbox /usr/bin/id 2>&1 || true
  namei -l "$workspace" 2>&1 || true
  getfacl -p "$workspace" 2>&1 | head -20 || true
  if can_write "$workspace"; then echo "write probe in the workspace: allowed"; else echo "write probe in the workspace: denied"; fi
  echo "::endgroup::"
}

[ "$(uname -s)" = "Linux" ] || unavailable "a separate user is only set up on Linux runners."
sudo -n true 2>/dev/null || unavailable "the runner has no passwordless sudo."
[ -x /usr/bin/setpriv ] || unavailable "/usr/bin/setpriv (util-linux) is missing."
# Without it, the sandbox could hardlink files it cannot write (node_modules, .git) into folders it can.
[ "$(cat /proc/sys/fs/protected_hardlinks 2>/dev/null)" = "1" ] || unavailable "fs.protected_hardlinks is off."
if ! command -v setfacl >/dev/null 2>&1; then
  sudo -n apt-get install -y -qq acl >/dev/null 2>&1 || unavailable "setfacl is missing and could not be installed."
fi

workspace="$(cd "$workspace" && pwd -P)"
runner="$(id -un)"

if ! id -u "$user" >/dev/null 2>&1; then
  sudo -n useradd --system --create-home --home-dir "$home" --shell /usr/sbin/nologin "$user"
fi
[ "$(getent passwd "$user" | cut -d: -f6)" = "$home" ] || unavailable "user ${user} exists with another home folder."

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

# Check the boundary instead of assuming it. Each check must run as the sandbox user and give the
# expected answer; if the switch itself fails, every check fails closed.
as_sandbox /usr/bin/true || {
  diagnose
  unavailable "commands cannot be run as ${user}."
}
if [ -e "$workspace/.git/config" ] && can_read "$workspace/.git/config"; then
  diagnose
  echo "::error::The sandbox user can still read .git. Not running project commands as it."
  exit 1
fi
can_write "$workspace" || {
  diagnose
  unavailable "the sandbox user cannot write the workspace."
}
if [ -d "$workspace/node_modules" ] && can_write "$workspace/node_modules"; then
  diagnose
  echo "::error::The sandbox user can still write node_modules. Not running project commands as it."
  exit 1
fi

echo "Project commands will run as ${user}."
{
  echo "user=${user}"
  echo "git-inode=$(stat -c %i "$workspace/.git" 2>/dev/null || true)"
} >>"$GITHUB_OUTPUT"
