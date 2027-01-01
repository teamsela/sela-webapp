import { describe, expect, it } from "vitest";

import { draggedWidth, MIN_READING_WIDTH, parallelProseWidth, readingWidthVariables, widthToReach } from "./readingWidth";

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
    expect(readingWidthVariables(1000, "prose", [false])["--stanza-limit"]).not.toContain("/ 2");
  });

  it("widens short text only once the user chooses a width", () => {
    expect(readingWidthVariables(undefined)["--stanza-min"]).toBe("0px");
    expect(readingWidthVariables(1000)["--stanza-min"]).toBe("1000px");
    expect(readingWidthVariables(1000, "poetry")["--stanza-most"]).toBe("1000px");
  });

  it("fills the screen with side-by-side stanzas together, not with each of them", () => {
    const variables = readingWidthVariables("full", "poetry");
    expect(variables["--stanza-min"]).toBe("0px");
    expect(variables["--stanza-grow"]).toBe("1");
    expect(variables["--row-min"]).not.toBe("0px");
  });

  it("with a width in pixels too, never makes side-by-side stanzas longer together than at full width", () => {
    for (const kind of ["poetry", "prose"] as const) {
      const { "--stanza-most": most, "--reading-width": _reading, ...full } = readingWidthVariables("full", kind, [false, false, true]);
      const { "--stanza-most": dragged, "--reading-width": _dragged, ...pixels } = readingWidthVariables(1500, kind, [false, false, true]);
      expect(pixels).toEqual(full);
      expect(dragged).toBe("1500px");
      expect(parseInt(most)).toBeGreaterThan(10000);
    }
  });

  it("has prose fill its stanza once the user chooses a width, so poetry can't leave it narrower", () => {
    expect(readingWidthVariables(undefined)["--prose-fills"]).toBe("0");
    expect(readingWidthVariables(480)["--prose-fills"]).toBe("1");
    expect(readingWidthVariables("full", "prose")["--prose-fills"]).toBe("1");
  });

  it("at full width shares the screen equally, unless the stanzas can't all fit", () => {
    // Worked out as the browser would, in a 1900px window, with and without a side panel.
    const limits = (collapsed: boolean[], screen: number) => ["--stanza-limit", "--prose-limit"].map((name): number => new Function("min", "max", "return " + readingWidthVariables("full", "prose", collapsed)[name]
      .replaceAll("var(--screen-width, 100vw)", String(screen)).replaceAll("var(--window-width, 100vw)", "1900").replaceAll("px", ""))(Math.min, Math.max));
    expect(limits([false, false, false], 1900)).toEqual([628, 400]);
    expect(limits([false, true, false], 1900)).toEqual([919, 400]);
    expect(limits([false, false, false, false], 1300)).toEqual([400, 400]);
    expect(limits(Array(7).fill(false), 1900)).toEqual([1884, 1884]);
  });

  it("beside others, lets short poetry get narrower than prose", () => {
    const variables = readingWidthVariables(280, "prose");
    expect(variables["--stanza-most"]).toBe("280px");
    expect(variables["--reading-width"]).toBe("400px");
    expect(readingWidthVariables(280)["--reading-width"]).toBe("280px");
  });

  it("in parallel, is no wider than the width chosen or the poetry, whichever is more", () => {
    // The CSS, worked out as the browser would on a 1600px screen.
    const px = (css: string, reading: number, fills: number): number => new Function("min", "max", "return " + css
      .replaceAll("var(--reading-width)", String(reading)).replaceAll("var(--prose-fills)", String(fills))
      .replaceAll("var(--screen-width, 100vw)", "1600").replaceAll("px", ""))(Math.min, Math.max);
    for (const [hebrew, english] of [[0, 0], [200, 300], [400, 300], [200, 600], [500, 700]])
      for (const share of [0.36, 0.45, 0.5])
        for (const reading of [480, 800, 1200])
          for (const fills of [0, 1]) {
            const passage = Math.max(hebrew, px(parallelProseWidth(share, 100, hebrew, english), reading, fills))
              + Math.max(english, px(parallelProseWidth(1 - share, 100, english, hebrew), reading, fills)) + 100;
            expect(passage).toBeLessThanOrEqual(Math.max(reading, hebrew + english + 100) + 0.01);
          }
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
