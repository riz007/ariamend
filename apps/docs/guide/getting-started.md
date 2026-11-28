# Getting started

You need Node 22.18 or newer (24 recommended), a storefront that runs a local dev server, and, for fixes, an Anthropic API key.

## Install

Add Ariamend to your project as a dev dependency:

```bash
pnpm add -D ariamend
```

Install the Chromium build it scans with:

```bash
pnpm exec ariamend install-browser
```

## Configure

Add `ariamend.config.ts` to your project root:

```ts
import { defineConfig } from "ariamend";

export default defineConfig({
  app: {
    dev: { command: "pnpm dev", url: "http://localhost:3000" },
    build: "pnpm build",
    checks: ["pnpm typecheck", "pnpm lint"],
  },
  targets: {
    pages: ["/", "/products/test-shirt", "/cart"],
    journeys: "./journeys/*.journey.ts",
    exclude: [".third-party-chat-widget"],
  },
});
```

`defineConfig` only adds type checking and editor hints. Every field is optional and validated with clear errors. See [Configuration](/reference/configuration) for the full list.

Pages are paths on the dev server Ariamend starts, never full URLs, so a config cannot point a scan at a live site by mistake.

## Scan

```bash
pnpm exec ariamend scan
```

Ariamend starts your dev server, scans every page and journey with axe-core in Chromium, stops the server and prints each finding with its **tier**: what the fix engine is allowed to do with it.

```text
/  (load)
  critical  button-name       auto         .product-card__wishlist
            Buttons must have discernible text
  critical  label             auto         input
            Form elements must have labels

/products/trail-mug  (load)
  serious   color-contrast    suggest      .product__badge
  critical  image-alt         auto-review  .product__lifestyle
```

Add `--json` for a machine-readable report. Two scans of the same build give byte-identical JSON, which is what makes the rescan gate possible.

## Try a fix without opening a pull request

```bash
ANTHROPIC_API_KEY=... pnpm exec ariamend fix --dry-run
```

`--dry-run` asks Claude for each fix, runs it through every gate, prints the diffs and gate results, and puts your files back exactly as they were. It costs real API credit: on the bundled storefront, about $0.10 per group of findings. `fix.budgetUsd` caps the spend for a run.

```text
FIXED  button-name  4 finding(s) on / (load)
  scope   pass          1 file(s), 2 changed line(s)
  safety  pass, review  Draft: please review. New aria-label: "`Save ${product.name} to wishlist`".
  rescan  pass          4 of 4 finding(s) cleared
  visual  pass          0.00% of pixels changed, 4 fixed element(s) unchanged
  build   pass          build passed
```

One edit to a shared component cleared the finding on all four product cards.

## Reach interactive states with journeys

A page load cannot show an open cart drawer or a form with validation errors. Journeys can. They are ordinary Playwright with one extra call, `check()`:

```ts
import { defineJourney } from "ariamend";

export default defineJourney({
  name: "cart-open",
  run: async ({ page, check }) => {
    await page.goto("/products/test-shirt");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await page.getByRole("dialog").waitFor();
    await check("drawer");
  },
});
```

::: warning
Journeys must stop before placing an order. Use test products and test payment details only, and never run Ariamend against production.
:::

## Next steps

- Run it on a schedule: [GitHub Actions](./github-actions).
- See what it will and will not fix: [What gets fixed](/accessibility/what-gets-fixed).
