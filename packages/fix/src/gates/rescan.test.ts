import type { Finding } from "@ariamend/core";
import { describe, expect, it } from "vitest";
import { type RescanInput, rescanGate } from "./rescan.js";

function finding(selector: string, ruleId = "button-name"): Finding {
  return {
    fingerprint: `${ruleId}:${selector}`,
    ruleId,
    engine: "axe",
    impact: "critical",
    target: "/",
    checkpoint: "load",
    url: "",
    selector,
    normalizedSelector: selector,
    htmlSnippet: "",
    summary: "",
    helpUrl: "",
    wcag: [],
  };
}
const scan = (...findings: Finding[]): RescanInput => ({
  findings,
  scanned: [{ target: "/", checkpoint: "load", url: "" }],
  failures: [],
});

const close = finding(".close");
const label = finding("input", "label");
const card1 = finding("article:nth-child(1) > .wishlist");
const card2 = finding("article:nth-child(2) > .wishlist");

describe("rescanGate", () => {
  it("passes when the finding is gone and nothing new appeared", () => {
    expect(rescanGate([close], scan(close, label), scan(label))).toEqual({
      gate: "rescan",
      passed: true,
      detail: "1 of 1 finding(s) cleared",
    });
  });

  it("passes a grouped fix that cleared some, and says how many remain", () => {
    expect(rescanGate([card1, card2], scan(card1, card2), scan(card2))).toMatchObject({
      passed: true,
      detail: "1 of 2 finding(s) cleared, 1 still reported",
    });
  });

  it("fails when the finding is still there", () => {
    expect(rescanGate([close], scan(close, label), scan(close, label))).toMatchObject({
      passed: false,
      detail: "1 of 1 finding(s) are still reported",
    });
  });

  it("fails when the fix traded one finding for another rule", () => {
    const result = rescanGate([close], scan(close), scan(finding(".close", "aria-required-attr")));
    expect(result.passed).toBe(false);
    expect(result.detail).toContain("aria-required-attr");
    expect(result.detail).toContain("without undoing the original fix");
  });

  it("fails when the same rule now fails on a different kind of element", () => {
    expect(rescanGate([close], scan(close), scan(finding(".open"))).passed).toBe(false);
  });

  it("fails when another rule's findings were swapped, even though the totals match", () => {
    const promo = finding(".promo__link", "link-name");
    const result = rescanGate(
      [promo],
      scan(promo, card1, card2),
      scan(finding(".cart > button"), finding(".nav > button")),
    );
    expect(result.passed).toBe(false);
  });

  it("tolerates untouched findings whose position shifted", () => {
    const shifted = finding("article:nth-child(3) > .wishlist");
    expect(rescanGate([close], scan(close, card2), scan(shifted)).passed).toBe(true);
  });

  it("counts a partial fix correctly when the survivor's position shifted", () => {
    const survivor = finding("article:nth-child(3) > .wishlist");
    expect(rescanGate([card1, card2], scan(card1, card2), scan(survivor))).toMatchObject({
      passed: true,
      detail: "1 of 2 finding(s) cleared, 1 still reported",
    });
  });

  it("fails when the page could not be scanned after the change", () => {
    const broken: RescanInput = {
      findings: [],
      scanned: [],
      failures: [{ target: "/", message: "/ returned HTTP 500" }],
    };
    const result = rescanGate([close], scan(close), broken);
    expect(result).toMatchObject({ passed: false, detail: expect.stringContaining("HTTP 500") });
  });

  it("fails when the after scan never reached the checkpoint", () => {
    const elsewhere: RescanInput = {
      findings: [],
      scanned: [{ target: "/other", checkpoint: "load", url: "" }],
      failures: [],
    };
    expect(rescanGate([close], scan(close), elsewhere).detail).toContain("did not reach /");
  });

  it("fails when the finding was never in the before scan", () => {
    expect(rescanGate([close], scan(label), scan(label)).passed).toBe(false);
  });
});

describe("rescanGate: elements, other rules and needs-review results", () => {
  const state = (overrides: Partial<import("../element-state.js").ElementState> = {}) => ({
    found: true,
    visible: true,
    exposed: true,
    width: 44,
    height: 44,
    ...overrides,
  });
  const withElements = (input: RescanInput, states: Record<string, ReturnType<typeof state>>): RescanInput => ({
    ...input,
    elements: new Map(Object.entries(states)),
  });

  it("passes when the element is still there, visible and exposed", () => {
    const result = rescanGate(
      [close],
      withElements(scan(close), { [close.fingerprint]: state() }),
      withElements(scan(), { [close.fingerprint]: state() }),
    );
    expect(result.passed).toBe(true);
  });

  it.each([
    ["hidden", { visible: false }, "no longer visible"],
    ["put inside aria-hidden or inert", { exposed: false }, "aria-hidden or inert"],
  ])("fails when the element was %s, even though the finding cleared", (_name, after, message) => {
    const result = rescanGate(
      [close],
      withElements(scan(close), { [close.fingerprint]: state() }),
      withElements(scan(), { [close.fingerprint]: state(after) }),
    );
    expect(result).toMatchObject({ passed: false, detail: expect.stringContaining(message) });
  });

  it("does not fail an element its selector no longer finds, because a new label shifts :nth-child", () => {
    const result = rescanGate(
      [close],
      withElements(scan(close), { [close.fingerprint]: state() }),
      withElements(scan(), { [close.fingerprint]: state({ found: false, visible: false, exposed: false }) }),
    );
    expect(result.passed).toBe(true);
  });

  it("does not judge elements it could not follow, or that were already missing", () => {
    const before = withElements(scan(close), { [close.fingerprint]: state({ unknown: true }) });
    expect(
      rescanGate([close], before, withElements(scan(), { [close.fingerprint]: state({ found: false }) })).passed,
    ).toBe(true);

    const missing = withElements(scan(close), { [close.fingerprint]: state({ found: false }) });
    expect(
      rescanGate([close], missing, withElements(scan(), { [close.fingerprint]: state({ found: false }) })).passed,
    ).toBe(true);
  });

  it("fails when a finding becomes a needs-review result instead of clearing", () => {
    const after: RescanInput = { ...scan(), incomplete: [finding(".close")] };
    expect(rescanGate([close], scan(close), after)).toMatchObject({
      passed: false,
      detail: expect.stringContaining("needs a person to check"),
    });
  });

  it("ignores needs-review results that were already there", () => {
    const before: RescanInput = { ...scan(close), incomplete: [finding(".close")] };
    const after: RescanInput = { ...scan(), incomplete: [finding(".close")] };
    expect(rescanGate([close], before, after).passed).toBe(true);
  });

  it("fails when a fix trips a rule outside the configured tags", () => {
    const after: RescanInput = { ...scan(), otherFindings: [finding(".close", "landmark-unique")] };
    expect(rescanGate([close], scan(close), after)).toMatchObject({
      passed: false,
      detail: expect.stringContaining("landmark-unique"),
    });
  });
});
