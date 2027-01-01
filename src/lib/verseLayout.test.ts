import { describe, expect, it } from "vitest";
import type { StudyMetadata, WordProps } from "./data";
import { groupVerseRows, indentsOverflow } from "./verseLayout";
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

const layout = (words: WordProps[], { book = "leviticus", meta = {} }: {
  book?: string; meta?: StudyMetadata["words"];
} = {}) =>
  mergeData(words, { words: meta } as StudyMetadata, book)
    .stanzaProps.flatMap((s) => s.strophes).flatMap((s) => s.lines)
    .map((l) => l.words.map((w) => w.gloss).join(""));

describe("verse layout", () => {
  it("starts every verse on a new line and ignores the translation's paragraphs", () => {
    // Leviticus 21: the translation runs 1-4 and 5-6 together, with gaps before 5 and 7.
    const words = passage("21:1 ¶ab", "21:2 cd", "21:3 e", "21:4 f", "21:5 ¶gh", "21:6 i", "21:7 ¶jk");
    expect(layout(words)).toEqual(["ab", "cd", "e", "f", "gh", "i", "jk"]);
    expect(words.filter((w) => w.showVerseNum).map((w) => w.verse)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("keeps the line divisions of a poem inside a narrative", () => {
    const words = passage("4:22 ¶ab", "4:23 ¶cd/ef/gh", "4:24 ij/kl", "4:25 ¶mn");
    expect(layout(words, { book: "genesis" })).toEqual(["ab", "cd", "ef", "gh", "ij", "kl", "mn"]);
  });

  it("keeps a break inside a prose verse", () => {
    expect(layout(passage("1:5 ab¶cd", "1:6 ef"), { book: "genesis" })).toEqual(["ab", "cd", "ef"]);
  });

  it("leaves the Psalms' lines as they are", () => {
    const words = passage("1:1 ab/cd", "1:2 /ef", "1:3 ¶gh", "1:4 ¶ij/kl");
    expect(layout(words, { book: "psalms" })).toEqual(["ab", "cd", "ef", "gh", "ij", "kl"]);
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

  it("indents the overflow of poetry and of verses divided into lines, not of plain prose", () => {
    const hangs = (words: WordProps[], book: string, meta: StudyMetadata["words"] = {}) => {
      const { lines } = mergeData(words, { words: meta } as StudyMetadata, book).stanzaProps[0].strophes[0];
      return lines.map((_, i) => indentsOverflow(lines, i));
    };
    expect(hangs(passage("4:22 ab", "4:23 cd/ef", "4:25 gh"), "genesis")).toEqual([false, true, true, false]);
    expect(hangs(passage("1:1 ab", "1:2 cd"), "psalms")).toEqual([true, true]);
    // The user divided verse 1.
    expect(hangs(passage("21:1 abcd", "21:2 ef"), "leviticus", { 3: { lineBreak: true } })).toEqual([true, true, false]);
  });

  it("keeps the lines of poetry on one row, and lets prose wrap", () => {
    const oneRow = (words: WordProps[], book: string, meta: StudyMetadata["words"] = {}) =>
      mergeData(words, { words: meta } as StudyMetadata, book)
        .stanzaProps.flatMap((s) => s.strophes).flatMap((s) => s.lines).map((l) => Boolean(l.oneRow));
    // A poem inside a narrative.
    expect(oneRow(passage("4:22 ab", "4:23 cd/ef", "4:25 gh"), "genesis")).toEqual([false, true, true, false]);
    // A one-line verse is poetry in the Psalms (52:6), but not between divided verses elsewhere (Isaiah 10:11).
    expect(oneRow(passage("52:5 ab/cd", "52:6 ef", "52:7 gh/ij"), "psalms").every(Boolean)).toBe(true);
    expect(oneRow(passage("40:1 ab/cd", "40:2 e", "40:3 fg/h"), "isaiah")).toEqual([true, true, false, true, true]);
    // Unless too long, as some titles of psalms are.
    expect(oneRow(passage("1:1 abcdefghijklm", "1:2 no/pq"), "psalms")).toEqual([false, true, true]);
    // A paragraph break inside a prose verse is not a line division.
    expect(oneRow(passage("2:4 ab¶cd", "2:5 ef"), "genesis").every((kept) => !kept)).toBe(true);
    // The user divides verse 1, or merges a verse of poetry into one line.
    expect(oneRow(passage("21:1 abcd", "21:2 ef"), "leviticus", { 3: { lineBreak: true } })).toEqual([true, true, false]);
    expect(oneRow(passage("1:1 ab/cd", "1:2 ef/gh"), "psalms", { 3: { ignoreNewLine: true } })).toEqual([true, true, true]);
    expect(oneRow(passage("10:1 ab/cd", "10:2 ef/gh"), "isaiah", { 3: { ignoreNewLine: true } })).toEqual([false, true, true]);
    // A strophe or stanza may start in the middle of a verse.
    expect(oneRow(passage("1:1 ab/cd"), "psalms", { 3: { stanzaDiv: true } })).toEqual([true, true]);
    // Too long for a line of poetry.
    expect(oneRow(passage("4:23 abcdefghijklm/no"), "genesis")).toEqual([false, true]);
  });

  it("tells a poem from a passage with narrative in it", () => {
    const isPoetry = (words: WordProps[], book: string) =>
      mergeData(words, { words: {} } as StudyMetadata, book).isPoetry;
    expect(isPoetry(passage("1:1 ab", "1:2 cd"), "psalms")).toBe(true);
    expect(isPoetry(passage("40:1 ab/cd", "40:3 fg/h"), "isaiah")).toBe(true);
    expect(isPoetry(passage("40:1 ab/cd", "40:2 e", "40:3 fg/h"), "isaiah")).toBe(false);
    expect(isPoetry(passage("4:22 ab", "4:23 cd/ef"), "genesis")).toBe(false);
  });

  it("locks columns at verse numbers, or at every line for the counter", () => {
    const [strophe] = mergeData(passage("4:23 cd/ef", "4:24 ij/kl"), { words: {} } as StudyMetadata, "genesis")
      .stanzaProps[0].strophes;
    const rows = (perLine: boolean) =>
      groupVerseRows(strophe.lines, perLine).map((r) => r.map((l) => l.words.map((w) => w.gloss).join("")));
    expect(rows(false)).toEqual([["cd", "ef"], ["ij", "kl"]]);
    expect(rows(true)).toEqual([["cd"], ["ef"], ["ij"], ["kl"]]);
  });
});
