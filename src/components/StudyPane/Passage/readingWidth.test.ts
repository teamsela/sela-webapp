import { describe, expect, it } from "vitest";

import { draggedWidth, MIN_READING_WIDTH, readingWidthVariables } from "./readingWidth";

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

  it("stops side-by-side stanzas at half the screen only until the user chooses a width", () => {
    expect(readingWidthVariables(undefined, true)["--stanza-limit"]).toContain("/ 2");
    expect(readingWidthVariables(undefined, false)["--stanza-limit"]).not.toContain("/ 2");
    expect(readingWidthVariables(1000, true)["--stanza-limit"]).not.toContain("/ 2");
  });
});
