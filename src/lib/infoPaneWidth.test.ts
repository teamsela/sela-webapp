import { describe, expect, it } from "vitest";

import { infoPaneWidth } from "./infoPaneWidth";

describe("infoPaneWidth", () => {
  it("opens as wide as the passage leaves room for", () => {
    expect(infoPaneWidth(1280, null)).toBe(432);
    expect(infoPaneWidth(1440, null)).toBe(480);
    expect(infoPaneWidth(1920, null)).toBe(576);
  });

  it("stays usable on a small screen, and takes at most half of it", () => {
    expect(infoPaneWidth(1100, null)).toBe(360);
    expect(infoPaneWidth(390, null)).toBe(195);
  });

  it("keeps the width it was dragged to, from a quarter to half of the screen", () => {
    expect(infoPaneWidth(1440, 400)).toBe(400);
    expect(infoPaneWidth(1440, 100)).toBe(360);
    expect(infoPaneWidth(1440, 1000)).toBe(720);
  });
});
