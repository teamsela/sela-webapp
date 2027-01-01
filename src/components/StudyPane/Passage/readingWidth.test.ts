import { describe, expect, it } from "vitest";

import { draggedWidth, MIN_READING_WIDTH, readingWidthVariables, widthToReach } from "./readingWidth";

describe("reading width", () => {
  it("follows the drag, down to a width that can still be read", () => {
    expect(draggedWidth(912.4, 1424)).toBe(912);
    expect(draggedWidth(100, 1424)).toBe(MIN_READING_WIDTH);
    expect(draggedWidth(100, 400)).toBe(400);
  });

  it("fills the screen when dragged to its edge", () => {
    expect(draggedWidth(1410, 1424)).toBe("full");
    expect(draggedWidth(3000, 1424)).toBe("full");
  });

  it("stops side-by-side prose at half the room only until the user chooses a width", () => {
    expect(readingWidthVariables(undefined, "prose")["--stanza-limit"]).toContain("/ 2");
    expect(readingWidthVariables(undefined, "poetry")["--stanza-limit"]).not.toContain("/ 2");
    expect(readingWidthVariables(undefined)["--stanza-limit"]).not.toContain("/ 2");
    expect(readingWidthVariables(1000, "prose")["--stanza-limit"]).not.toContain("/ 2");
  });

  it("widens short text only once the user chooses a width", () => {
    expect(readingWidthVariables(undefined)["--stanza-min"]).toBe("0px");
    expect(readingWidthVariables(1000)["--stanza-min"]).toBe("1000px");
    expect(readingWidthVariables(1000, "poetry")["--stanza-min"]).toBe("1000px");
  });

  it("fills the screen with side-by-side stanzas together, not with each of them", () => {
    const variables = readingWidthVariables("full", "poetry");
    expect(variables["--stanza-min"]).toBe("0px");
    expect(variables["--stanza-grow"]).toBe("1");
    expect(variables["--row-min"]).not.toBe("0px");
  });

  it("has prose fill its stanza once the user chooses a width, so poetry can't leave it narrower", () => {
    expect(readingWidthVariables(undefined)["--prose-fills"]).toBe("0");
    expect(readingWidthVariables(480)["--prose-fills"]).toBe("1");
    expect(readingWidthVariables("full", "prose")["--prose-fills"]).toBe("0");
  });

  it("beside others, lets short poetry get narrower than prose", () => {
    const variables = readingWidthVariables(280, "prose");
    expect(variables["--stanza-min"]).toBe("280px");
    expect(variables["--reading-width"]).toBe("400px");
    expect(readingWidthVariables(280)["--reading-width"]).toBe("280px");
  });

  it("stops where a line of poetry stops the stanza", () => {
    expect(draggedWidth(100, 1424, 714)).toBe(714);
  });

  it("puts the edge of a stanza in a row where it is dragged to", () => {
    const [prose, poem, collapsed] = [{ width: 400, open: true }, { width: 600, open: true }, { width: 80, open: false }];
    expect(widthToReach(700, [prose], 400, 1400)).toBeCloseTo(700, 0);
    // The poem keeps its 600 until the others get wider than that.
    expect(widthToReach(1100, [prose, poem], 400, 1400)).toBeCloseTo(500, 0);
    expect(widthToReach(1400, [prose, poem], 400, 1400)).toBeCloseTo(700, 0);
    expect(widthToReach(1080, [collapsed, prose, prose], 400, 1400)).toBeCloseTo(500, 0);
    expect(widthToReach(100, [prose], 400, 1400)).toBe(400);
    expect(widthToReach(3000, [prose], 400, 1400)).toBe(1400);
  });
});
