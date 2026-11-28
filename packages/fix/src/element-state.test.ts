import { describe, expect, it } from "vitest";
import { fallbackSelector } from "./element-state.js";

describe("fallbackSelector", () => {
  it("builds a tag and class selector from the element's HTML", () => {
    expect(fallbackSelector('<button type="button" class="icon-button cart-drawer__close" data-v-1="">')).toBe(
      "button.icon-button.cart-drawer__close",
    );
  });

  it("gives up without classes, or when a class is not a plain name", () => {
    expect(fallbackSelector("<input>")).toBeUndefined();
    expect(fallbackSelector('<div class="sm:hidden w-[3px]">')).toBeUndefined();
  });
});
