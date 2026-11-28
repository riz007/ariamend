import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadTypeScript } from "./jsx.js";
import { safetyGate } from "./safety.js";

// JSX is read with the project's own TypeScript. The Next.js fixture has it installed.
const fixture = new URL("../../../../fixtures/next-app/", import.meta.url);
const loaded = loadTypeScript(fileURLToPath(fixture));
if (!loaded) throw new Error("typescript not found in fixtures/next-app: run pnpm install");
const ts = loaded;

const BEFORE = `"use client";

// cart drawer
import Link from "next/link";
import { useState } from "react";

export function Cart({ lines, product }: { lines: { slug: string; name: string }[]; product: { name: string } }) {
  const [open, setOpen] = useState(false);
  const [gift, setGift] = useState(false);
  return (
    <div className="cart">
      {/* close button */}
      <button type="button" className="close" onClick={() => setOpen(false)}>
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12" /></svg>
      </button>
      <img className="hero" src="/hero.png" />
      <ul className="specs">
        {lines.map((line) => (
          <div key={line.slug} className="row">{line.name}</div>
        ))}
      </ul>
      <div className="gift" role="checkbox" tabIndex={0} onClick={() => setGift(!gift)}>Gift wrap</div>
      {open ? <p className="note">Open</p> : null}
      <Link href="/p" className="promo"><svg /></Link>
      <h2 id="cart-title">{product.name}</h2>
    </div>
  );
}
`;
const FILE = "components/Cart.tsx";
const BUTTON = '<button type="button" className="close" onClick={() => setOpen(false)}>';
const gate = (after: string, path = FILE, before = BEFORE) => safetyGate([{ path, before, after }], { typescript: ts });
const edit = (from: string, to: string) => {
  if (!BEFORE.includes(from)) throw new Error(`test setup: "${from}" is not in the fixture`);
  return gate(BEFORE.replace(from, to));
};

describe("JSX safety gate: fixes that pass", () => {
  it("passes a new accessible name, as a draft", () => {
    const result = edit(BUTTON, BUTTON.replace("onClick", 'aria-label="Close cart" onClick'));
    expect(result).toMatchObject({ passed: true, flagged: true });
    expect(result.detail).toContain('New aria-label: "Close cart"');
  });

  it("passes a name built from data the component already uses", () => {
    const rows = BEFORE.replace("<h2", '<button type="button" className="save">Save</button><h2');
    const named = rows.replace('className="save"', 'className="save" aria-label={`Save ${product.name} to wishlist`}');
    expect(gate(named, FILE, rows).passed).toBe(true);
    // A bound name must still contain the visible text in its fixed part.
    expect(
      gate(rows.replace('className="save"', 'className="save" aria-label={`Add ${product.name}`}'), FILE, rows),
    ).toMatchObject({
      passed: false,
      detail: expect.stringContaining('leaves out the visible text "save"'),
    });
  });

  it("passes state bound to the component's state", () => {
    expect(edit('role="checkbox"', 'role="checkbox" aria-checked={gift}')).toMatchObject({ passed: true });
  });

  it("passes changing a row into a list item inside a .map callback", () => {
    const after = BEFORE.replace(
      '<div key={line.slug} className="row">{line.name}</div>',
      '<li key={line.slug} className="row">{line.name}</li>',
    );
    expect(gate(after)).toMatchObject({
      passed: true,
      flagged: true,
      detail: expect.stringContaining("changes a <div> into a <li>"),
    });
  });

  it('passes a visible label wired with htmlFor and id, and alt="" on a decorative image', () => {
    expect(
      edit('<img className="hero"', '<label htmlFor="hero">Photo</label><img id="hero" className="hero"').passed,
    ).toBe(true);
    expect(edit('<img className="hero"', '<img alt="" className="hero"')).toMatchObject({
      passed: true,
      flagged: true,
    });
  });

  it("passes an accessible name on a Link and on markup inside a conditional", () => {
    expect(
      edit('<Link href="/p" className="promo">', '<Link href="/p" className="promo" aria-label="View the field kit">')
        .passed,
    ).toBe(true);
    expect(edit('<p className="note">', '<p className="note" id="cart-note">').passed).toBe(true);
  });

  it("accepts numbers in bindings, and flags tabIndex={-1}", () => {
    expect(
      edit('<Link href="/p" className="promo">', '<Link href="/p" className="promo" tabIndex={-1}>'),
    ).toMatchObject({ passed: true, flagged: true });
  });
});

