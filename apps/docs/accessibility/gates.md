# The gates

Every proposed change runs through six gates, in order. The first failure stops it. All six are plain code: they give the same answer every time, and they never ask a model whether a fix is good enough.

```mermaid
flowchart TD
    P[Proposed edit] --> S1
    S1["<b>1. Scope</b><br/>Allowed paths only. Small diffs."] --> S2
    S2["<b>2. Safety</b><br/>Markup only. No new code paths.<br/>No hiding, moving or removing."] --> S3
    S3["<b>3. Your checks</b><br/>Your typecheck and lint pass."] --> S4
    S4["<b>4. Rescan</b><br/>The finding is gone. Nothing new appeared.<br/>The element is still there and visible."] --> S5
    S5["<b>5. Visual</b><br/>The page and each fixed element look the same."] --> S6
    S6["<b>6. Build</b><br/>Your build passes with every kept fix together."] --> OK([Delivered])
    S1 & S2 & S3 & S4 & S5 & S6 -. fail .-> NO([Dropped, and explained<br/>in the evidence pack])
```

When a gate fails, the model gets one more attempt with the gate's output (`fix.maxAttemptsPerFinding`, default 2).

## 1. Scope

- Only files under `fix.allowPaths` and not under `fix.denyPaths`.
- Never manifests, lockfiles, config files, dependencies, or any dotfile or dot folder (`.env`, `.github`, `.git`), whatever the config says.
- At most 5 files, 150 changed lines and 20 KB of added text per group of findings.

## 2. Safety

The safety gate parses the file before and after the change, with your project's own Vue compiler for `.vue` files or your project's own TypeScript for `.tsx` and `.jsx`, and compares the two trees.

**Every existing element must still be there, in order.** Nothing may be moved, swapped or removed. The only renames allowed are a row becoming `<li>` inside a list, and visible text becoming a `<label>`.

**Only additions from a short list are allowed:**

- naming and ARIA attributes (`aria-label`, `aria-labelledby`, `aria-checked`, `role`, `alt`, `for`, `id` and a few more);
- simple elements such as `<label>` and `<span>`;
- bound values that read data the component already uses, a translation call with a literal key, or a template string built from those.

**Rejected outright:**

- script, style, comments, event handlers, `v-html`, `dangerouslySetInnerHTML`, links, URLs and new imports;
- in JSX, any change to code outside the markup;
- hiding: `aria-hidden` on a control, `hidden`, hiding classes, `display: none`;
- fixed state values (`aria-checked="false"`), generic names, a positive `tabindex`, and names that leave out the visible text;
- HTML entities in new text or values, in case they decode to something the gate never judged.

Changes the gate accepts but cannot judge, such as the wording of a new name, are **flagged**: the fix is delivered marked "Draft: please review."

## 3. Your checks

The commands in `app.checks` (for example `pnpm typecheck` and `pnpm lint`) must pass with the fix applied.

## 4. Rescan

Ariamend scans the same pages and journey checkpoints again, with the same engine:

- every finding in the group must be gone;
- no new finding may appear on those pages, including best-practice rules outside your configured tags;
- no finding may move to axe's "needs review" results;
- each fixed element must still be on the page, still visible, and not inside `aria-hidden` or `inert`.

The last check is the backstop for every way of hiding something the safety gate might miss: whatever the spelling, the browser says whether the element is still there.

## 5. Visual

Before and after screenshots are compared:

- the whole page must change by less than `fix.visualDiffThreshold` (default 2% of pixels), unless the rule is one where a visible change is expected, such as contrast;
- each fixed element is also compared on its own. More than 5% of its pixels changing, or its size changing by more than 10%, fails the fix. A whole-page ratio would let a broken 44-pixel button through.

## 6. Build

After all fixes in a run have passed gates 1 to 5, your `app.build` command runs with all of them applied together. If the build fails, Ariamend drops the newest fix and builds again, until the build passes. Dropped fixes are reported as rejected by the build gate.

## Why plain code

A model asked to grade its own work tends to approve it. A model asked to grade another model's work can be talked out of a fail by the same page content that steered the fix. Deterministic gates cannot be persuaded. They can be wrong, and when they are, they are wrong the same way every time, which a test can catch.
