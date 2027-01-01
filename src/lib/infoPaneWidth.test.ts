import { describe, expect, it } from "vitest";

import { infoPaneWidth, roomBesidePanel, stopAtPassage } from "./infoPaneWidth";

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

  it("opens narrower when that keeps poetry from scrolling sideways, and only then", () => {
    expect(infoPaneWidth(1280, null, 894)).toBe(370);
    expect(infoPaneWidth(1440, null, 894)).toBe(480);
    expect(infoPaneWidth(1280, null, 1300)).toBe(432);
    expect(infoPaneWidth(1920, null, 1488)).toBe(576);
    expect(infoPaneWidth(1280, 500, 894)).toBe(500);
  });

  it("stops at the longest line of poetry when dragged, unless pulled on", () => {
    expect(stopAtPassage(500, 1440, 894)).toBe(500);
    expect(stopAtPassage(560, 1440, 894)).toBe(530);
    expect(stopAtPassage(600, 1440, 894)).toBe(600);
    expect(stopAtPassage(560, 1440, undefined)).toBe(560);
  });

  it("leaves room for text at its reading width", () => {
    expect(roomBesidePanel(1280)).toBeGreaterThanOrEqual(800);
    expect(roomBesidePanel(1440)).toBe(928);
  });

  it("keeps the width it was dragged to, from a quarter to half of the screen", () => {
    expect(infoPaneWidth(1440, 400)).toBe(400);
    expect(infoPaneWidth(1440, 100)).toBe(360);
    expect(infoPaneWidth(1440, 1000)).toBe(720);
  });
});