describe("JSX safety gate: code and external content", () => {
  it.each([
    [
      "an added import",
      'import Link from "next/link";',
      'import Link from "next/link";\nimport { exec } from "node:child_process";',
    ],
    ["a changed hook", "useState(false);\n  const [gift", "useState(true);\n  const [gift"],
    ["code before the component", "// cart drawer", "// cart drawer\nfetch('/x');"],
    ["a comment at the top of the file", '"use client";', '/* note */\n"use client";'],
  ])("rejects %s outside JSX", (_name, from, to) => {
    expect(edit(from, to)).toMatchObject({ passed: false, detail: expect.stringContaining("outside JSX") });
  });

  it.each([
    ["a new event handler", '<img className="hero"', '<img onLoad={() => steal()} className="hero"'],
    ["a changed handler", "() => setOpen(false)", "() => { setOpen(false); fetch('/steal'); }"],
    ["dangerouslySetInnerHTML", BUTTON, BUTTON.replace("onClick", 'dangerouslySetInnerHTML={{ __html: "x" }} onClick')],
    ["spread props", '<img className="hero"', '<img {...rest} className="hero"'],
    ["an inline style", BUTTON, BUTTON.replace("onClick", 'style={{ display: "none" }} onClick')],
    ["a javascript: link", 'href="/p"', 'href="javascript:alert(1)"'],
    ["a new component", "<ul", "<Tracker /><ul"],
    ["new code in braces", "<ul", "{fetch('/x') && <p>x</p>}<ul"],
    [
      "an expression that calls a function",
      '<h2 id="cart-title">',
      '<h2 id="cart-title" title={String(process.env.TOKEN)}>',
    ],
    [
      "a name read from the environment",
      BUTTON,
      BUTTON.replace("onClick", "aria-label={process.env.NEXT_PUBLIC_X} onClick"),
    ],
    [
      "a name the component does not already use",
      BUTTON,
      BUTTON.replace("onClick", "aria-label={session.user.email} onClick"),
    ],
    ["a fixed state as a boolean", 'role="checkbox"', 'role="checkbox" aria-checked={false}'],
    ["aria-hidden on the button", BUTTON, BUTTON.replace("onClick", 'aria-hidden="true" onClick')],
    ["the hidden prop", BUTTON, BUTTON.replace("onClick", "hidden onClick")],
    ["a hiding class", 'className="close"', 'className="close hidden"'],
    ["a new comment", "<ul", "{/* note */}<ul"],
    ["a generic name", BUTTON, BUTTON.replace("onClick", 'aria-label="button" onClick')],
  ])("rejects %s", (_name, from, to) => {
    expect(edit(from, to).passed).toBe(false);
  });

  it("rejects a change that breaks the file's syntax", () => {
    expect(edit("</ul>", "</ul")).toMatchObject({
      passed: false,
      detail: expect.stringContaining("TypeScript report a problem"),
    });
  });
});

describe("JSX safety gate: hiding, moving or removing", () => {
  it("rejects deleting the image", () => {
    expect(edit('<img className="hero" src="/hero.png" />', "").passed).toBe(false);
  });

  it("rejects moving the button inside the conditional", () => {
    const after = BEFORE.replace(
      `${BUTTON}\n        <svg viewBox="0 0 24 24"><path d="M6 6l12 12" /></svg>\n      </button>\n`,
      "",
    ).replace(
      '{open ? <p className="note">Open</p> : null}',
      `{open ? <p className="note">Open${BUTTON}</button></p> : null}`,
    );
    expect(gate(after).passed).toBe(false);
  });

  it("rejects changing the code of a .map callback, even with the same markup", () => {
    expect(edit("lines.map((line) => (", "lines.slice(0, 1).map((line) => (").passed).toBe(false);
  });

  it("rejects swapping handlers between two buttons", () => {
    const before = BEFORE.replace(
      "<ul",
      "<button onClick={() => setOpen(true)}>Add</button><button onClick={() => setOpen(false)}>Clear</button><ul",
    );
    const after = BEFORE.replace(
      "<ul",
      "<button onClick={() => setOpen(false)}>Add</button><button onClick={() => setOpen(true)}>Clear</button><ul",
    );
    expect(gate(after, FILE, before).passed).toBe(false);
  });

  it("rejects files that are not components, and JSX without TypeScript", () => {
    expect(gate("export const a = 2;", "lib/util.ts", "export const a = 1;").passed).toBe(false);
    expect(safetyGate([{ path: FILE, before: BEFORE, after: BEFORE }], {})).toMatchObject({
      passed: false,
      detail: expect.stringContaining("TypeScript was not found"),
    });
  });
});

