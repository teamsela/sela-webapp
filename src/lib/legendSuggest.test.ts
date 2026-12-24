import { describe, expect, it } from "vitest";
import type { PassageProps, WordProps } from "@/lib/data";
import { suggestNames } from "./legendSuggest";

const w = (id: number, strong: number, categories: string[], label = "") =>
  ({ wordId: id, strongNumber: strong, motifData: { lemma: "", categories, ...(label ? { member: { word: "", label } } : {}) }, metadata: {} }) as unknown as WordProps;
const passage = (ws: WordProps[]): PassageProps => ({ stanzaProps: [{ stanzaId: 0, strophes: [{ stropheId: 0, metadata: {}, lines: [{ lineId: 0, words: ws }] }] }] } as unknown as PassageProps);

describe("legend name suggestions", () => {
  it("suggests a category most of the words share, and the word itself when it is one lexeme", () => {
    const p = passage([w(1, 1980, ["walking", "motion"], "walk"), w(2, 5975, ["motion"]), w(3, 3427, ["posture"]), w(4, 1980, ["walking"], "walk")]);
    expect(suggestNames({ words: new Set([1, 2, 3]) }, p)).toEqual(["Motion"]);
    expect(suggestNames({ words: new Set([1, 4]) }, p)).toEqual(["“walk”", "Walking"]);
    expect(suggestNames({ words: new Set([1]) }, p)).toEqual([]);
    expect(suggestNames({ words: new Set([2, 3]) }, p)).toEqual([]);
  });
});
