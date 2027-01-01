import { describe, expect, it } from "vitest";

import type { StropheProps } from "./data";
import { verseRange } from "./verseRange";

const strophe = (...verses: [chapter: number, verse: number][]) =>
  ({ lines: verses.map(([chapter, verse]) => ({ words: [{ chapter, verse }] })) }) as unknown as StropheProps;

describe("verseRange", () => {
  it("names one verse, or the first and last", () => {
    expect(verseRange([strophe([51, 4], [51, 4])])).toBe("4");
    expect(verseRange([strophe([51, 10], [51, 11], [51, 12])])).toBe("10–12");
    expect(verseRange([strophe([51, 10]), strophe([51, 13], [51, 15])])).toBe("10–15");
  });

  it("adds the chapters only across two of them", () => {
    expect(verseRange([strophe([1, 31], [2, 3])])).toBe("1:31–2:3");
  });

  it("is empty without words", () => {
    expect(verseRange([])).toBe("");
  });
});
