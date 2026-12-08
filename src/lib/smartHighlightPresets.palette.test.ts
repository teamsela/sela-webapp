/**
 * Regression guard: every Smart Highlight / preset colour must be a swatch from
 * the toolbar palette, so retuning the palette can never leave a preset pointing
 * at a colour the user can no longer pick (or match by hand).
 *
 * Allowed besides the swatches: the "no border" sentinel (#D9D9D9), which draws
 * as no border colour at all.
 */
import { describe, it, expect } from "vitest";
import { DEFAULT_BORDER_COLOR, USER_SWATCH_COLORS } from "@/lib/colors";
import {
  partsOfSpeechPalette,
  verbConjugationPalette,
  verbalStemPalette,
  CATEGORY_PALETTE,
  PAUSAL_FILL,
  PAUSAL_TEXT,
} from "@/lib/smartHighlightPalettes";
import { IDENTICAL_WORD_COLOR_PALETTE, IDENTICAL_WORD_TEXT_COLOR } from "@/lib/userColorPalette";
import { SOUND_CHIPS, LETTER_CHIPS, LETTER_CHIP_GROUPS } from "@/lib/hebrewHighlights";
import { PERSON_GENDER_NUMBER_CHIPS } from "@/lib/personGenderNumber";

const SWATCHES = new Set(USER_SWATCH_COLORS.map((c) => c.toUpperCase()));
const NO_BORDER = DEFAULT_BORDER_COLOR.toUpperCase();

type Entry = [where: string, color: string | undefined];
const fromPalettes = (tool: string, palettes: Record<string, object>): Entry[] =>
  Object.entries(palettes).flatMap(([id, palette]) =>
    Object.entries(palette)
      .filter(([prop]) => prop !== "source")
      .map(([prop, color]) => [`${tool} ${id}.${prop}`, color as string] as Entry),
  );

const presets: Record<string, Entry[]> = {
  "Syntax: parts of speech": fromPalettes("pos", partsOfSpeechPalette),
  "Syntax: verb conjugations": fromPalettes("vc", verbConjugationPalette),
  "Syntax: verbal stems": fromPalettes("stem", verbalStemPalette),
  "Syntax: person/gender/number": PERSON_GENDER_NUMBER_CHIPS.flatMap((chip): Entry[] => [
    [`pgn ${chip.code}.fill`, chip.fill],
    [`pgn ${chip.code}.text`, chip.text],
  ]),
  "Structure: accent levels": fromPalettes("structure", CATEGORY_PALETTE),
  "Structure: pausal forms": [["pausal.fill", PAUSAL_FILL], ["pausal.text", PAUSAL_TEXT]],
  "Motif: repeated words": [
    ...IDENTICAL_WORD_COLOR_PALETTE.map((c, i): Entry => [`motif #${i + 1}`, c]),
    ...Object.entries(IDENTICAL_WORD_TEXT_COLOR).flatMap(([fill, text]): Entry[] => [
      [`motif text key ${fill}`, fill],
      [`motif text for ${fill}`, text],
    ]),
  ],
  "Sounds: sound chips": SOUND_CHIPS.flatMap((c) => fromPalettes(`sound ${c.id}`, { p: c.palette })),
  "Sounds: letter chips": LETTER_CHIPS.flatMap((c) => fromPalettes(`letter ${c.id}`, { p: c.palette })),
  "Sounds: letter groups": LETTER_CHIP_GROUPS.flatMap((g) => fromPalettes(`group ${g.id}`, { p: g.palette })),
};

describe("Smart Highlight presets all come from the toolbar palette", () => {
  it.each(Object.entries(presets))("%s", (_tool, entries) => {
    expect(entries.length).toBeGreaterThan(0);
    const offPalette = entries
      .filter(([, color]) => color !== undefined)
      .filter(([where, color]) => {
        const hex = color!.toUpperCase();
        if (SWATCHES.has(hex)) return false;
        return !(hex === NO_BORDER && where.endsWith(".border"));
      })
      .map(([where, color]) => `${where} = ${color}`);
    expect(offPalette).toEqual([]);
  });
});
