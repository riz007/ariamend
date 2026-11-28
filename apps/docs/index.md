---
layout: home

hero:
  name: Ariamend
  text: Accessibility debt, fixed in pull requests
  tagline: Ariamend finds accessibility issues in your storefront's dev build, asks Claude for the smallest source change that fixes each one, and proves every change with plain-code gates before a person sees it.
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: How it works
      link: /guide/how-it-works
    - theme: alt
      text: GitHub
      link: https://github.com/riz007/ariamend

features:
  - title: The model proposes. Code decides.
    details: Every fix runs through six deterministic gates (scope, safety, your checks, rescan, visual and build). No model is ever asked whether its own fix is good enough.
    link: /accessibility/gates
  - title: Real ARIA fixes, not cover-ups
    details: Names on icon buttons, labels on inputs, state bound to your component's data. Hiding an element, generic names and fixed state values are rejected.
    link: /accessibility/aria-fixes
  - title: Built for untrusted input
    details: Page content, repo comments and model output are all treated as hostile. The model never gets a shell, network access or write access.
    link: /security/model
  - title: Nuxt, Vue, Next.js and React
    details: Maps each finding back to the component that renders it, and edits only markup, with your project's own Vue compiler or TypeScript reading every change.
    link: /guide/frameworks
  - title: One pull request, with evidence
    details: Fixes that pass land in one pull request with an evidence pack of diffs, gate results and before and after screenshots. Fixes that fail are dropped and explained.
    link: /reference/evidence-pack
  - title: Honest about its limits
    details: Automated tools find only part of WCAG issues. Ariamend never claims a site is accessible or compliant, and labels model-written text "Draft, please review."
    link: /accessibility/honesty
---
