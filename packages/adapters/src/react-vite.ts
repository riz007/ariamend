import { REACT_PROMPT_NOTES } from "./next.js";
import { readDependencies } from "./package-json.js";
import { collectReactHints } from "./react-hints.js";
import type { FrameworkAdapter } from "./types.js";

// Frameworks built on React and Vite that need their own adapter. A plain React app with Vite, with or
// without react-router as a library, is handled here.
const FRAMEWORKS = [
  "next",
  "nuxt",
  "@react-router/dev",
  "@remix-run/dev",
  "@shopify/hydrogen",
  "astro",
  "@sveltejs/kit",
];

const NOTES = `This is a React project built with Vite.

${REACT_PROMPT_NOTES}`;

export const reactViteAdapter: FrameworkAdapter = {
  id: "vite",
  displayName: "React (Vite)",
  defaults: {
    devCommand: "vite",
    buildCommand: "vite build",
    url: "http://localhost:5173",
    sourceGlobs: ["src/**"],
    templateExtensions: [".tsx", ".jsx"],
  },
  promptNotes: NOTES,

  async detect(repoRoot) {
    const deps = await readDependencies(repoRoot);
    if (!deps?.react || !deps["react-dom"] || !deps.vite) return null;
    if (FRAMEWORKS.some((name) => deps[name] !== undefined)) return null;
    return {
      framework: "vite",
      confidence: "high",
      evidence: [`react@${deps.react} and vite@${deps.vite} in package.json`],
    };
  },

  collectSourceHints: collectReactHints,
};
