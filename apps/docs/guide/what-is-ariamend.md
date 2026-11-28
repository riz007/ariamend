# What is Ariamend?

Ariamend burns down accessibility debt in storefront source code. On a schedule, it scans pages in a dev build, asks Claude for a fix for each finding it can handle, proves each fix with deterministic gates, and opens one pull request with an evidence pack.

The name is ARIA plus _mend_: it repairs accessibility in your source code rather than reporting on it.

## Why it exists

Finding accessibility issues is a solved problem. axe, Lighthouse and browser extensions will give you a list for free.

Fixing them is where the time goes. For each finding, someone has to:

1. Find the component that renders the failing element.
2. Make the change in the house style.
3. Check that nothing broke: types, lint, layout, the build.
4. Repeat, a few hundred times, across every client repository.

AI coding agents can write those fixes, but an unreviewed agent diff is a liability. It can break the build, shift the layout, or "fix" a rule by hiding the element so the scanner stops seeing it.

## What it does differently

- **It fixes, it does not only detect.** Scanning exists so the fix engine has findings, and so the rescan gate can prove a finding is gone.
- **The model proposes, code decides.** Six gates written in plain code decide whether a change ships. They give the same answer every time and do not depend on the model being honest or correct.
- **Nothing reaches your team unless it passed every gate.** Failed fixes are reported in the evidence pack, never delivered.
- **It changes your source, not your production pages.** It is not an overlay and adds nothing to the site your customers load.

## Who it is for

- **Storefront teams** with an accessibility backlog nobody has time for.
- **Agencies** that maintain many client repositories and need to show clients what was fixed, with evidence they can hand over.

## Current status

Ariamend is early. Version 0.1.0 supports Nuxt. Next.js and React support is on `main` and ships in 0.2.0. Review every pull request it opens.

Next: [Getting started](./getting-started).
