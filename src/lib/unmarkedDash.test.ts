import { describe, expect, it } from "vitest";
import { UNMARKED_DARK_OUTLINE, UNMARKED_DARK_OUTLINE_ON_DARK, unmarkedDashColor } from "./unmarkedDash";

describe("unmarkedDashColor", () => {
  it("gives dark chips (2ms) mid grey on light boxes, light grey on dark ones", () => {
    expect(unmarkedDashColor("#303F9F", "#FFFFFF", "#FFFFFF")).toBe(UNMARKED_DARK_OUTLINE);
    expect(unmarkedDashColor("#303F9F", "#FFFFFF", "#BBDEFB")).toBe(UNMARKED_DARK_OUTLINE);
    expect(unmarkedDashColor("#303F9F", "#FFFFFF", "#3F51B5")).toBe(UNMARKED_DARK_OUTLINE_ON_DARK);
  });

  it("keeps a light chip's own colour when it stands out from the box", () => {
    expect(unmarkedDashColor("#64B5F6", "#525252", "#FFFFFF")).toBe("#64B5F6");
    expect(unmarkedDashColor("#64B5F6", "#525252", "#3F51B5")).toBe("#64B5F6");
  });

  it("deepens a light chip that would melt into a box of the same hue", () => {
    expect(unmarkedDashColor("#64B5F6", "#525252", "#BBDEFB")).toBe("#3c6d94");
  });

  it("treats an unreadable box colour as white", () => {
    expect(unmarkedDashColor("#64B5F6", "#525252", "transparent")).toBe("#64B5F6");
  });
});
