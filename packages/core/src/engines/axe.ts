import { AxeBuilder } from "@axe-core/playwright";
import { IMPACTS, type Impact } from "../types.js";
import type { RawFinding, ScanEngine } from "./types.js";

type AxeResults = Awaited<ReturnType<AxeBuilder["analyze"]>>;
export type AxeViolations = AxeResults["violations"];

const SNIPPET_LIMIT = 500;

/** axe tags such as "wcag111" or "wcag1410" become "1.1.1" and "1.4.10". Level tags ("wcag2aa") are skipped. */
export function wcagCriteria(tags: readonly string[]): string[] {
  const criteria = new Set<string>();
  for (const tag of tags) {
    const match = /^wcag(\d)(\d)(\d+)$/.exec(tag);
    if (match) criteria.add(`${match[1]}.${match[2]}.${match[3]}`);
  }
  return [...criteria].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

function toImpact(value: string | null | undefined): Impact {
  return (IMPACTS as readonly string[]).includes(value ?? "") ? (value as Impact) : "unknown";
}

/** One finding per failing element. Frames and shadow roots are joined into a single selector string. */
export function fromAxeViolations(violations: AxeViolations): RawFinding[] {
  return violations.flatMap((violation) =>
    violation.nodes.map((node) => ({
      ruleId: violation.id,
      impact: toImpact(node.impact ?? violation.impact),
      selector: node.target.map((part) => (Array.isArray(part) ? part.join(" >>> ") : part)).join(" | "),
      htmlSnippet: node.html.slice(0, SNIPPET_LIMIT),
      summary: violation.help,
      helpUrl: violation.helpUrl,
      wcag: wcagCriteria(violation.tags),
    })),
  );
}

/** Whether an axe rule falls within the configured tags: the same test axe's own tag filter applies. */
export function withinTags(ruleTags: readonly string[], tags: readonly string[]): boolean {
  return ruleTags.some((tag) => tags.includes(tag));
}

export const axeEngine: ScanEngine = {
  id: "axe",
  async scan(page, options) {
    // Every rule runs, once. Findings are the violations within the configured tags, exactly as a tag
    // filter would give; the rest are kept so a fix that trips a best-practice rule is still noticed.
    let builder = new AxeBuilder({ page });
    for (const selector of options.include) builder = builder.include(selector);
    for (const selector of options.exclude) builder = builder.exclude(selector);
    const results = await builder.analyze();
    const inside = results.violations.filter((violation) => withinTags(violation.tags, options.tags));
    const outside = results.violations.filter((violation) => !withinTags(violation.tags, options.tags));
    return {
      engineVersion: results.testEngine.version,
      findings: fromAxeViolations(inside),
      otherFindings: fromAxeViolations(outside),
      incomplete: fromAxeViolations(results.incomplete),
    };
  },
};
