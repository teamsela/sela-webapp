import { describe, expect, it } from "vitest";
import { chipBorderColor, DEFAULT_BORDER_COLOR, CLEAR_SWATCH } from "./colors";

describe("chipBorderColor", () => {
  it("a coloured chip with no border of its own takes its fill colour", () => {
    expect(chipBorderColor("#F8BBD0", DEFAULT_BORDER_COLOR)).toBe("#F8BBD0");
    expect(chipBorderColor("#F8BBD0", undefined)).toBe("#F8BBD0");
    expect(chipBorderColor("#F8BBD0", CLEAR_SWATCH)).toBe("#F8BBD0");
  });

  it("keeps a real border colour", () => {
    expect(chipBorderColor("#F06292", "#E91E63")).toBe("#E91E63");
    expect(chipBorderColor(undefined, "#000000")).toBe("#000000");
  });

  it("a blank chip keeps the grey outline", () => {
    expect(chipBorderColor("#FFFFFF", DEFAULT_BORDER_COLOR)).toBe(DEFAULT_BORDER_COLOR);
    expect(chipBorderColor("#ffffff", undefined)).toBe(DEFAULT_BORDER_COLOR);
    expect(chipBorderColor(undefined, undefined)).toBe(DEFAULT_BORDER_COLOR);
  });
});
