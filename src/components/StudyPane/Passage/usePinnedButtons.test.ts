import { describe, expect, it } from "vitest";

import { pinShift } from "./usePinnedButtons";

const screen = { left: 0, right: 1000 };

describe("pinShift", () => {
  it("leaves the buttons alone when their box fits the screen", () => {
    expect(pinShift({ left: 1100, right: 1160 }, { left: 700, right: 1170 }, screen)).toBe(0);
  });

  it("brings the buttons of a wider box to the screen's right edge", () => {
    expect(pinShift({ left: 3900, right: 3960 }, { left: 10, right: 3970 }, screen)).toBe(996 - 3960);
  });

  it("puts them back in their own place once that is on screen", () => {
    expect(pinShift({ left: 900, right: 960 }, { left: -2000, right: 970 }, screen)).toBe(0);
  });

  it("keeps them inside a box that has only just come into view", () => {
    expect(pinShift({ left: 3900, right: 3960 }, { left: 980, right: 3970 }, screen)).toBe(984 - 3900);
  });

  it("mirrors all of it for Hebrew, whose buttons are at the left", () => {
    expect(pinShift({ left: -2960, right: -2900 }, { left: -2970, right: 990 }, screen)).toBe(4 + 2960);
    expect(pinShift({ left: 40, right: 100 }, { left: 30, right: 3000 }, screen)).toBe(0);
  });
});
