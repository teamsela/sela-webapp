import { describe, expect, it } from "vitest";

import { hebrewShare, type VerseWidths } from "./columnSplit";

const words = (count: number, width: number) => Array.from({ length: count }, () => width);
const verse = (hebrew: number[], english: number[]): VerseWidths => ({
  hebrew: [{ words: hebrew, indent: 0 }],
  english: [{ words: english, indent: 0 }],
});

describe("hebrewShare", () => {
  it("gives Hebrew just the room it needs to wrap to as many rows as English", () => {
    // English takes two rows up to 0.49. Hebrew needs 480 to take two, not three.
    const verses = [verse(words(12, 80), words(12, 85))];
    expect(hebrewShare(verses, 1000)).toBe(0.48);
  });

  it("goes by the most verses, not the odd one out", () => {
    const usual = verse(words(12, 80), words(12, 85));
    const oddOne = verse(words(4, 100), words(5, 116)); // matches only up to 0.42
    expect(hebrewShare([usual, usual, usual, oddOne], 1000)).toBe(0.48);
  });

  it("allows for the indent of a wrapped line", () => {
    const verses = [{ hebrew: [{ words: [230, 230, 230, 230], indent: 32 }], english: [{ words: [500, 500], indent: 0 }] }];
    expect(hebrewShare(verses, 1000)).toBe(0.5); // 32 + 230 + 230 needs 492
  });

  it("allows for a first row that stops short of the buttons", () => {
    // With the gap English takes two rows at any split, so Hebrew may as well too.
    const beside = (firstRowGap: number): VerseWidths => ({
      hebrew: [{ words: [240, 240], indent: 0 }],
      english: [{ words: [250, 250], indent: 0, firstRowGap }],
    });
    expect(hebrewShare([beside(0)], 1000)).toBe(0.48);
    expect(hebrewShare([beside(150)], 1000)).toBe(0.45);
  });

  it("shortens only the first row", () => {
    // One word fits beside the gap and five below it: two rows. Hebrew needs 480 for two.
    const english = [{ words: words(6, 100), indent: 0, firstRowGap: 400 }];
    const hebrew = [{ words: words(4, 240), indent: 0 }];
    expect(hebrewShare([{ hebrew, english }], 1000)).toBe(0.48);
  });

  it("stays at the usual split when nothing wraps", () => {
    expect(hebrewShare([verse(words(3, 40), words(3, 60))], 1000)).toBe(0.45);
    expect(hebrewShare([], 1000)).toBe(0.45);
  });

  it("splits evenly for equal words, as with uniform boxes", () => {
    const equal = verse(words(20, 100), words(20, 100));
    expect(hebrewShare([equal, equal], 1000)).toBe(0.5);
  });
});
