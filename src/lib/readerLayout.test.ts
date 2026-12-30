import { describe, expect, it } from "vitest";
import type { StudyMetadata, WordProps } from "./data";
import { groupReaderRows } from "./readerLayout";
import { mergeData } from "./utils";

// "21:5 ¶abc/de": verse 5, a paragraph break before a, a line break before d.
// ¶ sets both source flags, as a paragraph's first word can carry either or both.
const passage = (...verses: string[]) => {
  const words: WordProps[] = [];
  verses.forEach((text) => {
    const [ref, body] = text.split(" ");
    const [chapter, verse] = ref.split(":").map(Number);
    let line = false;
    let paragraph = false;
    for (const char of body) {
      if (char === "/") line = true;
      else if (char === "¶") paragraph = true;
      else {
        words.push({
          wordId: words.length + 1, chapter, verse, gloss: char, metadata: {}, showVerseNum: false,
          newLine: line || paragraph, BSBnewLine: line || paragraph, BSBstanzaBreak: paragraph,
        } as WordProps);
        line = paragraph = false;
      }
    }
  });
  return words;
};

const layout = (words: WordProps[], { book = "leviticus", meta = {}, reader = true }: {
  book?: string; meta?: StudyMetadata["words"]; reader?: boolean;
} = {}) =>
  mergeData(words, { words: meta } as StudyMetadata, { useSourceStanzaBreaks: reader, book })
    .stanzaProps.flatMap((s) => s.strophes).flatMap((s) => s.lines)
    .map((l) => (l.paragraphBreakBefore ? "_" : "") + l.words.map((w) => w.gloss).join(""));

describe("reader view", () => {
  it("starts every verse on a new line and drops the paragraph gaps in prose", () => {
    // Leviticus 21: the translation runs 1-4 and 5-6 together, with gaps before 5 and 7.
    const words = passage("21:1 ¶ab", "21:2 cd", "21:3 e", "21:4 f", "21:5 ¶gh", "21:6 i", "21:7 ¶jk");
    expect(layout(words)).toEqual(["ab", "cd", "e", "f", "gh", "i", "jk"]);
    expect(words.filter((w) => w.showVerseNum).map((w) => w.verse)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("keeps the line divisions of a poem inside a narrative, and its gaps", () => {
    const words = passage("4:22 ¶ab", "4:23 ¶cd/ef/gh", "4:24 ij/kl", "4:25 ¶mn");
    expect(layout(words, { book: "genesis" })).toEqual(["ab", "_cd", "ef", "gh", "ij", "kl", "mn"]);
  });

  it("keeps a break inside a prose verse, without a gap", () => {
    expect(layout(passage("1:5 ab¶cd", "1:6 ef"), { book: "genesis" })).toEqual(["ab", "cd", "ef"]);
  });

  it("leaves the Psalms' lines and stanza gaps as they are", () => {
    const words = passage("1:1 ab/cd", "1:2 /ef", "1:3 ¶gh", "1:4 ¶ij/kl");
    expect(layout(words, { book: "psalms" })).toEqual(["ab", "cd", "ef", "_gh", "_ij", "kl"]);
  });

  it("starts a new line between chapters that end and begin on the same verse number", () => {
    const words = passage("1:1 ab", "2:1 cd");
    expect(layout(words)).toEqual(["ab", "cd"]);
    expect(words[2].showVerseNum).toBe(true);
  });

  it("still takes the user's own line divisions and merges", () => {
    const words = passage("21:1 abcd", "21:2 ef", "21:3 gh");
    expect(layout(words, { meta: { 3: { lineBreak: true }, 7: { ignoreNewLine: true } } })).toEqual(["ab", "cd", "efgh"]);
  });

  it("does not change the study layout", () => {
    const words = passage("21:1 ¶ab", "21:2 cd", "21:5 ¶gh");
    expect(layout(words, { reader: false })).toEqual(["abcd", "gh"]);
  });

  it("locks columns at verse numbers, or at every line for the counter", () => {
    const [strophe] = mergeData(passage("4:23 cd/ef", "4:24 ij/kl"), { words: {} } as StudyMetadata, {
      useSourceStanzaBreaks: true, book: "genesis",
    }).stanzaProps[0].strophes;
    const rows = (perLine: boolean) =>
      groupReaderRows(strophe.lines, perLine).map((r) => r.map((l) => l.words.map((w) => w.gloss).join("")));
    expect(rows(false)).toEqual([["cd", "ef"], ["ij", "kl"]]);
    expect(rows(true)).toEqual([["cd"], ["ef"], ["ij"], ["kl"]]);
  });
});
