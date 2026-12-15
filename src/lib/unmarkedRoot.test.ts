import { describe, expect, it } from "vitest";
import { PGN_AFFIX_CHIPS } from "./pgnAffixes";
import { unmarkedBorderColor, unmarkedTintColor } from "./unmarkedRoot";

describe("unmarked root frame colours", () => {
  it("borders with the darkest shade of the chip's palette row", () => {
    expect(unmarkedBorderColor("#1A237E")).toBe("#1A237E"); // 2ms
    expect(unmarkedBorderColor("#64B5F6")).toBe("#0D47A1"); // 3ms
    expect(unmarkedBorderColor("#e91e63")).toBe("#880E4F"); // any case
  });

  it("tints with the lightest shade of the same row", () => {
    expect(unmarkedTintColor("#1A237E")).toBe("#EFF1FF");
    expect(unmarkedTintColor("#64B5F6")).toBe("#E5F3FE");
  });

  it("gives every PGN affix chip a palette border and tint", () => {
    for (const chip of PGN_AFFIX_CHIPS) {
      expect(unmarkedBorderColor(chip.palette.fill)).toMatch(/^#[0-9A-F]{6}$/);
      expect(unmarkedTintColor(chip.palette.fill)).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it("derives shades for a colour that is not in the palette", () => {
    expect(unmarkedBorderColor("#808080")).toBe("#3A3A3A");
    expect(unmarkedTintColor("#808080")).toBe("#F2F2F2");
  });
});
