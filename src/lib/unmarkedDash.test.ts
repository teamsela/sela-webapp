import { describe, expect, it } from "vitest";
import { PGN_AFFIX_CHIPS } from "./pgnAffixes";
import { unmarkedDashColor } from "./unmarkedDash";

describe("unmarkedDashColor", () => {
  it("uses the darkest shade of the chip's palette row", () => {
    expect(unmarkedDashColor("#303F9F")).toBe("#1A237E"); // 2ms
    expect(unmarkedDashColor("#64B5F6")).toBe("#0D47A1"); // 3ms
    expect(unmarkedDashColor("#e91e63")).toBe("#880E4F"); // 3cp, any case
  });

  it("gives every PGN affix chip a palette shade", () => {
    for (const chip of PGN_AFFIX_CHIPS) {
      expect(unmarkedDashColor(chip.palette.fill)).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it("darkens a colour that is not in the palette", () => {
    expect(unmarkedDashColor("#808080")).toBe("#3A3A3A");
  });
});
