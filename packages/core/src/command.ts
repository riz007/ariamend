import { type ChildProcess, spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const STOP_GRACE_MS = 5000;
const OUTPUT_TAIL_LINES = 40;

// The customer's commands run code the model may have edited. They never need our keys,
// and they must not be able to write to the files GitHub Actions reads back into later steps.
const WITHHELD_ENV =
  /^(ANTHROPIC_|CLAUDE_|ARIAMEND_|INPUT_|AWS_BEARER_TOKEN_BEDROCK$|(GITHUB|GH)(_ENTERPRISE)?_TOKEN$|ACTIONS_ID_TOKEN|ACTIONS_RUNTIME_TOKEN|GITHUB_(ENV|PATH|OUTPUT|STATE|STEP_SUMMARY)$)/i;

// Withheld from project commands, but not secret: redacting them would only hide useful output.
const NOT_SECRET = new Set(["ARIAMEND_SANDBOX_USER"]);

// Stays in the child's environment, because the project may need it, but never appears in what we keep of the output.
const SENSITIVE_NAME = /TOKEN|SECRET|KEY|PASSWORD|PASSWD|CREDENTIAL|AUTH|DSN/i;

const SECRET_SHAPES = [
  /sk-ant-[\w-]{8,}/g,
  /gh[pousr]_[A-Za-z0-9]{20,}/g,
  /github_pat_\w{20,}/g,
  /AKIA[0-9A-Z]{16}/g,
  /(?<=:\/\/)[^\s/:@]+:[^\s/@]+(?=@)/g,
];

export function scrubbedEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([name]) => !WITHHELD_ENV.test(name)));
}

/** Remove secret values, and anything shaped like a well-known token, from command output. */
export function redactSecrets(text: string, env: NodeJS.ProcessEnv = process.env): string {
  let redacted = text;
  for (const [name, value] of Object.entries(env)) {
    if (value && value.length >= 8 && !NOT_SECRET.has(name) && (WITHHELD_ENV.test(name) || SENSITIVE_NAME.test(name))) {
      redacted = redacted.replaceAll(value, "[redacted]");
    }
  }
  for (const shape of SECRET_SHAPES) redacted = redacted.replace(shape, "[redacted]");
  return redacted;
}

// Withholding variables is not a boundary once project code runs: it could still read our process, our files
// or the runner's. In CI the Action creates a user that can reach only the workspace, and every project
// command runs as that user. See packages/action/scripts/sandbox-user.sh.
const SANDBOX_USER_ENV = "ARIAMEND_SANDBOX_USER";
const USER_NAME = /^[a-z_][a-z0-9_-]{0,31}$/;
// By absolute path: the runner's PATH can include folders the sandbox user writes, such as node_modules/.bin.
const SUDO = "/usr/bin/sudo";

/** The first line the sandboxed shell writes, so we know which process group to stop. */
const GROUP_MARKER = /^ariamend-group (\d+)$/;
const GROUP_SCRIPT = 'printf "ariamend-group %s\\n" "$$" >&2; exec /bin/sh -c "$1"';

/** The user project commands run as, when the Action set one up. Only on Linux, where the Action can create it. */
export function sandboxUser(env: NodeJS.ProcessEnv = process.env, platform = process.platform): string | undefined {
  const user = env[SANDBOX_USER_ENV];
  if (user === undefined || user === "" || platform !== "linux") return undefined;
  if (!USER_NAME.test(user)) throw new Error(`${SANDBOX_USER_ENV} is not a valid user name: ${JSON.stringify(user)}`);
  return user;
}

const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * The argv, after sudo, that runs a program as the sandbox user. sudo only makes us root; setpriv then
 * switches to the user. Runners differ in which sudo they ship (Ubuntu 26.04 uses sudo-rs), and they handle
 * -u, -E and the environment differently, so neither the switch nor the environment is left to sudo.
 * `--no-new-privs` keeps the sandbox from gaining privileges through sudo or any setuid program.
 * `env -i` gives it exactly the scrubbed environment, and its own HOME.
 */
export function asSandbox(user: string, env: NodeJS.ProcessEnv, program: readonly string[]): string[] {
  const pairs = Object.entries(env)
    .filter(([name, value]) => value !== undefined && ENV_NAME.test(name) && name !== "HOME")
    .map(([name, value]) => `${name}=${value}`)
    .sort();
  return [
    "-n",
    "--",
    "/usr/bin/setpriv",
    `--reuid=${user}`,
    `--regid=${user}`,
    "--init-groups",
    "--no-new-privs",
    "--",
    "/usr/bin/env",
    "-i",
    ...pairs,
    `HOME=/home/${user}`,
    ...program,
  ];
}

/**
 * How a project command is started. Sandboxed, it runs as the sandbox user (see asSandbox), and setsid
 * gives it a process group of its own that the sandbox user can stop.
 */
export function invocation(
  command: string,
  user: string | undefined,
  env: NodeJS.ProcessEnv,
): { file: string; args: string[]; shell: boolean } {
  if (user === undefined) return { file: command, args: [], shell: true };
  return {
    file: SUDO,
    args: asSandbox(user, env, ["/usr/bin/setsid", "-w", "/bin/sh", "-c", GROUP_SCRIPT, "ariamend", command]),
    shell: false,
  };
}

