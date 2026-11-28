import { nextAdapter } from "./next.js";
import { nuxtAdapter } from "./nuxt.js";
import { reactViteAdapter } from "./react-vite.js";
import type { FrameworkAdapter, FrameworkId } from "./types.js";

export * from "./detect.js";
export * from "./next.js";
export * from "./nuxt.js";
export * from "./react-hints.js";
export * from "./react-vite.js";
export * from "./types.js";
export * from "./vue-hints.js";

// Order matters: frameworks before the plain React and Vite setup they are built on.
const ADAPTERS: readonly FrameworkAdapter[] = [nuxtAdapter, nextAdapter, reactViteAdapter];

export function adapterFor(framework: FrameworkId): FrameworkAdapter | undefined {
  return ADAPTERS.find((adapter) => adapter.id === framework);
}

/** The first adapter that recognises the repo, or undefined when the framework is not supported yet. */
export async function detectAdapter(repoRoot: string): Promise<FrameworkAdapter | undefined> {
  for (const adapter of ADAPTERS) {
    if ((await adapter.detect(repoRoot)) !== null) return adapter;
  }
  return undefined;
}
