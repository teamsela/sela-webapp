import type { ColorData, StudyMetadata, WordProps } from "./data";

// Fills from Sela Mockup - 2026, pages 124 and 126. All colours are toolbar
// palette swatches; the mockup's #666666 font colour is now the palette's
// #525252 (studies saved with #666666 are still recognised, see below).
export const PERSON_GENDER_NUMBER_CHIPS = [
  { code: "3ms", gloss: "He Him His", fill: "#D7EBFD", text: "#525252" },
  { code: "3mp", gloss: "They Them Their", fill: "#FCE0EA", text: "#525252" },
  { code: "2ms", gloss: "You Your", fill: "#7986CB", text: "#FFFFFF" },
  { code: "2mp", gloss: "You Your", fill: "#F06292", text: "#FFFFFF" },
  { code: "1cs", gloss: "I Me My", fill: "#FFF9C4", text: "#525252" },
  { code: "1cp", gloss: "We Us Our", fill: "#FFDB08", text: "#525252" },
  { code: "2fs", gloss: "You Your (f)", fill: "#BA68C8", text: "#FFFFFF" },
  { code: "2fp", gloss: "You Your (f)", fill: "#90A4AE", text: "#FFFFFF" },
  { code: "3fs", gloss: "She Her Her", fill: "#EFE4F5", text: "#525252" },
  { code: "3fp", gloss: "They Them Their (f)", fill: "#DFE5E7", text: "#525252" },
] as const;

export type PersonGenderNumberCode = (typeof PERSON_GENDER_NUMBER_CHIPS)[number]["code"];

// Font colour these presets used before they were matched to the palette.
const LEGACY_PRESET_TEXT: Record<string, string> = { "#525252": "#666666" };
const isPresetText = (stored: string | undefined, presetText: string) =>
  stored === presetText || (stored !== undefined && stored === LEGACY_PRESET_TEXT[presetText]);

// Fills these presets used before they were made lighter (3rd person one
// shade from the lightest, 2nd person the middle shade) and 1cp moved up to the base yellow. Studies saved with them
// are still recognised and shown in the current colours.
const LEGACY_PRESET_FILL: Record<string, string> = {
  "#D7EBFD": "#BBDEFB",
  "#FCE0EA": "#F8BBD0",
  "#FFDB08": "#FFE678",
  "#EFE4F5": "#E1BEE7",
  "#7986CB": "#3F51B5",
  "#F06292": "#E91E63",
  "#BA68C8": "#9C27B0",
  "#90A4AE": "#607D8B",
  "#DFE5E7": "#CFD8DC",
};
const isPresetFill = (stored: string | undefined, presetFill: string) =>
  stored === presetFill || (stored !== undefined && stored === LEGACY_PRESET_FILL[presetFill]);

export const PERSON_GENDER_NUMBER_HIGHLIGHT_PREFIX = "person-gender-number__";

const codes = new Map<string, PersonGenderNumberCode>(
  PERSON_GENDER_NUMBER_CHIPS.map(({ code }) => [code, code]),
);
codes.set("3cp", "3mp");

const imperativeCodes = new Map<string, PersonGenderNumberCode>([
  ["imp-ms", "2ms"],
  ["imp-fs", "2fs"],
  ["imp-mp", "2mp"],
  ["imp-fp", "2fp"],
]);

export const getPersonGenderNumberCodes = (
  morphology?: string | null,
): PersonGenderNumberCode[] => {
  const matches = new Set<PersonGenderNumberCode>();
  for (const token of morphology?.toLowerCase().match(
    /imp-(?:ms|fs|mp|fp)(?![a-z0-9_])|[a-z0-9_]+/g,
  ) ?? []) {
    // Match the literal Imp- form, never Imperf; keep it before object suffixes.
    const code = imperativeCodes.get(token) ?? codes.get(token);
    if (code) matches.add(code);
  }
  // Preserve source order: counts include every match, but colors use the first.
  return [...matches];
};

export const getPersonGenderNumberHighlightCodes = (highlightId?: string | null) =>
  highlightId?.startsWith(PERSON_GENDER_NUMBER_HIGHLIGHT_PREFIX)
    ? getPersonGenderNumberCodes(highlightId.slice(PERSON_GENDER_NUMBER_HIGHLIGHT_PREFIX.length))
    : [];

export const setPersonGenderNumberHighlightScope = (
  metadata: StudyMetadata,
  scope: PersonGenderNumberCode[],
) => {
  const scopes = { ...metadata.personGenderNumberHighlights };
  const layerId = String(metadata.activeLayerId ?? 0);
  if (scope.length) {
    scopes[layerId] = scope;
  } else {
    delete scopes[layerId];
  }
  if (Object.keys(scopes).length) {
    metadata.personGenderNumberHighlights = scopes;
  } else {
    delete metadata.personGenderNumberHighlights;
  }
};

export const getPersonGenderNumberHighlightState = (
  metadata: StudyMetadata,
  words: WordProps[],
) => {
  const scope = metadata.personGenderNumberHighlights?.[String(metadata.activeLayerId ?? 0)];
  if (!scope?.length) return undefined;

  const wordsColorMap = new Map<number, ColorData>();
  const originalColors = new Map<number, ColorData | undefined>();
  words.forEach((word) => {
    const matches = getPersonGenderNumberCodes(word.morphology);
    const primary = PERSON_GENDER_NUMBER_CHIPS.find((chip) => chip.code === matches[0]);
    const color = metadata.words?.[word.wordId]?.color;
    // Only restore untouched preset colors, not subsequent manual formatting.
    if (primary && matches.some((code) => scope.includes(code)) &&
        isPresetFill(color?.fill, primary.fill) && isPresetText(color?.text, primary.text)) {
      wordsColorMap.set(word.wordId, { ...color, fill: primary.fill, source: "syntax" });
      originalColors.set(word.wordId, undefined);
    }
  });
  if (!wordsColorMap.size) return undefined;

  return {
    highlightId: `${PERSON_GENDER_NUMBER_HIGHLIGHT_PREFIX}${scope.join(",")}`,
    wordsColorMap,
    originalColors,
  };
};