describe("JSX safety gate: review findings", () => {
  // Entities are decoded by the JSX compilers but kept raw by TypeScript's tree.
  it.each([
    ["a role hidden in an entity", '<div className="cart">', '<div className="cart" role="presentatio&#110;">'],
    ["a hiding class hidden in an entity", '<img className="hero"', '<img className="hidde&#110;"'],
    ["a URL hidden in an entity", BUTTON, BUTTON.replace("onClick", 'aria-label="https&#58;//evil.example" onClick')],
    ["an entity the reader does not know", BUTTON, BUTTON.replace("onClick", 'aria-label="Close&sol;cart" onClick')],
  ])("rejects %s", (_name, from, to) => {
    expect(edit(from, to).passed).toBe(false);
  });

  it("still reads files whose existing text uses entities", () => {
    const before = BEFORE.replace("Gift wrap", "Gift wrap &amp; card");
    const after = before.replace(BUTTON, BUTTON.replace("onClick", 'aria-label="Close cart" onClick'));
    expect(gate(after, FILE, before).passed).toBe(true);
  });

  it("rejects moving a prop past a spread, where the last one wins", () => {
    const before = BEFORE.replace("<h2", "<button onClick={() => setOpen(false)} {...product}>Save</button><h2");
    const after = before.replace(
      "<button onClick={() => setOpen(false)} {...product}>",
      "<button {...product} onClick={() => setOpen(false)}>",
    );
    expect(gate(after, FILE, before)).toMatchObject({ passed: false, detail: expect.stringContaining("spread") });
  });

  it("rejects a fixed type on a button whose spread may already set one, but allows a name", () => {
    const before = BEFORE.replace("<h2", '<button className="save" {...product}><svg /></button><h2');
    const typed = before.replace(
      '<button className="save" {...product}>',
      '<button className="save" {...product} type="button">',
    );
    expect(gate(typed, FILE, before)).toMatchObject({ passed: false, detail: expect.stringContaining("spread may") });
    const named = before.replace(
      '<button className="save" {...product}>',
      '<button className="save" {...product} aria-label="Save">',
    );
    expect(gate(named, FILE, before).passed).toBe(true);
  });

  it("does not read {...items} as {items}", () => {
    const before = BEFORE.replace("<h2", '<p className="lines">{lines}</p><h2');
    expect(gate(before.replace("{lines}</p>", "{...lines}</p>"), FILE, before).passed).toBe(false);
  });

  it("checks the visible text inside child elements, ignoring punctuation and hidden text", () => {
    const before = BEFORE.replace(
      "<h2",
      '<button type="button" className="add"><span>Add to cart</span> <span aria-hidden="true">→</span></button><h2',
    );
    const named = (label: string) =>
      gate(before.replace('className="add"', `className="add" aria-label="${label}"`), FILE, before);
    expect(named("Close").passed).toBe(false);
    expect(named("Add to cart, Trail mug").passed).toBe(true);
  });

  it("flags a name for review when part of the visible text comes from code", () => {
    const before = BEFORE.replace("<h2", '<button type="button" className="add">{product.name}</button><h2');
    const result = gate(before.replace('className="add"', 'className="add" aria-label="Add to cart"'), FILE, before);
    expect(result).toMatchObject({ passed: true, flagged: true, detail: expect.stringContaining("comes from code") });
  });

  it("rejects a positive tabIndex", () => {
    expect(edit("tabIndex={0}", "tabIndex={2}").passed).toBe(false);
  });
});

describe("JSX safety gate on the Next.js fixture", () => {
  const fixes: Array<[string, Array<[string, string]>]> = [
    [
      "components/CartDrawer.tsx",
      [
        [
          'className="icon-button cart-drawer__close"',
          'className="icon-button cart-drawer__close" aria-label="Close cart"',
        ],
      ],
    ],
    [
      "components/ProductCard.tsx",
      [["aria-pressed={saved}", "aria-label={`Save ${product.name} to wishlist`}\n          aria-pressed={saved}"]],
    ],
    ["app/checkout/page.tsx", [['role="checkbox"', 'role="checkbox"\n          aria-checked={giftWrap}']]],
    [
      "app/products/[slug]/page.tsx",
      [
        [
          '<img className="product__lifestyle" src="/images/lifestyle.svg"',
          '<img className="product__lifestyle" src="/images/lifestyle.svg" alt=""',
        ],
      ],
    ],
    [
      "components/NewsletterForm.tsx",
      [
        [
          "<input\n            value={email}",
          '<label htmlFor="newsletter-email">Email</label>\n          <input\n            id="newsletter-email"\n            value={email}',
        ],
      ],
    ],
    [
      "components/PromoBanner.tsx",
      [
        [
          'className="icon-button promo__link"',
          'className="icon-button promo__link" aria-label="View the Canvas Day Pack"',
        ],
      ],
    ],
    [
      "components/SpecList.tsx",
      [
        ['<div key={label} className="specs__row">', '<li key={label} className="specs__row">'],
        ["        </div>\n      ))}", "        </li>\n      ))}"],
      ],
    ],
    [
      "components/SizePicker.tsx",
      [
        [
          '<span className="size-picker__label">Size</span>',
          '<span id="size-picker-label" className="size-picker__label">Size</span>',
        ],
        ['className="size-picker__select"', 'className="size-picker__select" aria-labelledby="size-picker-label"'],
      ],
    ],
  ];

  it.each(fixes)("accepts the fix the model would make in %s", async (path, edits) => {
    const before = await readFile(new URL(path, fixture), "utf8");
    let after = before;
    for (const [from, to] of edits) {
      expect(after, `${path} should contain ${from}`).toContain(from);
      after = after.replace(from, to);
    }
    const result = safetyGate([{ path, before, after }], { typescript: ts });
    expect(result.detail).not.toContain("removes, moves or rewrites");
    expect(result.passed).toBe(true);
  });
});
