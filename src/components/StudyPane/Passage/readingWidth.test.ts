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

  it("stops side-by-side prose at half the screen only until the user chooses a width", () => {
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
});
