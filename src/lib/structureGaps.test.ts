import { describe, expect, it } from "vitest";

import type { PassageProps, StudyMetadata, WordProps } from "@/lib/data";
import { mergeData } from "@/lib/utils";
import { applyGapEdit, canDropOn, GapEdit, lineMoveEdits, LineDropTarget, lineDropAt, movableSelection, movedWordIds } from "@/lib/structureGaps";

// Eight words; the Bible's own lines start at words 1, 4 and 6.
const bible = (): WordProps[] =>
  [1, 2, 3, 4, 5, 6, 7, 8].map((wordId) => ({ wordId, verse: 1, BSBnewLine: [1, 4, 6].includes(wordId) }) as unknown as WordProps);

const layout = (metadata: StudyMetadata): PassageProps => mergeData(bible(), metadata);

/** The passage as text: "/" between lines, "|" between strophes, "||" between stanzas. */
const shape = (metadata: StudyMetadata): string =>
  layout(metadata)
    .stanzaProps.map((stanza) =>
      stanza.strophes.map((strophe) => strophe.lines.map((line) => line.words.map((w) => w.wordId).join(" ")).join(" / ")).join(" | ")
    )
    .join(" || ");

const edit = (metadata: StudyMetadata, ...edits: GapEdit[]): StudyMetadata =>
  edits.reduce((meta, e) => applyGapEdit(meta, layout(meta), e), metadata);

const start: StudyMetadata = { words: { 1: { stanzaDiv: true } } };

describe("applyGapEdit", () => {
  it("starts from the Bible's lines", () => {
    expect(shape(start)).toBe("1 2 3 / 4 5 / 6 7 8");
  });

  it("splits a line between two words", () => {
    expect(shape(edit(start, { kind: "splitLine", wordId: 2 }))).toBe("1 / 2 3 / 4 5 / 6 7 8");
  });

  it("joins two lines, whether the break was the Bible's or added", () => {
    expect(shape(edit(start, { kind: "joinLines", wordId: 4 }))).toBe("1 2 3 4 5 / 6 7 8");
    const split = edit(start, { kind: "splitLine", wordId: 2 });
    expect(shape(edit(split, { kind: "joinLines", wordId: 2 }))).toBe("1 2 3 / 4 5 / 6 7 8");
  });

  it("starts a strophe, and a stanza, at a line", () => {
    expect(shape(edit(start, { kind: "newStrophe", wordId: 4 }))).toBe("1 2 3 | 4 5 / 6 7 8");
    expect(shape(edit(start, { kind: "newStanza", wordId: 6 }))).toBe("1 2 3 / 4 5 || 6 7 8");
  });

  it("joins two strophes and keeps their lines", () => {
    const two = edit(start, { kind: "newStrophe", wordId: 4 });
    expect(shape(edit(two, { kind: "joinStrophes", wordId: 4 }))).toBe("1 2 3 / 4 5 / 6 7 8");
  });

  it("joins a strophe that began mid-line and keeps it on its own line", () => {
    const midLine: StudyMetadata = { words: { 1: { stanzaDiv: true }, 2: { stropheDiv: true } } };
    expect(shape(midLine)).toBe("1 | 2 3 / 4 5 / 6 7 8");
    expect(shape(edit(midLine, { kind: "joinStrophes", wordId: 2 }))).toBe("1 / 2 3 / 4 5 / 6 7 8");
  });

  it("turns a strophe break into a stanza break, and joins stanzas back to strophes", () => {
    const two = edit(start, { kind: "newStrophe", wordId: 4 });
    const stanzas = edit(two, { kind: "stropheToStanza", wordId: 4 });
    expect(shape(stanzas)).toBe("1 2 3 || 4 5 / 6 7 8");
    expect(shape(edit(stanzas, { kind: "joinStanzas", wordId: 4 }))).toBe("1 2 3 | 4 5 / 6 7 8");
  });

  it("keeps both stanza titles when joining stanzas", () => {
    const titled: StudyMetadata = {
      words: { 1: { stanzaDiv: true, stanzaMd: { title: "Two ways" } }, 6: { stanzaDiv: true, stanzaMd: { title: "The end" } } },
    };
    const joined = edit(titled, { kind: "joinStanzas", wordId: 6 });
    expect(shape(joined)).toBe("1 2 3 / 4 5 | 6 7 8");
    expect(joined.words[1].stanzaMd?.title).toBe("Two ways | The end");
    expect(joined.words[6].stanzaMd).toBeUndefined();
  });

  it("doesn't change the metadata it's given", () => {
    const before = JSON.stringify(start);
    edit(start, { kind: "newStanza", wordId: 4 });
    expect(JSON.stringify(start)).toBe(before);
  });
});

