import { describe, expect, it } from "vitest";

import { hebrewShare } from "./columnSplit";

describe("hebrewShare", () => {
  it("follows how much room each language needs", () => {
    expect(hebrewShare(400, 600)).toBeCloseTo(0.4);
    expect(hebrewShare(350, 650)).toBeCloseTo(0.35);
  });

  it("splits evenly when the widths match, as with uniform boxes", () => {
    expect(hebrewShare(500, 500)).toBe(0.5);
  });

  it("stays put for a small change in the text", () => {
    expect(hebrewShare(410, 600)).toBe(hebrewShare(395, 600));
  });

  it("keeps both columns readable", () => {
    expect(hebrewShare(100, 900)).toBe(0.35);
    expect(hebrewShare(900, 100)).toBe(0.5);
    expect(hebrewShare(0, 0)).toBe(0.5);
  });
});
