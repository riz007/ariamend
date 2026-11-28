import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { detectAdapter } from "./index.js";
import { nextAdapter } from "./next.js";
import { indexComponents, toReactHints } from "./react-hints.js";
import { reactViteAdapter } from "./react-vite.js";

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "ariamend-react-"));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

async function files(entries: Record<string, string>) {
  for (const [path, content] of Object.entries(entries)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), content);
  }
}
const pkg = (deps: Record<string, string>) => files({ "package.json": JSON.stringify({ dependencies: deps }) });

describe("indexComponents", () => {
  it("finds function, arrow, class and default-exported components in the project's own source", async () => {
    await files({
      "components/ProductCard.tsx": "export function ProductCard() { return null; }",
      "components/Promo.tsx": "export const PromoBanner = () => null;\nconst Inner: Comp = () => null;",
      "app/products/[slug]/page.tsx": "export default async function ProductPage() {}",
      "src/Legacy.jsx": "export class Legacy extends React.Component {}",
      "node_modules/next/link.js": "function LinkComponent() {}",
      ".next/server/chunk.js": "function ProductCard() {}",
      "components/ProductCard.test.tsx": "function ProductCard() {}",
      "public/vendor.js": "function Widget() {}",
    });

    const index = await indexComponents(dir);

    expect(index.get("ProductCard")).toEqual(["components/ProductCard.tsx"]);
    expect(index.get("PromoBanner")).toEqual(["components/Promo.tsx"]);
    expect(index.get("Inner")).toEqual(["components/Promo.tsx"]);
    expect(index.get("ProductPage")).toEqual(["app/products/[slug]/page.tsx"]);
    expect(index.get("Legacy")).toEqual(["src/Legacy.jsx"]);
    expect(index.has("LinkComponent")).toBe(false);
    expect(index.has("Widget")).toBe(false);
  });
});

describe("toReactHints", () => {
  const index = new Map([
    ["PromoBanner", ["components/PromoBanner.tsx"]],
    ["HomePage", ["app/page.tsx"]],
    ["Button", ["components/ui/Button.tsx", "legacy/Button.tsx"]],
  ]);

  it("skips owners from libraries and points at the nearest project component", () => {
    expect(toReactHints(["LinkComponent", "PromoBanner", "HomePage"], index)).toEqual([
      { file: "components/PromoBanner.tsx", component: "PromoBanner", origin: "react-owner-name", confidence: 0.85 },
      { file: "app/page.tsx", component: "HomePage", origin: "react-owner-name", confidence: 0.55 },
    ]);
  });

  it("offers every file of an ambiguous name, with less confidence", () => {
    const hints = toReactHints(["Button"], index);
    expect(hints.map((hint) => hint.file)).toEqual(["components/ui/Button.tsx", "legacy/Button.tsx"]);
    expect(hints.every((hint) => hint.confidence < 0.5)).toBe(true);
  });

  it("returns nothing when no owner is defined in the project", () => {
    expect(toReactHints(["LinkComponent", "RouterView"], index)).toEqual([]);
  });
});

describe("React adapters' detection", () => {
  it("recognises Next.js", async () => {
    await pkg({ next: "16.4.6", react: "19.3.1", "react-dom": "19.3.1" });
    expect(await nextAdapter.detect(dir)).toMatchObject({ framework: "next", confidence: "high" });
    expect((await detectAdapter(dir))?.id).toBe("next");
  });

  it("recognises React with Vite, with react-router as a library", async () => {
    await pkg({ react: "19.3.1", "react-dom": "19.3.1", vite: "7.0.0", "react-router": "7.9.0" });
    expect((await detectAdapter(dir))?.id).toBe("vite");
  });

  it.each([
    ["a Vue app on Vite", { vue: "3.5.45", vite: "7.0.0" }],
    [
      "React Router in framework mode",
      { react: "19.3.1", "react-dom": "19.3.1", vite: "7.0.0", "@react-router/dev": "7.9.0" },
    ],
    ["React without Vite", { react: "19.3.1", "react-dom": "19.3.1" }],
  ])("does not treat %s as plain React with Vite", async (_name, deps) => {
    await pkg(deps);
    expect(await reactViteAdapter.detect(dir)).toBeNull();
  });

  it("keeps prompt notes under 25 lines", () => {
    expect(nextAdapter.promptNotes.split("\n").length).toBeLessThan(25);
    expect(reactViteAdapter.promptNotes.split("\n").length).toBeLessThan(25);
  });
});
