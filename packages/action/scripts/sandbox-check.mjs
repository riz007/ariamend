// Checks the sandbox boundary on a real runner, after sandbox-user.sh has run. CI only; no model, no key.
// Usage: ARIAMEND_SANDBOX_USER=ariamend-sandbox node sandbox-check.mjs <workspace> <private file> <build command>...
import { readdirSync, readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { runCommand, startDevServer, stopSandboxProcesses } from "../../core/dist/index.js";

const [workspace, privateFile, ...buildCommands] = process.argv.slice(2);
if (!workspace || !privateFile || buildCommands.length === 0)
  throw new Error("usage: sandbox-check.mjs <workspace> <private file> <build command>");
const user = process.env.ARIAMEND_SANDBOX_USER;
if (!user) throw new Error("ARIAMEND_SANDBOX_USER is not set: sandbox-user.sh did not set up the user");
process.env.ANTHROPIC_API_KEY = "sk-ant-sandbox-check-not-a-real-key";

const uid = /^[^:]+:[^:]*:(\d+):/m.exec(
  readFileSync("/etc/passwd", "utf8")
    .split("\n")
    .find((line) => line.startsWith(`${user}:`)) ?? "",
)?.[1];
const owned = () =>
  readdirSync("/proc").filter((pid) => {
    if (!/^\d+$/.test(pid)) return false;
    try {
      return /^Uid:\s+(\d+)/m.exec(readFileSync(`/proc/${pid}/status`, "utf8"))?.[1] === uid;
    } catch {
      return false;
    }
  });

let failed = false;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
  if (!ok) failed = true;
};

const probe = await runCommand(
  [
    "id -un",
    'echo "home=$HOME"',
    `cat '${privateFile}' >/dev/null 2>&1 && echo private-readable || echo private-denied`,
    "cat .git/config >/dev/null 2>&1 && echo git-readable || echo git-denied",
    `tr '\\0' '\\n' < /proc/${process.pid}/environ >/dev/null 2>&1 && echo environ-readable || echo environ-denied`,
    // biome-ignore lint/suspicious/noTemplateCurlyInString: shell syntax, read by the sandboxed shell
    'echo "key=${ANTHROPIC_API_KEY:-}"',
    "touch .sandbox-check && rm .sandbox-check && echo workspace-writable",
    "touch node_modules/.sandbox-check 2>/dev/null && echo modules-writable || echo modules-readonly",
    "mv node_modules node_modules.moved 2>/dev/null && echo modules-moved || echo modules-kept",
    "mv .git .git.moved 2>/dev/null && echo git-moved || echo git-kept",
    "ls /home/runner >/dev/null 2>&1 && echo info-home-listable || echo info-home-closed",
    "node -v",
  ].join("; "),
  workspace,
  60,
);
const out = probe.output;
console.log(out.replace(/^/gm, "  | "));
check("runs as the sandbox user", new RegExp(`^${user}$`, "m").test(out));
check("HOME belongs to the sandbox user", !out.includes("home=/home/runner"));
check("cannot read a private runner file", out.includes("private-denied"));
check("cannot read .git (checkout credentials)", out.includes("git-denied"));
check("cannot read Ariamend's environment", out.includes("environ-denied"));
check("gets no API key", /^key=$/m.test(out));
check("can write the workspace", out.includes("workspace-writable"));
check("finds node", /^v\d+/m.test(out));
check("cannot write node_modules", out.includes("modules-readonly"));
check("cannot rename node_modules", out.includes("modules-kept"));
check("cannot rename .git", out.includes("git-kept"));

for (const command of buildCommands) {
  const build = await runCommand(command, workspace, 600);
  check(`builds as the sandbox user: ${command}`, build.exitCode === 0, build.exitCode === 0 ? "" : build.output);
}

const slow = await runCommand("sleep 120 & sleep 120 & wait", workspace, 2);
await sleep(1000);
check("a timed-out command is stopped with its children", slow.timedOut && owned().length === 0, owned().join(","));

const server = await startDevServer({
  command: `node -e "require('http').createServer((q,r)=>r.end('ok')).listen(4599)" & sleep 600`,
  url: "http://127.0.0.1:4599/",
  readyTimeoutSeconds: 30,
  cwd: workspace,
});
check("a dev server starts", server.ok, server.ok ? "" : server.error.message);
if (server.ok) {
  await server.value.stop();
  await sleep(1000);
  check("stopping the dev server stops its whole tree", owned().length === 0, owned().join(","));
}

// A daemon in its own session escapes the group kill. stopSandboxProcesses must still end it.
await runCommand("setsid sleep 300 </dev/null >/dev/null 2>&1 &", workspace, 10);
await sleep(500);
check("an escaped daemon is running before cleanup", owned().length > 0);
await stopSandboxProcesses(user);
await sleep(500);
check("stopSandboxProcesses ends it", owned().length === 0, owned().join(","));

if (failed) process.exit(1);
