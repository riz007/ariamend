import { createRequire } from "node:module";
import { join } from "node:path";
import type * as TS from "typescript";
import {
  type CodeBlock,
  NodeType,
  type VueAttribute,
  type VueDirective,
  type VueElement,
  type VueNode,
} from "./vue-sfc.js";

// JSX is read with the project's own TypeScript, for the same reason Vue templates are read with the
// project's own Vue compiler: the gate should judge the syntax the project uses. Next.js compiles with SWC,
// not TypeScript, so where the two could differ (HTML entities) the reader decodes as the compilers do.
// The markup becomes the same tree the template comparison already uses, so one set of rules covers both.

export type TypeScript = typeof TS;

/** The project's `typescript`, or undefined when the project does not have it installed. */
export function loadTypeScript(projectRoot: string): TypeScript | undefined {
  try {
    const require = createRequire(join(projectRoot, "package.json"));
    const ts: unknown = require("typescript");
    return typeof (ts as { createSourceFile?: unknown }).createSourceFile === "function"
      ? (ts as TypeScript)
      : undefined;
  } catch {
    return undefined;
  }
}

// React spells these attributes differently from HTML. The gate's rules use the HTML names.
const HTML_NAMES: Readonly<Record<string, string>> = {
  className: "class",
  htmlFor: "for",
  tabIndex: "tabindex",
  autoComplete: "autocomplete",
};

const PLACEHOLDER = "\u0000";

export interface JsxFile {
  /** The source with every top-level piece of markup replaced by a placeholder. Must not change. */
  outside: string;
  /** Each top-level piece of markup, in source order. */
  roots: VueNode[];
  /** Syntax errors TypeScript reports. */
  errors: string[];
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
  copy: "\u00a9",
  reg: "\u00ae",
  trade: "\u2122",
  hellip: "\u2026",
  mdash: "\u2014",
  ndash: "\u2013",
  lsquo: "\u2018",
  rsquo: "\u2019",
  ldquo: "\u201c",
  rdquo: "\u201d",
  times: "\u00d7",
  middot: "\u00b7",
  bull: "\u2022",
  rarr: "\u2192",
  larr: "\u2190",
};

/** Marks a named entity this reader does not decode. The gate rejects new text or values that contain it. */
export const UNREAD_ENTITY = "\ufffd";

/**
 * JSX compilers decode HTML entities in text and in quoted attribute values, but TypeScript's tree keeps
 * them raw. Decode them so the gate judges what the browser gets: `presentatio&#110;` is `presentation`.
 */
export function decodeEntities(raw: string): string {
  return raw.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z][a-z0-9]*));/gi, (whole, decimal, hex, name) => {
    if (decimal !== undefined || hex !== undefined) {
      const code = decimal !== undefined ? Number.parseInt(decimal, 10) : Number.parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : UNREAD_ENTITY;
    }
    const known = NAMED_ENTITIES[name];
    return known ?? `${UNREAD_ENTITY}${whole.slice(1)}`;
  });
}

export function readJsx(ts: TypeScript, fileName: string, source: string): JsxFile {
  const kind = fileName.endsWith(".jsx") ? ts.ScriptKind.JSX : ts.ScriptKind.TSX;
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kind);
  const diagnostics =
    (file as unknown as { parseDiagnostics?: ReadonlyArray<{ messageText: unknown }> }).parseDiagnostics ?? [];
  const errors = diagnostics.map((diagnostic) =>
    typeof diagnostic.messageText === "string" ? diagnostic.messageText : "syntax error",
  );

  const isMarkup = (node: TS.Node): node is TS.JsxElement | TS.JsxSelfClosingElement | TS.JsxFragment =>
    ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node);

  /** The outermost markup inside a node, not descending into markup it finds. */
  const markupWithin = (node: TS.Node): Array<TS.JsxElement | TS.JsxSelfClosingElement | TS.JsxFragment> => {
    if (isMarkup(node)) return [node];
    const found: Array<TS.JsxElement | TS.JsxSelfClosingElement | TS.JsxFragment> = [];
    const visit = (child: TS.Node): void => {
      if (isMarkup(child)) found.push(child);
      else ts.forEachChild(child, visit);
    };
    ts.forEachChild(node, visit);
    return found;
  };

  const text = (node: TS.Node) => node.getText(file);

  /**
   * The node's source with each piece of markup inside it replaced by a placeholder. For the whole file it
   * starts at offset 0, so comments before the first statement are compared too.
   */
  const skeleton = (node: TS.Node, inner: readonly TS.Node[]): string => {
    let result = "";
    let at = node === file ? 0 : node.getStart(file);
    for (const piece of inner) {
      result += source.slice(at, piece.getStart(file)) + PLACEHOLDER;
      at = piece.getEnd();
    }
    return result + source.slice(at, node.getEnd());
  };

  const attributes = (list: TS.JsxAttributes): Array<VueAttribute | VueDirective> =>
    list.properties.map((property): VueAttribute | VueDirective => {
      if (ts.isJsxSpreadAttribute(property)) {
        return { type: 7, name: "spread", exp: { content: text(property.expression) }, modifiers: [] };
      }
      const raw = text(property.name);
      const name = HTML_NAMES[raw] ?? raw;
      const init = property.initializer;
      if (init === undefined) return { type: 6, name };
      if (ts.isStringLiteral(init)) return { type: 6, name, value: { content: decodeEntities(init.text) } };
      const expression = ts.isJsxExpression(init) ? init.expression : init;
      return {
        type: 7,
        name: "bind",
        rawName: `:${name}`,
        arg: { content: name, isStatic: true },
        exp: { content: expression ? text(expression) : "" },
        modifiers: [],
      };
    });

  const element = (node: TS.JsxElement | TS.JsxSelfClosingElement | TS.JsxFragment, inSvg: boolean): VueElement => {
    if (ts.isJsxFragment(node)) {
      return { type: 1, tag: "#fragment", ns: inSvg ? 1 : 0, props: [], children: children(node.children, inSvg) };
    }
    const opening = ts.isJsxElement(node) ? node.openingElement : node;
    const tag = text(opening.tagName);
    const svg = inSvg || tag === "svg";
    return {
      type: 1,
      tag,
      ns: svg ? 1 : 0,
      props: attributes(opening.attributes),
      children: ts.isJsxElement(node) ? children(node.children, svg) : [],
    };
  };

  const children = (list: TS.NodeArray<TS.JsxChild>, inSvg: boolean): VueNode[] =>
    list.flatMap((child): VueNode[] => {
      if (ts.isJsxText(child)) return [{ type: 2, content: decodeEntities(child.text) }];
      if (isMarkup(child)) return [element(child, inSvg)];
      if (ts.isJsxExpression(child)) {
        if (!child.expression) return [{ type: 3, content: text(child) }];
        const inner = markupWithin(child.expression);
        // `{...items}` renders differently from `{items}`, and the spread is not part of the expression node.
        const spread = child.dotDotDotToken ? "..." : "";
        if (inner.length === 0) return [{ type: 5, content: { content: spread + text(child.expression) } }];
        const block: CodeBlock = {
          type: NodeType.Block,
          code: skeleton(child.expression, inner),
          children: inner.map((piece) => element(piece, inSvg)),
        };
        return [block];
      }
      return [];
    });

  const roots = markupWithin(file);
  return {
    outside: skeleton(file, roots),
    roots: roots.map((root) => element(root, false)),
    errors,
  };
}
