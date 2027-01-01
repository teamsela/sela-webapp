import { describe, expect, it } from "vitest";

import type { StanzaProps } from "./data";
import { passageVerses } from "./passageVerses";

type Verse = number | [chapter: number, verse: number];
/** A stanza from the verses of each strophe's lines. */
const stanza = (...strophes: Verse[][]) => ({
  strophes: strophes.map((verses) => ({
    lines: verses.map((verse) => {
      const [chapter, number] = typeof verse === "number" ? [52, verse] : verse;
      return { words: [{ chapter, verse: number }, { chapter, verse: number }] };
    }),
  })),
}) as unknown as StanzaProps;

describe("passageVerses", () => {
  it("names one verse, or the first and last", () => {
    expect(passageVerses([stanza([4, 4], [5, 6, 7]), stanza([8])])).toEqual([
      { stanza: "4-7", strophes: ["4", "5-7"] },
      { stanza: "8", strophes: ["8"] },
    ]);
  });

  it("gives letters to the parts of a verse that strophes divide", () => {
    expect(passageVerses([stanza([1]), stanza([1, 2, 3], [4, 5], [5], [6, 7])])).toEqual([
      { stanza: "1a", strophes: ["1a"] },
      { stanza: "1b-7", strophes: ["1b-3", "4-5a", "5b", "6-7"] },
    ]);
  });

  it("uses the strophes' letters for a stanza, and none when it holds the whole verse", () => {
    expect(passageVerses([stanza([5], [5]), stanza([5, 6]), stanza([7], [7])])).toEqual([
      { stanza: "5a-b", strophes: ["5a", "5b"] },
      { stanza: "5c-6", strophes: ["5c-6"] },
      { stanza: "7", strophes: ["7a", "7b"] },
    ]);
  });

  it("adds the chapters only across two of them, and keeps same-numbered verses apart", () => {
    expect(passageVerses([stanza([[1, 3]], [[1, 31], [2, 3]])])).toEqual([
      { stanza: "1:3-2:3", strophes: ["3", "1:31-2:3"] },
    ]);
  });

  it("is empty without words", () => {
    expect(passageVerses([stanza([])])).toEqual([{ stanza: "", strophes: [""] }]);
  });
});
