import { describe, expect, it } from "vitest";
import type { PassageProps, StudyMetadata, WordProps } from "@/lib/data";
import { addLabel, entryPlaces, nextLabel, passageIndex, removeLabel, repeatLabel, shownLabels, updateLabel } from "./labels";
import { buildKey, colourUsage, withPlaces } from "./colourKey";

const w = (id: number, color?: object) => ({ wordId: id, chapter: 1, verse: 1, wlcWord: "א", gloss: "x", metadata: color ? { color } : {} }) as unknown as WordProps;
const RED = { fill: "#F8BBD0" };
/** Two strophes: words 1–3 | 4–5 in the first (two lines), 6–8 in the second. Red on 1–2, 4 and 7. */
const passage = (): PassageProps => ({
  stanzaProps: [{ stanzaId: 0, metadata: {}, strophes: [
    { stropheId: 0, metadata: {}, lines: [{ lineId: 0, words: [w(1, RED), w(2, RED), w(3)] }, { lineId: 1, words: [w(4, RED), w(5)] }] },
    { stropheId: 1, metadata: {}, lines: [{ lineId: 2, words: [w(6), w(7, RED), w(8)] }] },
  ] }],
} as unknown as PassageProps);

describe("labels", () => {
  it("names repeats with primes or subscripts, and picks the next free capital", () => {
    expect([0, 1, 2, 3].map((n) => repeatLabel("A", n, "prime"))).toEqual(["A", "A′", "A″", "A‴"]);
    expect([0, 1, 11].map((n) => repeatLabel("B", n, "sub"))).toEqual(["B₁", "B₂", "B₁₂"]);
    expect(nextLabel(["A", "B′", "C₂"])).toBe("D");
    expect(nextLabel([])).toBe("A");
  });

  it("puts a label on words, or on the line, strophe or stanza holding its first word", () => {
    let m: StudyMetadata = { words: {} };
    m = addLabel(m, 0, "words", [2, 3]).metadata;
    m = addLabel(m, 0, "line", [5]).metadata;
    m = addLabel(m, 0, "strophe", [7], "X").metadata;
    m = addLabel(m, 0, "stanza", [1], "Inclusio").metadata;
    const shown = shownLabels(m, 0, passage());
    expect(shown.map((l) => [l.text, l.on, l.at, l.words])).toEqual([
      ["A", "words", 3, [2, 3]],
      ["B", "line", 4, [4, 5]],
      ["X", "strophe", 1, [6, 7, 8]],
      ["Inclusio", "stanza", 0, [1, 2, 3, 4, 5, 6, 7, 8]],
    ]);
    const id = m.labels!["0"][0].id;
    m = updateLabel(m, 0, id, { text: "A′", note: "The man" });
    expect(shownLabels(m, 0, passage())[0]).toMatchObject({ text: "A′", note: "The man" });
    m = removeLabel(m, 0, id);
    expect(shownLabels(m, 0, passage())).toHaveLength(3);
  });

  it("labels each place of a colour separately, in reading order, keeping typed labels", () => {
    const entries = buildKey(colourUsage(passage(), 0, undefined), undefined, undefined);
    const red = entries.find((e) => e.id === "0/fill|#F8BBD0")!;
    // places: 1–2 (a run), 4 (next line, same strophe, not next to 2), 7 (another strophe)
    expect(entryPlaces(red, passageIndex(passage())).map((p) => p.words)).toEqual([[1, 2], [4], [7]]);
    let s = withPlaces({}, red.id, { base: "A", style: "prime", note: "Sin" });
    const m = (settings: object): StudyMetadata => ({ words: {}, colorKey: { "0": settings } });
    expect(shownLabels(m(s), 0, passage(), entries).map((l) => [l.text, l.at, l.note ?? ""])).toEqual([["A", 2, "Sin"], ["A′", 4, ""], ["A″", 7, ""]]);
    s = withPlaces(s, red.id, { base: "A", style: "prime", edits: { "4": "Aʹ (echo)" } });
    expect(shownLabels(m(s), 0, passage(), entries).map((l) => l.text)).toEqual(["A", "Aʹ (echo)", "A″"]);
    expect(withPlaces(s, red.id, null)).toEqual({});
  });
});