interface Sandboxed {
  user: string;
  group?: number;
}
const sandboxed = new WeakMap<ChildProcess, Sandboxed>();

export function spawnShell(command: string, cwd: string): ChildProcess {
  const env = scrubbedEnv();
  const user = sandboxUser();
  const how = invocation(command, user, env);
  const child = spawn(how.file, how.args, {
    cwd,
    env,
    shell: how.shell,
    // Own process group, so stopping it also stops whatever the shell started.
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (user !== undefined) {
    const state: Sandboxed = { user };
    sandboxed.set(child, state);
    let pending = "";
    const watch = (chunk: Buffer) => {
      pending += chunk.toString("utf8");
      // Only the first marker counts: it is written before the project command starts.
      for (const line of pending.split("\n").slice(0, -1)) {
        const match = GROUP_MARKER.exec(line.trim());
        if (match) {
          state.group = Number(match[1]);
          child.stderr?.off("data", watch);
          return;
        }
      }
      if (pending.length > 4096) child.stderr?.off("data", watch);
    };
    child.stderr?.on("data", watch);
  }
  return child;
}

function signalTree(child: ChildProcess, signal: NodeJS.Signals): void {
  if (child.pid === undefined) return;
  const sandbox = sandboxed.get(child);
  if (sandbox?.group !== undefined) {
    // The group belongs to the sandbox user, so only that user can signal it. The shell's own kill is used
    // because minimal images have no kill binary. If that fails, sudo still passes a signal to the shell.
    const pid = child.pid;
    spawn(
      SUDO,
      asSandbox(sandbox.user, {}, [
        "/bin/sh",
        "-c",
        'kill -s "$1" -- "-$2"',
        "ariamend",
        signal.replace(/^SIG/, ""),
        String(sandbox.group),
      ]),
      { stdio: "ignore" },
    )
      .once("error", () => {})
      .once("exit", (code) => {
        if (code === 0) return;
        try {
          process.kill(pid, signal);
        } catch {
          // Already gone.
        }
      });
    return;
  }
  try {
    if (process.platform === "win32") child.kill(signal);
    // Before the group is known, signal sudo, which passes the signal on to the command.
    else if (sandbox) process.kill(child.pid, signal);
    else process.kill(-child.pid, signal);
  } catch {
    // Already gone.
  }
}

/**
 * Kill every process the sandbox user owns. A process that started its own session (a daemon, a double
 * fork) escapes the group kill, and could keep writing to the workspace after its command ended.
 * Only call it when no project command should still be running.
 */
export async function stopSandboxProcesses(user: string | undefined = sandboxUser()): Promise<void> {
  if (user === undefined) return;
  await new Promise<void>((done) => {
    spawn(SUDO, asSandbox(user, {}, ["/bin/sh", "-c", "kill -9 -1"]), { stdio: "ignore" })
      .once("error", () => done())
      .once("exit", () => done());
  });
}

export async function stopProcess(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise<void>((done) => child.once("exit", () => done()));
  signalTree(child, "SIGTERM");
  const graceful = await Promise.race([exited.then(() => true), sleep(STOP_GRACE_MS).then(() => false)]);
  if (!graceful) {
    signalTree(child, "SIGKILL");
    await exited;
  }
}

/** Keeps the last lines of a process's output for error messages. */
export function captureTail(child: ChildProcess, maxLines = OUTPUT_TAIL_LINES): () => string {
  const lines: string[] = [];
  // Chunks can end mid-line. Hold the unfinished part, so a secret split across two chunks is still redacted whole.
  const partial = { stdout: "", stderr: "" };
  const keep = (stream: "stdout" | "stderr") => (chunk: Buffer) => {
    const pieces = (partial[stream] + chunk.toString("utf8")).split("\n");
    partial[stream] = pieces.pop() ?? "";
    lines.push(...pieces.filter((line) => line !== "" && !GROUP_MARKER.test(line.trim())));
    lines.splice(0, Math.max(0, lines.length - maxLines));
  };
  child.stdout?.on("data", keep("stdout"));
  child.stderr?.on("data", keep("stderr"));
  return () => redactSecrets([...lines, partial.stdout, partial.stderr].filter(Boolean).slice(-maxLines).join("\n"));
}

export interface CommandResult {
  command: string;
  exitCode: number | null;
  timedOut: boolean;
  /** Last lines of stdout and stderr, with secrets redacted. */
  output: string;
}

export async function runCommand(command: string, cwd: string, timeoutSeconds: number): Promise<CommandResult> {
  const child = spawnShell(command, cwd);
  const tail = captureTail(child);

  const finished = new Promise<number | null>((done) => {
    child.once("error", () => done(null));
    child.once("exit", (code) => done(code));
  });
  const controller = new AbortController();
  const timeout = sleep(timeoutSeconds * 1000, "timeout" as const, { signal: controller.signal }).catch(() => "done");

  const outcome = await Promise.race([finished, timeout]);
  if (outcome === "timeout") {
    await stopProcess(child);
    return { command, exitCode: null, timedOut: true, output: tail() };
  }
  controller.abort();
  return { command, exitCode: outcome as number | null, timedOut: false, output: tail() };
}
