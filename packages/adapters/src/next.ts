import { readDependencies } from "./package-json.js";
import { collectReactHints } from "./react-hints.js";
import type { FrameworkAdapter } from "./types.js";

export const REACT_PROMPT_NOTES = `- Edit only JSX: the markup a component returns. Changes to imports, hooks, handlers, types or anything
  outside JSX are rejected. If the fix needs new code (a new state, useId(), a handler), call give_up and
  say what a person should add.
- React attribute names: className, htmlFor, tabIndex. ARIA and data attributes keep their dashes:
  aria-label, aria-labelledby. aria-* values may be strings or expressions: aria-pressed={saved}.
- State attributes (aria-checked, aria-expanded, aria-pressed, aria-selected) must be bound to state the
  component already has: aria-checked={giftWrap}. Never a fixed value.
- A new expression in braces may only read a value the component already uses, choose between two strings,
  or be a template string whose placeholders read values: aria-label={\`Save \${product.name} to wishlist\`}.
- Props on a component (<Button aria-label="...">) only work if that component passes them to its element.
  Read the component first. If it passes them through with a spread ({...props}), edit the call site. If
  it does not pass them, add the name inside the component's own JSX, or call give_up when that needs code.
- Do not assume a visually-hidden or sr-only class exists. Search the project CSS first.
- Keep the file's existing formatting, quote style and attribute order.`;

const NEXT_NOTES = `This is a Next.js project with React components.

- Internal navigation uses <Link href="..."> from next/link. Keep it. Do not replace it with <a>.
  aria-label on <Link> reaches the <a> it renders.
- <Image> from next/image needs alt: a description, or alt="" only for an image that is purely
  decorative. If unsure, describe it.
- Files with "use client" at the top are client components. Do not add or remove that line.
${REACT_PROMPT_NOTES}`;

export const nextAdapter: FrameworkAdapter = {
  id: "next",
  displayName: "Next.js",
  defaults: {
    devCommand: "next dev",
    buildCommand: "next build",
    url: "http://localhost:3000",
    sourceGlobs: ["app/**", "src/**", "components/**", "pages/**"],
    templateExtensions: [".tsx", ".jsx"],
  },
  promptNotes: NEXT_NOTES,

  async detect(repoRoot) {
    const deps = await readDependencies(repoRoot);
    const version = deps?.next;
    if (version === undefined) return null;
    return { framework: "next", confidence: "high", evidence: [`next@${version} in package.json`] };
  },

  collectSourceHints: collectReactHints,
};