describe("moving selected words to another line", () => {
  // Lines: 1 2 3 / 4 5 / 6 7 8
  const move = (ids: number[], target: LineDropTarget, metadata: StudyMetadata = start) => {
    const sel = movableSelection(layout(metadata), ids);
    if (!sel) return "not movable";
    if (!canDropOn(sel, target)) return "not allowed";
    return shape(edit(metadata, ...lineMoveEdits(sel, target)));
  };

  it("joins words to the end of the line above", () => {
    expect(move([4], "prevLine")).toBe("1 2 3 4 / 5 / 6 7 8");
    expect(move([4, 5], "prevLine")).toBe("1 2 3 4 5 / 6 7 8");
  });

  it("takes the words before along when moving the middle of a line up", () => {
    expect(move([7], "prevLine")).toBe("1 2 3 / 4 5 6 7 / 8");
  });

  it("joins words to the start of the line below", () => {
    expect(move([3], "nextLine")).toBe("1 2 / 3 4 5 / 6 7 8");
    expect(move([2], "nextLine")).toBe("1 / 2 3 4 5 / 6 7 8");
    expect(move([4, 5], "nextLine")).toBe("1 2 3 / 4 5 6 7 8");
  });

  it("makes a line of their own where they are", () => {
    expect(move([2], "ownLine")).toBe("1 / 2 / 3 / 4 5 / 6 7 8");
    expect(move([1, 2], "ownLine")).toBe("1 2 / 3 / 4 5 / 6 7 8");
    expect(move([7, 8], "ownLine")).toBe("1 2 3 / 4 5 / 6 / 7 8");
  });

  it("refuses drops that change nothing or leave the strophe", () => {
    expect(move([4, 5], "ownLine")).toBe("not allowed");
    expect(move([1], "prevLine")).toBe("not allowed");
    expect(move([8], "nextLine")).toBe("not allowed");
    const strophes = edit(start, { kind: "newStrophe", wordId: 4 });
    expect(move([4], "prevLine", strophes)).toBe("not allowed");
    expect(move([3], "nextLine", strophes)).toBe("not allowed");
  });

  it("moves only words next to each other in one line", () => {
    expect(move([1, 3], "ownLine")).toBe("not movable");
    expect(move([3, 4], "ownLine")).toBe("not movable");
  });
});

describe("where a drop lands", () => {
  // Lines 1 2 3 / 4 5 / 6 7 8, 30px tall and 10px apart.
  const line = (i: number) => ({ top: i * 40, bottom: i * 40 + 30, left: 0, right: 300 });
  const at = (ids: number[], y: number) => {
    const sel = movableSelection(layout(start), ids)!;
    const k = sel.lineIndex;
    return lineDropAt(sel, y, { own: line(k), prev: k > 0 ? line(k - 1) : undefined, next: k < 2 ? line(k + 1) : undefined }, 8);
  };

  it("is a line of their own between two lines, and a little way into each", () => {
    [63, 75, 87].forEach((y) => expect(at([4], y)).toEqual({ target: "ownLine", side: "below" }));
    [23, 35, 47].forEach((y) => expect(at([4], y)).toEqual({ target: "ownLine", side: "above" }));
  });

  it("joins the line it is on", () => {
    expect(at([4], 100)).toEqual({ target: "nextLine", side: "below" });
    expect(at([4], 10)).toEqual({ target: "prevLine", side: "above" });
  });

  it("is nowhere on their own line, or past the lines beside it", () => {
    expect(at([4], 55)).toBeNull();
    expect(at([1], 90)).toBeNull();
    expect(at([8], 20)).toBeNull();
  });

  it("joins from the space between too, for words that fill their line", () => {
    expect(at([4, 5], 75)).toEqual({ target: "nextLine", side: "below" });
    expect(at([4, 5], 35)).toEqual({ target: "prevLine", side: "above" });
    expect(at([4, 5], 65)).toBeNull();
  });

  it("reaches just past the strophe's first and last lines", () => {
    expect(at([2], -10)).toEqual({ target: "ownLine", side: "above" });
    expect(at([7], 120)).toEqual({ target: "ownLine", side: "below" });
    expect(at([7], 130)).toBeNull();
  });

  it("carries along the words that have to move too", () => {
    const moved = (ids: number[], target: LineDropTarget) => movedWordIds(movableSelection(layout(start), ids)!, target);
    expect(moved([7], "prevLine")).toEqual([6, 7]);
    expect(moved([2], "nextLine")).toEqual([2, 3]);
    expect(moved([7], "ownLine")).toEqual([7]);
  });
});

describe("with the verse-by-verse layout", () => {
  // Two verses; the second has no line break of its own in the Bible text.
  const verses = (): WordProps[] =>
    [1, 2, 3, 4].map((wordId) => ({ wordId, chapter: 1, verse: wordId < 3 ? 1 : 2 }) as unknown as WordProps);
  const linesOf = (metadata: StudyMetadata) =>
    mergeData(verses(), metadata).stanzaProps[0].strophes[0].lines.map((line) => line.words.map((w) => w.wordId));

  it("joins two verses onto one line", () => {
    expect(linesOf(start)).toEqual([[1, 2], [3, 4]]);
    const joined = applyGapEdit(start, mergeData(verses(), start), { kind: "joinLines", wordId: 3 });
    expect(linesOf(joined)).toEqual([[1, 2, 3, 4]]);
  });
});
