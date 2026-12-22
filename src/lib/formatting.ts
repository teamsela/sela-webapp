import { ColorData, StudyMetadata } from "@/lib/data";
import { setPersonGenderNumberHighlightScope } from "@/lib/personGenderNumber";

const hasEntries = (record: object) => Object.keys(record).length > 0;

/**
 * True when "Clear workspace color" has anything to clear: a word colour, a strophe
 * fill or border, a highlight in the colour map, or person/gender/number
 * highlights on the active layer. Mirrors what clearAllFormattingState removes.
 */
export const hasAnyColorFormatting = (
  metadata: StudyMetadata,
  colorMap: Map<number, ColorData>,
): boolean => {
  if (colorMap.size > 0) {
    return true;
  }
  const hasColor = (color?: ColorData) => !!color && hasEntries(color);
  const words = Object.values(metadata.words ?? {});
  if (words.some((word) => hasColor(word?.color) || hasColor(word?.stropheMd?.color))) {
    return true;
  }
  return !!metadata.personGenderNumberHighlights?.[String(metadata.activeLayerId ?? 0)]?.length;
};

export const clearAllFormattingState = (
  metadata: StudyMetadata,
  colorMap: Map<number, ColorData>,
): boolean => {
  let changed = false;
  const words = metadata.words ?? {};

  Object.entries(words).forEach(([wordId, wordMetadata]) => {
    if (!wordMetadata) {
      return;
    }

    if (wordMetadata.color) {
      delete wordMetadata.color;
      changed = true;
    }

    if (wordMetadata.stropheMd?.color) {
      delete wordMetadata.stropheMd.color;
      if (!hasEntries(wordMetadata.stropheMd)) {
        delete wordMetadata.stropheMd;
      }
      changed = true;
    }

  });

  if (colorMap.size > 0) {
    colorMap.clear();
    changed = true;
  }

  metadata.words = words;
  if (metadata.personGenderNumberHighlights?.[String(metadata.activeLayerId ?? 0)]?.length) {
    changed = true;
  }
  setPersonGenderNumberHighlightScope(metadata, []);

  return changed;
};
