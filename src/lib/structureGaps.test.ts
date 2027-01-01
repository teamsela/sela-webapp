import { describe, expect, it } from "vitest";

import type { PassageProps, StudyMetadata, WordProps } from "@/lib/data";
import { mergeData } from "@/lib/utils";
import { applyGapEdit, canDropOn, GapEdit, lineMoveEdits, LineDropTarget, linesAfterMove, movableSelection, movedWordIds, sideGapAt, stackedGapAt, flowLines } from "@/lib/structureGaps";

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

describe("finding a gap", () => {
  const box = (top: number, bottom: number, left: number, right: number) => ({ top, bottom, left, right });

  it("finds the gap between stacked boxes, reaching a little into each", () => {
    const rows = [box(0, 40, 0, 300), box(44, 84, 0, 300), box(88, 128, 0, 300)];
    expect(stackedGapAt(rows, { x: 100, y: 42 })).toBe(1);
    expect(stackedGapAt(rows, { x: 100, y: 37 })).toBe(1);
    expect(stackedGapAt(rows, { x: 100, y: 86 })).toBe(2);
    expect(stackedGapAt(rows, { x: 100, y: 20 })).toBeNull();
    expect(stackedGapAt(rows, { x: 400, y: 42 })).toBeNull();
  });

  it("finds the gap between boxes side by side, left to right or right to left", () => {
    const ltr = [box(0, 30, 0, 50), box(0, 30, 58, 100)];
    expect(sideGapAt(ltr, { x: 54, y: 15 }, 2)).toBe(1);
    expect(sideGapAt(ltr, { x: 30, y: 15 }, 2)).toBeNull();
    const rtl = [box(0, 30, 58, 100), box(0, 30, 0, 50)];
    expect(sideGapAt(rtl, { x: 54, y: 15 }, 2)).toBe(1);
    expect(sideGapAt(rtl, { x: 54, y: 40 }, 2)).toBeNull();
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

describe("previewing a move", () => {
  // Lines: 1 2 3 / 4 5 / 6 7 8, as word ids per line.
  const lines = [[1, 2, 3], [4, 5], [6, 7, 8]];
  const preview = (ids: number[], target: LineDropTarget) => {
    const sel = movableSelection(layout(start), ids)!;
    const after = linesAfterMove(lines, sel, target);
    return after && { ...after, moved: movedWordIds(sel, target) };
  };

  it("matches what the drop does", () => {
    // Moving 7 up carries 6 along: 4 5 6 7 / 8
    expect(preview([7], "prevLine")).toEqual({ from: 1, to: 2, lines: [[4, 5, 6, 7], [8]], moved: [6, 7] });
    // Moving 2 down carries 3 along: 1 / 2 3 4 5
    expect(preview([2], "nextLine")).toEqual({ from: 0, to: 1, lines: [[1], [2, 3, 4, 5]], moved: [2, 3] });
    // 7 on its own: 6 / 7 / 8
    expect(preview([7], "ownLine")).toEqual({ from: 2, to: 2, lines: [[6], [7], [8]], moved: [7] });
  });

  it("previews nothing for a drop that isn't allowed", () => {
    expect(preview([1], "prevLine")).toBeNull();
  });
});

describe("flowLines", () => {
  it("keeps each line on a row of its own when there is room", () => {
    expect(flowLines([[50, 40], [30]], { gap: 6, indent: 32, room: Infinity })).toEqual({
      rows: 2,
      lines: [[{ row: 0, start: 0 }, { row: 0, start: 56 }], [{ row: 1, start: 0 }]],
    });
  });

  it("wraps a long line, indented, and starts the next one below it", () => {
    const { rows, lines } = flowLines([[50, 50, 50], [30]], { gap: 6, indent: 32, room: 110 });
    expect(rows).toBe(3);
    expect(lines[0]).toEqual([{ row: 0, start: 0 }, { row: 0, start: 56 }, { row: 1, start: 32 }]);
    expect(lines[1]).toEqual([{ row: 2, start: 0 }]);
  });

  it("leaves room for the buttons on the first row only", () => {
    const { lines } = flowLines([[50, 50], [50, 50]], { gap: 6, indent: 0, room: 110, firstRoom: 60 });
    expect(lines.map((line) => line.map((w) => w.row))).toEqual([[0, 1], [2, 2]]);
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
