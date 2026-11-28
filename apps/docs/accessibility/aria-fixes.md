# ARIA fixes, with examples

Most accessibility findings in storefronts come from a handful of patterns: icon-only buttons, unlabelled inputs, custom controls that never expose their state, and lists built from `<div>`s. This page shows the fix Ariamend aims for in each case, and the cover-ups its gates reject.

The examples use Vue. The same rules apply to JSX, with `className` and `htmlFor`.

## Icon-only buttons (`button-name`)

The button shows an icon and nothing a screen reader can announce.

```vue
<!-- finding -->
<button type="button" class="icon-button" @click="open = false">
  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg>
</button>

<!-- fix -->
<button type="button" class="icon-button" aria-label="Close cart" @click="open = false">
```

When the button repeats across a list, the name should say which item it acts on, from data the template already has:

```vue
<button :aria-label="`Save ${product.name} to wishlist`" :aria-pressed="saved">
```

**Rejected:**

| Change                                   | Why                                                              |
| ---------------------------------------- | ---------------------------------------------------------------- |
| `aria-label="Button"`, `"Icon"`, `"X"`   | A generic name says nothing about what the control does          |
| `aria-label="Close"` on a button showing "Add to cart" | WCAG 2.5.3: the name must contain the visible text, or voice control users cannot say it |
| `aria-hidden="true"` on the button       | Hides the problem instead of fixing it                           |
| `tabindex="-1"`, `display: none`         | Same                                                             |
| A name that changes with `aria-pressed`  | A toggle keeps one name; the pressed state carries the change    |

## Unlabelled inputs (`label`, `select-name`)

The best fix is a visible label tied to the field, because it helps everyone.

```vue
<!-- finding -->
<span class="size-picker__label">Size</span>
<select v-model="size" class="size-picker__select">

<!-- fix: the visible text becomes the label -->
<label for="size-picker" class="size-picker__label">Size</label>
<select id="size-picker" v-model="size" class="size-picker__select">
```

**Rejected:** `placeholder` or `title` as the only name. Neither is a label, and placeholders disappear as soon as someone types. A fixed `id` is flagged for review, because two copies of a component on one page would clash.

## Custom controls (`aria-required-attr`)

A `<div role="checkbox">` must say whether it is checked, and that state must follow the component's data.

```vue
<!-- finding -->
<div class="gift-wrap" role="checkbox" tabindex="0" @click="giftWrap = !giftWrap">

<!-- fix -->
<div class="gift-wrap" role="checkbox" :aria-checked="giftWrap" tabindex="0" @click="giftWrap = !giftWrap">
```

**Rejected:** `aria-checked="false"`. A fixed value clears the scanner's rule and then lies to screen reader users the moment the box is ticked. Removing the role is not a fix either.

The same applies to `aria-expanded`, `aria-pressed` and `aria-selected`: always bound to state the component already has.

## Lists (`list`, `listitem`)

```vue
<!-- finding -->
<ul class="specs">
  <div v-for="[label, value] in specs" :key="label" class="specs__row">

<!-- fix -->
<ul class="specs">
  <li v-for="[label, value] in specs" :key="label" class="specs__row">
```

**Rejected:** `role="presentation"` or `role="none"` on the list. That strips the list semantics instead of fixing them.

## Links (`link-name`)

```vue
<!-- finding -->
<NuxtLink to="/products/canvas-pack" class="promo__link"><svg aria-hidden="true">…</svg></NuxtLink>

<!-- fix: the name says where the link goes -->
<NuxtLink to="/products/canvas-pack" class="promo__link" aria-label="Shop the canvas pack">
```

**Rejected:** changing `to` or `href`, "Learn more", "Click here", or any URL in a name.

## Images (`image-alt`, `auto-review`)

The model writes a short description and the fix is marked "Draft: please review", because it never sees the image itself. `alt=""` is allowed only for an image that is purely decorative, and is flagged when used. Alt text with "image of" or "photo of" is rejected in the evals, because screen readers already announce the image.

## Focus order

A positive `tabindex` (`tabindex="3"`) pulls a control ahead of everything else in the page's focus order, which breaks WCAG 2.4.3. The gate rejects it. `tabindex="0"` on a custom control with a role is allowed.

## When a fix needs more than markup

Some findings need new code: a generated id from `useId()`, a new piece of state, a keyboard handler. Ariamend's gates only accept markup changes, so the model stops with `give_up` and the evidence pack explains what a person should add. A missing fix is better than a wrong one.
