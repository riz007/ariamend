import type { Page } from "playwright";
import { VISUAL_CHANGE_EXPECTED } from "../rule-tiers.js";
import type { GateResult } from "../types.js";

// Per-channel tolerance, so antialiasing noise does not count as a change.
const CHANNEL_TOLERANCE = 16;

/**
 * Share of pixels that differ between two PNG screenshots, from 0 to 1.
 * The comparison runs in the browser's canvas, which avoids an image-decoding dependency.
 * Use a blank page: the images are passed in, nothing is loaded from the network.
 */
export async function pixelDiffRatio(
  page: Page,
  before: Buffer,
  after: Buffer,
  area: "union" | "shared" = "union",
): Promise<number> {
  return page.evaluate(
    async ([a, b, tolerance, shared]) => {
      const decode = async (base64: string) => {
        const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
        return createImageBitmap(new Blob([bytes], { type: "image/png" }));
      };
      const [first, second] = await Promise.all([decode(a), decode(b)]);
      // "shared" compares only the area both images cover: an element crop that rounds to one pixel more
      // would otherwise count a whole transparent row as changed. Its size is checked separately.
      const width = shared ? Math.min(first.width, second.width) : Math.max(first.width, second.width);
      const height = shared ? Math.min(first.height, second.height) : Math.max(first.height, second.height);
      if (width === 0 || height === 0) return 1;

      const pixels = (image: ImageBitmap) => {
        const context = new OffscreenCanvas(width, height).getContext("2d");
        if (!context) throw new Error("2d canvas is not available");
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, width, height).data;
      };
      const left = pixels(first);
      const right = pixels(second);

      // A size change leaves transparent padding on one side, which counts as different.
      let different = 0;
      for (let i = 0; i < left.length; i += 4) {
        for (let channel = 0; channel < 4; channel++) {
          if (Math.abs((left[i + channel] as number) - (right[i + channel] as number)) > tolerance) {
            different++;
            break;
          }
        }
      }
      return different / (width * height);
    },
    [before.toString("base64"), after.toString("base64"), CHANNEL_TOLERANCE, area === "shared"] as const,
  );
}

/** One fixed element, before and after. `pixelRatio` is the share of the element's own pixels that changed. */
export interface ElementComparison {
  selector: string;
  before: { width: number; height: number };
  after: { width: number; height: number };
  pixelRatio?: number;
}

// A fix that only adds a name or a role does not change how the element looks at all. Anything above
// noise means visible text, a new size or a broken layout inside the control.
export const ELEMENT_PIXEL_THRESHOLD = 0.05;

function resized(before: number, after: number): boolean {
  return Math.abs(after - before) > Math.max(2, before * 0.1);
}

function elementProblems(elements: readonly ElementComparison[]): string[] {
  const problems: string[] = [];
  for (const element of elements) {
    const { before, after } = element;
    if (resized(before.width, after.width) || resized(before.height, after.height)) {
      problems.push(
        `${element.selector} changed size from ${before.width}x${before.height} to ${after.width}x${after.height}`,
      );
    } else if (element.pixelRatio !== undefined && element.pixelRatio > ELEMENT_PIXEL_THRESHOLD) {
      problems.push(`${(element.pixelRatio * 100).toFixed(1)}% of ${element.selector} looks different`);
    }
  }
  return problems.sort();
}

/**
 * The page and each fixed element must look the same, apart from rules where a visible change is the point.
 * The page-wide ratio catches layout changes; the per-element check catches a broken control too small to
 * move the page-wide number.
 */
export function visualGate(
  ratio: number,
  threshold: number,
  ruleId: string,
  elements: readonly ElementComparison[] = [],
): GateResult {
  const percent = `${(ratio * 100).toFixed(2)}%`;
  const expected = VISUAL_CHANGE_EXPECTED.has(ruleId);
  const problems = elementProblems(elements);
  const pageChanged = ratio > threshold;

  if (!pageChanged && problems.length === 0) {
    const checked = elements.length > 0 ? `, ${elements.length} fixed element(s) unchanged` : "";
    return { gate: "visual", passed: true, detail: `${percent} of pixels changed${checked}` };
  }
  if (expected) {
    const what = [pageChanged ? `${percent} of the page changed` : "", ...problems].filter(Boolean).join("; ");
    return {
      gate: "visual",
      passed: true,
      flagged: true,
      detail: `${what}. A visible change is expected for ${ruleId}: compare the screenshots`,
    };
  }
  if (problems.length > 0) {
    return {
      gate: "visual",
      passed: false,
      detail: `The fixed element must look the same: ${problems.join("; ")}. Add names and roles without visible text or new styling`,
    };
  }
  return {
    gate: "visual",
    passed: false,
    detail: `${percent} of pixels changed, above the ${(threshold * 100).toFixed(2)}% limit. The fix must not change how the page looks`,
  };
}
