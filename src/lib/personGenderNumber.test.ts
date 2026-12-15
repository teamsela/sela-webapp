import { describe, expect, it } from "vitest";

import {
  getPersonGenderNumberCodes,
  getPersonGenderNumberHighlightCodes,
  getPersonGenderNumberHighlightState,
  PERSON_GENDER_NUMBER_CHIPS,
  setPersonGenderNumberHighlightScope,
} from "./personGenderNumber";
import { StudyMetadata, WordProps } from "./data";
import { clearAllFormattingState } from "./formatting";
import { deriveUniformFill, deriveUniformWordPalette } from "./utils";

describe("Person, Gender, Number specification (pages 121-126)", () => {
  it("keeps the ten chips in the mockup's row-major order with the exact fill/font hex values", () => {
    expect(PERSON_GENDER_NUMBER_CHIPS).toEqual([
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
    ]);
  });

  describe("saved Person, Gender, Number scope", () => {
    const word: WordProps = {
      wordId: 1, stanzaId: 1, stropheId: 1, lineId: 1, chapter: 1, verse: 1,
      strongNumber: 0, wlcWord: "", gloss: "", ETCBCgloss: undefined,
      morphology: "V-Piel-Imperf.h-1cs | 2ms", metadata: {},
      newLine: false, BSBnewLine: false, newVerse: false, showVerseNum: false,
      firstWordInStrophe: true, firstStropheInStanza: true, lastStropheInStanza: true,
      motifData: { lemma: "", categories: [] },
    };
    const metadata = (): StudyMetadata => ({
      words: { 1: { indent: 2, color: { fill: "#FFF9C4", text: "#525252", border: "#D9D9D9" } } },
      personGenderNumberHighlights: { "0": ["2ms"], "1": ["3ms"] },
    });

    it("hydrates the selected chip scope separately from its word's primary color", () => {
      const state = getPersonGenderNumberHighlightState(metadata(), [word]);
      expect(state?.highlightId).toBe("person-gender-number__2ms");
      expect(state?.wordsColorMap.get(1)).toEqual({
        fill: "#FFF9C4", text: "#525252", border: "#D9D9D9", source: "syntax",
      });
      expect(state?.originalColors.has(1)).toBe(true);
      expect(state?.originalColors.get(1)).toBeUndefined();
    });

    it("still recognises studies saved with the presets' former #666666 font colour", () => {
      const saved = metadata();
      saved.words[1].color = { fill: "#FFF9C4", text: "#666666", border: "#D9D9D9" };
      const state = getPersonGenderNumberHighlightState(saved, [word]);
      expect(state?.highlightId).toBe("person-gender-number__2ms");
      // the saved colour is left exactly as it was
      expect(state?.wordsColorMap.get(1)).toEqual({
        fill: "#FFF9C4", text: "#666666", border: "#D9D9D9", source: "syntax",
      });
    });

    it("recognises the former 3ms, 3mp, 1cp, 3fs, 2ms and 2mp fills and shows the current ones", () => {
      const cases: [string, string, string, string][] = [
        ["V-Qal-Perf-3ms", "#BBDEFB", "#D7EBFD", "#525252"],
        ["V-Qal-Perf-3cp", "#F8BBD0", "#FCE0EA", "#525252"],
        ["V-Qal-Imperf-1cp", "#FFE678", "#FFDB08", "#525252"],
        ["V-Qal-Perf-3fs", "#E1BEE7", "#EFE4F5", "#525252"],
        ["V-Qal-Imp-ms", "#3F51B5", "#7986CB", "#FFFFFF"],
        ["V-Qal-Imp-mp", "#E91E63", "#F06292", "#FFFFFF"],
        ["V-Qal-Imperf-2fs", "#9C27B0", "#BA68C8", "#FFFFFF"],
        ["V-Qal-Imp-fp", "#607D8B", "#90A4AE", "#FFFFFF"],
        ["V-Qal-Imperf-3fp", "#CFD8DC", "#DFE5E7", "#525252"],
      ];
      for (const [morphology, oldFill, newFill, text] of cases) {
        const saved: StudyMetadata = {
          words: { 1: { color: { fill: oldFill, text, border: "#D9D9D9" } } },
          personGenderNumberHighlights: { "0": ["3ms", "3mp", "1cp", "3fs", "2ms", "2mp", "2fs", "2fp", "3fp"] },
        };
        const state = getPersonGenderNumberHighlightState(saved, [{ ...word, morphology }]);
        expect(state?.wordsColorMap.get(1)).toEqual({
          fill: newFill, text, border: "#D9D9D9", source: "syntax",
        });
      }
    });

    it("never imports another layer's highlight scope", () => {
      const saved = metadata();
      saved.activeLayerId = 1;
      expect(getPersonGenderNumberHighlightState(saved, [word])).toBeUndefined();
      saved.activeLayerId = 2;
      expect(getPersonGenderNumberHighlightState(saved, [word])).toBeUndefined();
    });

    it("does not hydrate legacy colors without explicit scope", () => {
      const saved = metadata();
      delete saved.personGenderNumberHighlights;
      expect(getPersonGenderNumberHighlightState(saved, [word])).toBeUndefined();
    });

    it("does not claim subsequently edited or cleared word colors", () => {
      const saved = metadata();
      saved.words[1].color = { fill: "#000000", text: "#FFFFFF" };
      expect(getPersonGenderNumberHighlightState(saved, [word])).toBeUndefined();
      delete saved.words[1].color;
      expect(getPersonGenderNumberHighlightState(saved, [word])).toBeUndefined();
    });

    it("does not revive stale embedded colors when the authoritative word map was cleared", () => {
      const staleWord = { ...word, metadata: { color: { fill: "#FFF9C4", text: "#525252" } } };
      const options = { metadataMap: {}, colorMap: new Map() };
      expect(deriveUniformWordPalette([staleWord], options)).toBeUndefined();
      expect(deriveUniformFill([staleWord], options)).toBeUndefined();
    });

    it("does not revive cleared font or border fields from embedded word metadata", () => {
      const staleWord = { ...word, metadata: { color: { fill: "#FFF9C4", text: "#525252", border: "#000000" } } };
      expect(deriveUniformWordPalette([staleWord], {
        metadataMap: { 1: { color: { fill: "#FFFFFF" } } },
      })).toEqual({ fill: "#FFFFFF" });
    });

    it("still uses embedded colors when no authoritative metadata map is supplied", () => {
      const staleWord = { ...word, metadata: { color: { fill: "#FFF9C4", text: "#525252" } } };
      expect(deriveUniformWordPalette([staleWord])).toEqual(staleWord.metadata.color);
      expect(deriveUniformFill([staleWord])).toBe("#FFF9C4");
    });

    it("saves and clears only the active layer's scope", () => {
      const saved = metadata();
      setPersonGenderNumberHighlightScope(saved, ["1cs", "2ms"]);
      expect(saved.personGenderNumberHighlights).toEqual({ "0": ["1cs", "2ms"], "1": ["3ms"] });
      setPersonGenderNumberHighlightScope(saved, []);
      expect(saved.personGenderNumberHighlights).toEqual({ "1": ["3ms"] });
      saved.activeLayerId = 1;
      setPersonGenderNumberHighlightScope(saved, []);
      expect(saved).not.toHaveProperty("personGenderNumberHighlights");
    });

    it("clears the saved scope with formatting without altering other layers or structure", () => {
      const saved = metadata();
      expect(clearAllFormattingState(saved, new Map())).toBe(true);
      expect(saved.words[1]).toEqual({ indent: 2 });
      expect(saved.personGenderNumberHighlights).toEqual({ "1": ["3ms"] });
    });

    it("counts removing scope as a formatting change even when word colors are already empty", () => {
      const saved: StudyMetadata = { words: {}, personGenderNumberHighlights: { "0": ["2ms"] } };
      expect(clearAllFormattingState(saved, new Map())).toBe(true);
      expect(saved).toEqual({ words: {} });
    });

    it("recognizes only the new feature's scoped highlight IDs", () => {
      expect(getPersonGenderNumberHighlightCodes("person-gender-number__2ms,1cs")).toEqual(["2ms", "1cs"]);
      expect(getPersonGenderNumberHighlightCodes("parts-of-speech")).toEqual([]);
      expect(getPersonGenderNumberHighlightCodes(null)).toEqual([]);
    });
  });

  it.each(["3ms", "3mp", "2ms", "2mp", "1cs", "1cp", "2fs", "2fp", "3fs", "3fp"])(
    "matches only the complete %s morphology token",
    (code) => {
      expect(getPersonGenderNumberCodes(`V-Qal-Perf-${code}`)).toEqual([code]);
      expect(getPersonGenderNumberCodes(`V-Qal-Perf-${code}x`)).toEqual([]);
      expect(getPersonGenderNumberCodes(`V-Qal-Perf-x${code}`)).toEqual([]);
      expect(getPersonGenderNumberCodes(`V-Qal-Perf-${code}1`)).toEqual([]);
      expect(getPersonGenderNumberCodes(`V-Qal-Perf-${code}_extra`)).toEqual([]);
    },
  );

  it.each([undefined, null, "", "  |  ", "N-ms", "N-fp", "V-Qal-Inf", "3m", "1ms", "3cs", "2md"])(
    "does not infer person from missing, partial, or unsupported codes: %s",
    (morphology) => {
      expect(getPersonGenderNumberCodes(morphology)).toEqual([]);
    },
  );

  it("counts both alternatives and preserves their source order, not chip order", () => {
    expect(getPersonGenderNumberCodes("V-Piel-Imperf.h-1cs | 2ms")).toEqual(["1cs", "2ms"]);
    expect(getPersonGenderNumberCodes("V-Piel-Imperf.h-2ms | 1cs")).toEqual(["2ms", "1cs"]);
  });

  it("preserves the verb subject before the pronominal object suffix", () => {
    expect(getPersonGenderNumberCodes("V-Qal-Imperf-3ms + S-1cp")).toEqual(["3ms", "1cp"]);
  });

  it.each(["Pro-3fs", "Prep / S-3fs", "N-fs: S-3fs", "N-fs (3fs)", "V-Qal-Perf-3FS"])(
    "includes independent pronouns and suffixes: %s",
    (morphology) => {
      expect(getPersonGenderNumberCodes(morphology)).toEqual(["3fs"]);
    },
  );

  it("counts a word only once per code even if the code is repeated", () => {
    expect(getPersonGenderNumberCodes("V-Qal-Perf-3ms | 3ms + S-3ms")).toEqual(["3ms"]);
  });

  it.each([
    ["ms", "2ms"], ["fs", "2fs"], ["mp", "2mp"], ["fp", "2fp"],
  ])("maps Imp-%s to %s before a pronominal object suffix", (ending, code) => {
    expect(getPersonGenderNumberCodes(`V-Piel-Imp-${ending}`)).toEqual([code]);
    expect(getPersonGenderNumberCodes(`V-Piel-Imp-${ending} | 3ms`)).toEqual([code, "3ms"]);
    expect(getPersonGenderNumberCodes(`V-Piel-Imp-${ending} + S-3ms`)).toEqual([code, "3ms"]);
    expect(getPersonGenderNumberCodes(`V-Qal-IMP-${ending.toUpperCase()}`)).toEqual([code]);
    expect(getPersonGenderNumberCodes(`V-Qal-Imp-${ending} | ${code}`)).toEqual([code]);
  });

  it.each([
    "V-Qal-Imperf-ms", "V-Qal-Imperf.h-mp", "V-Qal-Impms",
    "V-Qal-Imp ms", "V-Qal-XImp-ms", "V-Qal-Imp-msX",
    "V-Qal-Imp-ms1", "V-Qal-Imp-ms_extra", "V-Qal-Imp-m",
    "V-Qal-Imp-cs", "V-Qal-Imp-cp", "V-Qal-Imp-md",
    "V-Qal-Perf-3cpX", "V-Qal-Perf-X3cp", "V-Qal-Perf-3cp_extra",
  ])("does not infer the added mappings from partial or unsupported codes: %s", (morphology) => {
    expect(getPersonGenderNumberCodes(morphology)).toEqual([]);
  });

  it("leaves imperfect subject codes and their source order unchanged", () => {
    expect(getPersonGenderNumberCodes("V-Qal-Imperf-3ms")).toEqual(["3ms"]);
    expect(getPersonGenderNumberCodes("V-Qal-Imperf-2ms | 1cs")).toEqual(["2ms", "1cs"]);
    expect(getPersonGenderNumberCodes("V-Qal-Imperf-3ms + S-2mp")).toEqual(["3ms", "2mp"]);
  });

  it("groups 3cp with 3mp, deduplicates aliases, and preserves subject precedence", () => {
    expect(getPersonGenderNumberCodes("V-Qal-Perf-3cp")).toEqual(["3mp"]);
    expect(getPersonGenderNumberCodes("V-Qal-Perf-3CP | 3mp + S-3cp")).toEqual(["3mp"]);
    expect(getPersonGenderNumberCodes("V-Qal-Perf-3cp + S-1cs")).toEqual(["3mp", "1cs"]);
    expect(getPersonGenderNumberCodes("V-Qal-Perf-1cs | 3cp")).toEqual(["1cs", "3mp"]);
  });
});
