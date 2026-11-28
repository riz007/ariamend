import type { Finding, ScanFailure, ScannedCheckpoint } from "@ariamend/core";
import type { ElementStates } from "../element-state.js";
import type { GateResult } from "../types.js";

export interface RescanInput {
  findings: readonly Finding[];
  scanned: readonly ScannedCheckpoint[];
  failures: readonly ScanFailure[];
  /** Violations of rules outside the configured tags. A fix must not add any. */
  otherFindings?: readonly Finding[];
  /** Results that need a person to check. A finding must not move here instead of clearing. */
  incomplete?: readonly Finding[];
  /** States of finding elements, keyed by finding fingerprint. */
  elements?: ElementStates;
}

// A fix that adds or removes a sibling shifts :nth-child positions, so fingerprints of untouched
// findings change. Counting by this shape instead keeps those stable, while a finding that moves to
// a different kind of element still shows up as new.
function shape(finding: Finding): string {
  const selector = finding.normalizedSelector.replace(/:nth-(?:child|of-type)\(\d+\)/g, "");
  return [finding.ruleId, finding.target, finding.checkpoint, selector].join(" | ");
}

function count(findings: readonly Finding[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const finding of findings) counts.set(shape(finding), (counts.get(shape(finding)) ?? 0) + 1);
  return counts;
}

/**
 * Compare scans of the same checkpoints from before and after a fix.
 * Passes when the after scan really ran, fewer of the group's findings remain, and nothing new is reported.
 */
export function rescanGate(group: readonly Finding[], before: RescanInput, after: RescanInput): GateResult {
  const fail = (detail: string): GateResult => ({ gate: "rescan", passed: false, detail });

  // An empty result from a page that crashed or a journey that never reached its checkpoint is not a fix.
  if (after.failures.length > 0) {
    const first = after.failures[0];
    return fail(`The page could not be scanned after the change (${first?.target}: ${first?.message})`);
  }
  const reached = new Set(after.scanned.map((item) => `${item.target} | ${item.checkpoint}`));
  const missed = before.scanned.filter((item) => !reached.has(`${item.target} | ${item.checkpoint}`));
  if (missed.length > 0) {
    return fail(`The scan after the change did not reach ${missed[0]?.target} (${missed[0]?.checkpoint})`);
  }

  // A finding that disappears because its element was hidden, or was put out of reach of assistive
  // technology, has not been fixed, however the scan reads it. An element the selector no longer finds is
  // not judged: a new <label> before an input shifts :nth-child, and the safety gate already rejects removals.
  for (const finding of group) {
    const was = before.elements?.get(finding.fingerprint);
    const now = after.elements?.get(finding.fingerprint);
    if (!was || !now || was.unknown || !was.found || now.unknown || !now.found) continue;
    const where = `${finding.selector} on ${finding.target}`;
    if (was.visible && !now.visible)
      return fail(`The element is no longer visible (${where}). Fix it instead of hiding it`);
    if (was.exposed && !now.exposed) {
      return fail(
        `The element is now inside aria-hidden or inert (${where}). Fix it instead of hiding it from assistive technology`,
      );
    }
  }

  // A finding whose rule now reports "needs review" on the same element has moved out of sight, not cleared.
  const undecided = count(after.incomplete ?? []);
  const undecidedBefore = count(before.incomplete ?? []);
  const moved = group.find(
    (finding) => (undecided.get(shape(finding)) ?? 0) > (undecidedBefore.get(shape(finding)) ?? 0),
  );
  if (moved) {
    return fail(
      `The change turned ${moved.ruleId} on ${moved.selector} into a result that needs a person to check, rather than clearing it`,
    );
  }

  // Rules outside the configured tags count too, so a fix cannot trade a reported finding for an unreported one.
  const was = count([...before.findings, ...(before.otherFindings ?? [])]);
  const now = count([...after.findings, ...(after.otherFindings ?? [])]);

  const regressions = [...now]
    .map(([key, has]) => ({ key, extra: has - (was.get(key) ?? 0) }))
    .filter((item) => item.extra > 0)
    .sort((a, b) => (a.key < b.key ? -1 : 1));
  if (regressions.length > 0) {
    const list = regressions.map((item) => `${item.extra} x ${item.key}`).join("\n");
    return fail(
      `The change introduced or exposed new findings. Fix these too, without undoing the original fix:\n${list}`,
    );
  }

  const shapes = new Set(group.map(shape));
  const total = (counts: Map<string, number>) => [...shapes].reduce((sum, key) => sum + (counts.get(key) ?? 0), 0);
  const had = total(was);
  const has = total(now);
  if (had === 0) return fail("The findings were not present in the scan taken before the fix");
  if (has >= had) return fail(`${has} of ${had} finding(s) are still reported`);

  const remaining = has > 0 ? `, ${has} still reported` : "";
  return { gate: "rescan", passed: true, detail: `${had - has} of ${had} finding(s) cleared${remaining}` };
}
