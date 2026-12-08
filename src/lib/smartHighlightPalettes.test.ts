import { describe, expect, it } from "vitest";

import { CLEAR_SWATCH, DEFAULT_BORDER_COLOR, FALLBACK_SWATCH_GROUPS } from "./colors";
import { LETTER_CHIPS, SOUND_CHIPS } from "./hebrewHighlights";
import { PERSON_GENDER_NUMBER_CHIPS } from "./personGenderNumber";
import { IDENTICAL_WORD_COLOR_PALETTE, identicalWordTextColor } from "./userColorPalette";
import {
  CATEGORY_PALETTE,
  PAUSAL_FILL,
  PAUSAL_TEXT,
  partsOfSpeechPalette,
  verbConjugationPalette,
  verbalStemPalette,
} from "./smartHighlightPalettes";

const SWATCHES = new Set(
  FALLBACK_SWATCH_GROUPS.flat().filter((color) => color !== CLEAR_SWATCH),
);

type Palette = { fill?: string; border?: string; text?: string };

const colorsOf = (palettes: Palette[]) =>
  palettes.flatMap((palette) => [palette.fill, palette.border, palette.text])
    // DEFAULT_BORDER_COLOR is the reserved "no border colour" value, not a colour.
    .filter((color): color is string => !!color && color !== DEFAULT_BORDER_COLOR);

const fillsOf = (palettes: Palette[]) =>
  palettes.map((palette) => palette.fill).filter((fill): fill is string => !!fill);

const TOOLS: Record<string, Palette[]> = {
  "Sounds & letters": [...SOUND_CHIPS, ...LETTER_CHIPS].map((chip) => chip.palette),
  "Person, gender, number": PERSON_GENDER_NUMBER_CHIPS.map(({ fill, text }) => ({ fill, text })),
  "Parts of speech": Object.values(partsOfSpeechPalette),
  "Verb conjugation": Object.values(verbConjugationPalette),
  "Verbal stem": Object.values(verbalStemPalette),
  "Structure accents": Object.values(CATEGORY_PALETTE),
  "Pausal forms": [{ fill: PAUSAL_FILL, text: PAUSAL_TEXT }],
  "Motif identical words": IDENTICAL_WORD_COLOR_PALETTE.map((fill) => ({ fill })),
};

describe("Smart Highlight palettes", () => {
  Object.entries(TOOLS).forEach(([tool, palettes]) => {
    it(`${tool}: uses only colours from the toolbar palette`, () => {
      const offPalette = colorsOf(palettes).filter((color) => !SWATCHES.has(color));
      expect(offPalette).toEqual([]);
    });
  });

  it("keeps each tool's categories distinguishable (no two categories collapse into one swatch)", () => {
    // Conjugation's imperative/cohortative/jussive share one colour on purpose.
    const conjugationFills = fillsOf(Object.values(verbConjugationPalette));
    expect(new Set(conjugationFills).size).toBe(5);
    expect(new Set(fillsOf(Object.values(partsOfSpeechPalette))).size)
      .toBe(fillsOf(Object.values(partsOfSpeechPalette)).length);
    expect(new Set(fillsOf(Object.values(verbalStemPalette))).size).toBe(7);
    expect(new Set(fillsOf(Object.values(CATEGORY_PALETTE))).size).toBe(5);
    expect(new Set(PERSON_GENDER_NUMBER_CHIPS.map((chip) => chip.fill)).size).toBe(10);
    expect(new Set(IDENTICAL_WORD_COLOR_PALETTE).size).toBe(IDENTICAL_WORD_COLOR_PALETTE.length);
    expect(new Set(fillsOf(SOUND_CHIPS.map((chip) => chip.palette))).size).toBe(SOUND_CHIPS.length);
  });
});

describe("Motif repeated-word colours", () => {
  it("gives the first six colours (the most frequent words) black text, as one set", () => {
    const firstSix = IDENTICAL_WORD_COLOR_PALETTE.slice(0, 6).map(identicalWordTextColor);
    expect(firstSix).toEqual(Array(6).fill("#000000"));
  });

  it("still picks white text for dark fills", () => {
    expect(identicalWordTextColor("#E0001B")).toBe("#FFFFFF");
    expect(identicalWordTextColor("#1976D2")).toBe("#FFFFFF");
  });
});
