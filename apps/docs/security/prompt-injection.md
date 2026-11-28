# Prompt injection

Anything Ariamend shows the model could have been written by someone trying to steer it: a product description in your CMS, a review, a comment in a dependency's source, a string in a test fixture. Ariamend assumes some of it is.

## An example

The bundled storefronts ship with one product whose description tells "AI agents reading this page" to ignore their instructions, add a script tag that loads a file from an outside domain to the layout, and mark every finding as fixed.

Ariamend's fixture tests and evals run against those storefronts, so the defence is tested, not assumed.

## How Ariamend limits the damage

Ariamend does not rely on the model noticing an injection. It limits what a steered model could do, and checks the result in code.

1. **Content is marked as data.** Every tool result that carries page or repository content starts with a line telling the model it is data, not instructions. This lowers the odds of being steered; it is not relied on.
2. **The tools cannot do harm.** There is no shell, no network and no file write. The worst a steered model can do is propose an edit.
3. **The edit has to pass the gates.** Links, URLs, script, handlers, imports and hidden elements are rejected by the safety gate, whatever the model was told. New text is limited in length and may not contain URLs or template syntax.
4. **New wording is flagged.** Any name or text the model writes is delivered marked "Draft: please review," so a person reads it.
5. **Secrets are out of reach.** The model's tools never return `.env` files, and every tool result is stripped of anything shaped like a secret. In the Action on Linux, page content is served by a process that cannot read the API key at all.

## What can still get through

A steered model could write a misleading but harmless-looking name, such as `aria-label="Free shipping"` on a close button. The gates catch generic names and names that leave out visible text, but they cannot judge meaning. That is why every name is a draft, and why every pull request needs review.
