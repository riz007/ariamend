# Frameworks

Ariamend detects your framework from `package.json`, or you can set `app.framework` in the config.

| Framework                  | Status                    | Files it edits   |
| -------------------------- | ------------------------- | ---------------- |
| Nuxt and Vue               | Released in 0.1.0         | `.vue` templates |
| Next.js (App Router)       | On `main`, ships in 0.2.0 | `.tsx`, `.jsx`   |
| React on Vite              | On `main`, ships in 0.2.0 | `.tsx`, `.jsx`   |
| SvelteKit, Astro, Hydrogen | When people ask           |                  |

## Nuxt and Vue

- **Source hints** come from the component file Vue records on each element in development.
- **Only the `<template>` changes.** The safety gate reads every change with your project's own `vue/compiler-sfc`, so it sees what Vue will compile. `<script>`, `<style>` and comments are out of reach.
- Bindings such as `:aria-label` may read data the template already uses, call `$t()` with a literal key, or build a template string from known values.

```vue
<!-- before -->
<button type="button" class="icon-button" :aria-pressed="saved" @click="saved = !saved">

<!-- after: one edit names every product card's button -->
<button type="button" class="icon-button" :aria-label="`Save ${product.name} to wishlist`" :aria-pressed="saved" @click="saved = !saved">
```

## Next.js and React

- **Source hints** come from the component owner chain React keeps in development builds. It covers both server and client components. The names are matched against the components declared in your source.
- **Only JSX changes.** The gate parses each file with your project's own TypeScript. Every character outside the markup must stay exactly as it was: imports, hooks, handlers, types. A brace expression that contains markup, such as a `.map` callback, must keep its code identical; the markup inside it is compared like any other.
- React names apply: `className`, `htmlFor`, `tabIndex`. ARIA attributes keep their dashes.
- HTML entities in JSX text and attribute values are decoded before any check, the way the JSX compilers decode them, so `presentatio&#110;` is judged as `presentation`.

```tsx
// before
<button type="button" className="icon-button" aria-pressed={saved} onClick={() => setSaved(!saved)}>

// after
<button
  type="button"
  className="icon-button"
  aria-label={`Save ${product.name} to wishlist`}
  aria-pressed={saved}
  onClick={() => setSaved(!saved)}
>
```

### Spreads

In JSX, whichever prop comes last wins. On an element with `{...props}`, a fix may only add props. Moving a prop past the spread, or adding a fixed `type`, `name` or `id` the spread may already set, is rejected.

### Next.js specifics

- `<Link>` from `next/link` is kept. `aria-label` on it reaches the `<a>` it renders.
- `<Image>` from `next/image` needs `alt`: a description, or `alt=""` only for a purely decorative image.
- A `"use client"` line is never added or removed.

## When a fix needs code

Some fixes need new script: a `useId()` call, a new piece of state, a handler. The gates reject those, because only markup may change, so the model calls `give_up` and the evidence pack says what a person should add. This is deliberate: your checks and build run the code, but they cannot tell whether new behaviour is right.
