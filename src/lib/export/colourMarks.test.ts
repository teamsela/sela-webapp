import { describe, expect, it } from "vitest";
import type { ColorData, PassageProps, WordProps } from "@/lib/data";
import { colourMarker } from "./colourMarks";
import { lettering } from "./letters";

const w = (id: number, color?: object) => ({ wordId: id, chapter: 1, verse: 1, metadata: color ? { color } : {} }) as unknown as WordProps;
const passage = (): PassageProps => ({
  stanzaProps: [{ stanzaId: 0, metadata: {}, strophes: [
    { stropheId: 0, metadata: { color: { fill: "#FFEAEA", border: "#E0001B" } }, lines: [{ lineId: 0, words: [w(1, { fill: "#C5CAE9" }), w(2, { text: "#000000" }), w(3)] }] },
  ] }],
} as unknown as PassageProps);

describe("colour marks", () => {
  it("names each colour a word and strophe shows by its legend entry, with letters in order of reading", () => {
    const letters = lettering();
    const m = colourMarker({ passage: passage(), layerId: 0, own: true, smart: false, letters });
    const [s] = passage().stanzaProps[0].strophes;
    // The strophe's background and outline always go together: one entry, one letter.
    expect(m.strophe(s)).toEqual({ ids: ["0/sfill|#FFEAEA"], letters: ["a"], fill: "#FFEAEA", border: "#E0001B" });
    const [w1, w2, w3] = s.lines[0].words;
    expect(m.word(w1)).toEqual({ ids: ["0/fill|#C5CAE9"], letters: ["b"], fill: "#C5CAE9" });
    // Black text is a plain colour: still drawn, but left out of the legend, so no mark.
    expect(m.word(w2)).toEqual({ ids: [], letters: [], text: "#000000" });
    expect(m.word(w3)).toEqual({ ids: [], letters: [] });
  });

  it("shows Smart Highlights over the word's own colours, and leaves out what is switched off", () => {
    const highlights = new Map<number, ColorData>([[1, { fill: "#F8BBD0", source: "syntax" }]]);
    const [s] = passage().stanzaProps[0].strophes;
    const m = colourMarker({ passage: passage(), layerId: 0, highlights, own: true, smart: true });
    expect(m.word(s.lines[0].words[0])).toMatchObject({ ids: ["highlights/syntax:fill|#F8BBD0"], fill: "#F8BBD0" });
    const plain = colourMarker({ passage: passage(), layerId: 0, highlights, own: false, smart: false });
    expect(plain.strophe(s)).toEqual({ ids: [], letters: [] });
    expect(plain.word(s.lines[0].words[0])).toEqual({ ids: [], letters: [] });
    const strophesOnly = colourMarker({ passage: passage(), layerId: 0, own: true, smart: false, words: false });
    expect(strophesOnly.word(s.lines[0].words[0])).toEqual({ ids: [], letters: [] });
    expect(strophesOnly.strophe(s).fill).toBe("#FFEAEA");
  });
});
