import type { Finding } from "@ariamend/core";
import type { Page } from "playwright";

/** How one finding's element looked in one scan. Compared before and after a fix. */
export interface ElementState {
  /** False when the element could not be found again. */
  found: boolean;
  /** True when the selector reaches into a frame or shadow root, which these checks cannot follow. Not judged. */
  unknown?: boolean;
  visible: boolean;
  /** False when the element sits inside aria-hidden="true" or inert, out of reach of assistive technology. */
  exposed: boolean;
  width: number;
  height: number;
  /** PNG of the element alone. */
  image?: Buffer;
}

/** Element states keyed by the fingerprint of the finding they belong to. */
export type ElementStates = ReadonlyMap<string, ElementState>;

const MAX_IMAGE_SIDE = 1600;
const NOT_FOUND: ElementState = { found: false, visible: false, exposed: false, width: 0, height: 0 };

/** A second way to find the element when its selector no longer matches: its tag and classes. */
export function fallbackSelector(snippet: string): string | undefined {
  const tag = /^<([a-z][\w-]*)/i.exec(snippet)?.[1];
  const classes = (/\sclass="([^"]*)"/.exec(snippet)?.[1] ?? "").split(/\s+/).filter((name) => /^[\w-]+$/.test(name));
  if (!tag || classes.length === 0) return undefined;
  return `${tag.toLowerCase()}.${classes.join(".")}`;
}

export async function captureElement(page: Page, finding: Finding): Promise<ElementState> {
  if (/\s\|\s|>>>/.test(finding.selector))
    return { ...NOT_FOUND, found: true, unknown: true, visible: true, exposed: true };

  for (const selector of [finding.selector, fallbackSelector(finding.htmlSnippet)]) {
    if (selector === undefined) continue;
    const locator = page.locator(selector);
    let matches: number;
    try {
      matches = await locator.count();
    } catch {
      continue;
    }
    // A selector that now matches several elements cannot say which one was fixed.
    if (matches !== 1) continue;

    const state = await locator.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const styled =
        typeof element.checkVisibility === "function"
          ? element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
          : true;
      return {
        visible: styled && rect.width > 0 && rect.height > 0,
        exposed: element.closest('[aria-hidden="true"], [inert]') === null,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    });
    let image: Buffer | undefined;
    if (state.visible && state.width <= MAX_IMAGE_SIDE && state.height <= MAX_IMAGE_SIDE) {
      image = await locator.screenshot({ animations: "disabled", caret: "hide", timeout: 3000 }).catch(() => undefined);
    }
    return { found: true, ...state, ...(image ? { image } : {}) };
  }
  return NOT_FOUND;
}
