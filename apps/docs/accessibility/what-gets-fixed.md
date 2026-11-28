# What gets fixed

Each axe rule sits in a **tier** that decides how far Ariamend is allowed to go. A rule it does not know is never fixed automatically.

```mermaid
pie showData title Default tiers for the 31 rules Ariamend knows
    "auto: fix, gate, deliver" : 11
    "auto-review: fix, gate, label as draft" : 8
    "suggest: propose only, never applied" : 10
    "report: explain only" : 2
```

## The tiers

| Tier          | What happens                                                                                       |
| ------------- | -------------------------------------------------------------------------------------------------- |
| `auto`        | Fixed, gated and delivered in the pull request.                                                    |
| `auto-review` | Fixed and gated. Text the model wrote is marked "Draft: please review."                            |
| `suggest`     | A proposed change in the evidence pack. Never applied, because it changes the design or needs code. |
| `report`      | Explained only. It needs content a person must supply.                                             |

Any fix the safety gate flags, for example a new accessible name, is also marked for review, whatever its tier.

## The rules

### `auto`

| Rule                 | What it means                                                          |
| -------------------- | ---------------------------------------------------------------------- |
| `button-name`        | A button has no accessible name (often an icon-only button)            |
| `link-name`          | A link has no accessible name (often an arrow or icon link)            |
| `input-button-name`  | An `<input type="submit">` or similar has no name                      |
| `label`              | A form field has no label                                              |
| `select-name`        | A `<select>` has no label                                              |
| `aria-allowed-attr`  | An ARIA attribute is not allowed on this element or role               |
| `aria-required-attr` | A role is missing a required attribute (`role="checkbox"` without `aria-checked`) |
| `aria-valid-attr`    | An `aria-*` attribute name is misspelled or does not exist             |
| `aria-dialog-name`   | A dialog has no accessible name                                        |
| `list`               | A `<ul>` or `<ol>` contains something other than list items            |
| `listitem`           | An `<li>` is not inside a list                                         |

### `auto-review`

| Rule                    | Why it is reviewed                                              |
| ----------------------- | --------------------------------------------------------------- |
| `image-alt`             | Alt text is a description a model wrote without seeing the image |
| `svg-img-alt`           | Same, for an SVG with `role="img"`                              |
| `role-img-alt`          | Same, for any element with `role="img"`                         |
| `input-image-alt`       | Same, for `<input type="image">`                                |
| `area-alt`              | Same, for image map areas                                       |
| `aria-valid-attr-value` | The right value depends on what the control does                |
| `aria-hidden-focus`     | Hidden content that can take focus: the fix depends on intent   |
| `frame-title`           | A frame's title describes content the model may not see         |

### `suggest`

`color-contrast`, `target-size`, `scrollable-region-focusable`, `meta-viewport`, `heading-order`, `nested-interactive`, `duplicate-id-aria`, `html-has-lang`, `html-lang-valid` and `document-title`.

These change how the page looks, or need code outside the markup (the document title and language usually live in layout or config). The evidence pack carries a proposed diff for a person to apply.

### `report`

`video-caption` and `audio-caption`. Captions are content only a person can write.

## Changing a tier

Move a rule to a stricter or looser tier in config:

```ts
export default defineConfig({
  fix: {
    ruleTiers: {
      "aria-required-attr": "auto-review",
      "color-contrast": "report",
    },
  },
});
```

## What automated testing cannot find

axe finds a subset of WCAG issues: missing names, broken ARIA, low contrast. It cannot tell whether alt text is accurate, whether the focus order makes sense, or whether a screen reader user can complete checkout. Ariamend fixes what the scanner finds; it does not replace testing with people. See [What it does not claim](./honesty).
