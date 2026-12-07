import { describe, expect, it } from "vitest";
import {
  CLEAR_SWATCH,
  DEFAULT_BORDER_COLOR,
  FALLBACK_SWATCH_GROUPS,
  hasBorderColor,
  indicatorColor,
} from "./colors";

describe("hasBorderColor", () => {
  it("is false when no border colour is stored", () => {
    expect(hasBorderColor(undefined)).toBe(false);
    expect(hasBorderColor("")).toBe(false);
    expect(hasBorderColor(CLEAR_SWATCH)).toBe(false);
  });

  it("treats the reserved resting grey (older studies, Smart Highlight) as no border", () => {
    expect(hasBorderColor(DEFAULT_BORDER_COLOR)).toBe(false);
    expect(hasBorderColor(DEFAULT_BORDER_COLOR.toLowerCase())).toBe(false);
  });

  it("treats every palette colour as a real border colour", () => {
    FALLBACK_SWATCH_GROUPS.flat()
      .filter((color) => color !== CLEAR_SWATCH)
      .forEach((color) => expect(hasBorderColor(color)).toBe(true));
  });
});

describe("indicatorColor", () => {
  it("ticks No color when nothing is stored", () => {
    expect(indicatorColor(undefined, "fill")).toBe(CLEAR_SWATCH);
    expect(indicatorColor(undefined, "border")).toBe(CLEAR_SWATCH);
    expect(indicatorColor(undefined, "text")).toBe(CLEAR_SWATCH);
  });

  it("ticks white, grey and #525252 as real colours when they are stored", () => {
    expect(indicatorColor("#FFFFFF", "fill")).toBe("#FFFFFF");
    expect(indicatorColor("#525252", "text")).toBe("#525252");
    expect(indicatorColor("#d8d8d8", "border")).toBe("#D8D8D8");
  });

  it("ticks No color for the reserved resting border grey", () => {
    expect(indicatorColor(DEFAULT_BORDER_COLOR, "border")).toBe(CLEAR_SWATCH);
  });
});

describe("palette", () => {
  it("does not offer the reserved resting border grey as a swatch", () => {
    expect(FALLBACK_SWATCH_GROUPS.flat()).not.toContain(DEFAULT_BORDER_COLOR);
  });

  it("ends with the No color swatch in the bottom-right corner", () => {
    expect(FALLBACK_SWATCH_GROUPS.at(-1)?.at(-1)).toBe(CLEAR_SWATCH);
  });
});
