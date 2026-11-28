import { readdir, stat } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { readInside } from "@ariamend/core";
import type { Page } from "playwright";
import type { SourceHint } from "./types.js";

// React 19 dropped the source locations older tools read (_debugSource). What remains in development
// builds is the owner chain: each element's fiber records the component that rendered it, whether that
// is a client component (a fiber) or a server component (an info object with a name). Stack traces exist
// too, but point into bundled chunks and would need source maps. So hints come from the owner names,
// matched against where those components are defined in the project's own source.
// Checked on Next.js 16.4 with React 19.3, Turbopack and server components.

const MAX_OWNERS = 8;
const MAX_HINTS = 3;
const CONFIDENCE = [0.85, 0.55, 0.35];
const MAX_FILES = 5000;
const MAX_FILE_BYTES = 200 * 1024;
const SOURCE_FILE = /\.(?:tsx|jsx|ts|js|mts|mjs)$/;
const SKIP_DIRS = new Set(["node_modules", "dist", "build", "out", "coverage", "public"]);
// Component names start with a capital letter. Anything else from the page is ignored.
const COMPONENT_NAME = /^[A-Z][\w$]{0,79}$/;

/** Names of the components that own an element, nearest first, read from React's development fibers. */
export async function readReactOwners(page: Page, selector: string): Promise<string[]> {
  try {
    const names = await page.evaluate(
      ([query, limit]) => {
        interface Owner {
          type?: unknown;
          name?: unknown;
          _debugOwner?: Owner | null;
          owner?: Owner | null;
        }
        const element = document.querySelector(query);
        if (!element) return [];
        const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$"));
        if (!key) return [];
        const fiber = (element as unknown as Record<string, Owner>)[key];
        const found: string[] = [];
        let owner = fiber?._debugOwner ?? null;
        for (let hops = 0; owner && hops < limit; hops++) {
          const type = owner.type as { displayName?: unknown; name?: unknown; render?: { name?: unknown } } | undefined;
          // Client components are fibers with a function type; server components are plain info objects.
          const name =
            typeof owner.type === "function"
              ? (type?.displayName ?? type?.name)
              : typeof owner.type === "object" && owner.type
                ? (type?.displayName ?? type?.render?.name)
                : owner.name;
          if (typeof name === "string" && !found.includes(name)) found.push(name);
          owner = owner._debugOwner ?? owner.owner ?? null;
        }
        return found;
      },
      [selector, MAX_OWNERS] as const,
    );
    return names.filter((name) => COMPONENT_NAME.test(name));
  } catch {
    // Selectors that cross frames or shadow roots are not valid for querySelector.
    return [];
  }
}

const DECLARATIONS = [/\b(?:function|class)\s+([A-Z][\w$]*)/g, /\b(?:const|let|var)\s+([A-Z][\w$]*)\s*(?::[^=;]+)?=/g];

/** Where each capitalised name is declared, across the project's own source files. */
export async function indexComponents(repoRoot: string): Promise<Map<string, string[]>> {
  const index = new Map<string, string[]>();
  const pending = [repoRoot];
  let seen = 0;
  while (pending.length > 0 && seen < MAX_FILES) {
    const dir = pending.pop() as string;
    let entries: import("node:fs").Dirent[];
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.name.startsWith(".") || SKIP_DIRS.has(entry.name)) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) pending.push(path);
      else if (entry.isFile() && SOURCE_FILE.test(entry.name) && !/\.(?:test|spec|d)\./.test(entry.name)) {
        seen++;
        if ((await stat(path)).size > MAX_FILE_BYTES) continue;
        const source = await readInside(path, repoRoot).catch(() => "");
        const file = relative(repoRoot, path).split(sep).join("/");
        for (const pattern of DECLARATIONS) {
          for (const match of source.matchAll(pattern)) {
            const name = match[1] as string;
            const files = index.get(name) ?? [];
            if (!files.includes(file)) files.push(file);
            index.set(name, files);
          }
        }
      }
    }
  }
  for (const files of index.values()) files.sort();
  return index;
}

/**
 * Hints from owner names, nearest owner first. Owners defined outside the project (Next's Link, a UI
 * library) have no entry in the index and are skipped, so the chain reaches the project's own component.
 */
export function toReactHints(owners: readonly string[], index: ReadonlyMap<string, readonly string[]>): SourceHint[] {
  const hints: SourceHint[] = [];
  for (const name of owners) {
    const files = index.get(name);
    if (!files || files.length === 0) continue;
    const confidence = CONFIDENCE[hints.length] ?? 0.35;
    // The same name declared in several files is ambiguous: offer each, with less confidence.
    for (const file of files.slice(0, MAX_HINTS)) {
      if (hints.some((hint) => hint.file === file)) continue;
      hints.push({
        file,
        component: name,
        origin: "react-owner-name",
        confidence: files.length === 1 ? confidence : confidence / 2,
      });
    }
    if (hints.length >= MAX_HINTS) break;
  }
  return hints.slice(0, MAX_HINTS);
}

const indexes = new Map<string, Promise<Map<string, string[]>>>();

/** Source hints for a React element. The component index is built once per project and reused. */
export async function collectReactHints(page: Page, selector: string, repoRoot: string): Promise<SourceHint[]> {
  const owners = await readReactOwners(page, selector);
  if (owners.length === 0) return [];
  let index = indexes.get(repoRoot);
  if (!index) {
    index = indexComponents(repoRoot);
    indexes.set(repoRoot, index);
  }
  return toReactHints(owners, await index);
}
