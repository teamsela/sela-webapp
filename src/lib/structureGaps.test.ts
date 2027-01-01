import { describe, expect, it } from "vitest";

import type { PassageProps, StudyMetadata, WordProps } from "@/lib/data";
import { mergeData } from "@/lib/utils";
import {
  applyBlockMove,
  applyLineEdits,
  BlockTarget,
  canDropOn,
  canMoveBlock,
  LineDropTarget,
  lineDropAt,
  LineEdit,
  lineMoveEdits,
  movableSelection,
  movedBlock,
  movedWordIds,
  stropheBlock,
  strophesHolding,
  wordBlock,
} from "@/lib/structureGaps";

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

const edit = (metadata: StudyMetadata, ...edits: LineEdit[]): StudyMetadata => applyLineEdits(metadata, layout(metadata), edits);

const start: StudyMetadata = { words: { 1: { stanzaDiv: true } } };

describe("applyLineEdits", () => {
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

  it("doesn't change the metadata it's given", () => {
    const before = JSON.stringify(start);
    edit(start, { kind: "joinLines", wordId: 4 });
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
    const strophes: StudyMetadata = { words: { 1: { stanzaDiv: true }, 4: { stropheDiv: true } } };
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
    const joined = applyLineEdits(start, mergeData(verses(), start), [{ kind: "joinLines", wordId: 3 }]);
    expect(linesOf(joined)).toEqual([[1, 2, 3, 4]]);
  });
});

describe("moving lines to another strophe", () => {
  // 1 2 3 / 4 5 | 6 7 8
  const two: StudyMetadata = {
    words: { 1: { stanzaDiv: true, stropheMd: { color: { fill: "red" } } }, 6: { stropheDiv: true, stropheMd: { color: { fill: "blue" } } } },
  } as unknown as StudyMetadata;
  const move = (metadata: StudyMetadata, ids: number[], target: BlockTarget, joinLine = false) => {
    const passage = layout(metadata);
    const block = wordBlock(passage, ids);
    if (!block) return { shape: "not movable" };
    if (!canMoveBlock(passage, block, target)) return { shape: "not allowed" };
    const moved = applyBlockMove(metadata, passage, block, target, joinLine);
    return { shape: shape(moved.metadata), words: moved.metadata.words, starts: [...moved.stropheStarts] };
  };

  it("joins the strophe below, which keeps its colour", () => {
    const { shape, words, starts } = move(two, [4, 5], "nextStrophe");
    expect(shape).toBe("1 2 3 | 4 5 / 6 7 8");
    expect(words![4].stropheMd?.color?.fill).toBe("blue");
    expect(words![6].stropheMd).toBeUndefined();
    expect(starts).toEqual([[6, 4]]);
  });

  it("joins the strophe above, and what is left behind keeps its heading and colour", () => {
    const { shape, words, starts } = move(two, [6, 7], "prevStrophe");
    expect(shape).toBe("1 2 3 / 4 5 / 6 7 | 8");
    expect(words![8].stropheMd?.color?.fill).toBe("blue");
    expect(starts).toEqual([[6, 8]]);
  });

  it("merges the strophes when nothing is left behind", () => {
    expect(move(two, [6, 7, 8], "prevStrophe")).toMatchObject({ shape: "1 2 3 / 4 5 / 6 7 8", starts: [] });
    const down = move(two, [1, 2, 3, 4, 5], "nextStrophe");
    expect(down).toMatchObject({ shape: "1 2 3 / 4 5 / 6 7 8", starts: [] });
    expect(down.words![1].stropheMd?.color?.fill).toBe("red");
  });

  it("joins the neighbouring strophe's line", () => {
    expect(move(two, [5], "nextStrophe", true).shape).toBe("1 2 3 / 4 | 5 6 7 8");
    expect(move(two, [6], "prevStrophe", true).shape).toBe("1 2 3 / 4 5 6 | 7 8");
  });

  it("starts a new strophe, below or above", () => {
    expect(move(two, [4, 5], "newStropheBelow").shape).toBe("1 2 3 | 4 5 | 6 7 8");
    const above = move(two, [1, 2, 3], "newStropheAbove");
    expect(above.shape).toBe("1 2 3 | 4 5 | 6 7 8");
    expect(above.starts).toEqual([[1, 4]]);
    expect(above.words![4].stropheMd?.color?.fill).toBe("red");
  });

  it("refuses moves that change nothing or leave the passage", () => {
    expect(move(two, [6, 7, 8], "newStropheBelow").shape).toBe("not allowed");
    expect(move(two, [6, 7, 8], "newStropheAbove").shape).toBe("not allowed");
    expect(move(two, [6], "nextStrophe").shape).toBe("not allowed");
    expect(move(two, [1], "prevStrophe").shape).toBe("not allowed");
    expect(move(two, [5, 6], "nextStrophe").shape).toBe("not movable");
    expect(move(two, [1, 3], "nextStrophe").shape).toBe("not movable");
  });

  it("takes along what is between the words and where they go", () => {
    const block = wordBlock(layout(two), [2])!;
    expect(movedBlock(block, "nextStrophe")).toEqual({ first: 2, last: 5 });
    expect(movedBlock(block, "newStropheAbove")).toEqual({ first: 1, last: 2 });
  });

  it("moves the stanza's start too, when the strophes are in different stanzas", () => {
    const stanzas: StudyMetadata = {
      words: { 1: { stanzaDiv: true, stanzaMd: { title: "A" } }, 6: { stanzaDiv: true, stanzaMd: { title: "B" } } },
    };
    const down = move(stanzas, [4, 5], "nextStrophe");
    expect(down.shape).toBe("1 2 3 || 4 5 / 6 7 8");
    expect(down.words![4].stanzaMd?.title).toBe("B");
    const up = move(stanzas, [6], "prevStrophe");
    expect(up.shape).toBe("1 2 3 / 4 5 / 6 || 7 8");
    expect(up.words![7].stanzaMd?.title).toBe("B");
    const all = move(stanzas, [6, 7, 8], "prevStrophe");
    expect(all.shape).toBe("1 2 3 / 4 5 / 6 7 8");
    expect(all.words![1].stanzaMd?.title).toBe("A | B");
  });
});

describe("moving strophes to another stanza", () => {
  // 1 2 3 | 4 5 || 6 | 7 8; strophes 0 1 2 3
  const four: StudyMetadata = {
    words: {
      1: { stanzaDiv: true, stanzaMd: { title: "A" } },
      4: { stropheDiv: true },
      6: { stanzaDiv: true, stanzaMd: { title: "B" } },
      7: { stropheDiv: true },
    },
  };
  const move = (ids: number[], target: BlockTarget) => {
    const passage = layout(four);
    const block = stropheBlock(passage, ids);
    if (!block) return "not movable";
    if (!canMoveBlock(passage, block, target)) return "not allowed";
    const { metadata } = applyBlockMove(four, passage, block, target);
    const titles = layout(metadata).stanzaProps.map((stanza) => stanza.metadata?.title ?? "-");
    return `${shape(metadata)}  (${titles.join(", ")})`;
  };

  it("joins the stanza after or before, and both keep their headings", () => {
    expect(move([1], "nextStanza")).toBe("1 2 3 || 4 5 | 6 | 7 8  (A, B)");
    expect(move([2], "prevStanza")).toBe("1 2 3 | 4 5 | 6 || 7 8  (A, B)");
  });

  it("merges the stanzas, and their headings, when nothing is left behind", () => {
    expect(move([0], "nextStanza")).toBe("1 2 3 | 4 5 | 6 | 7 8  (A | B)");
    expect(move([3], "prevStanza")).toBe("1 2 3 | 4 5 | 6 | 7 8  (A | B)");
  });

  it("merges strophes dropped on the one beside them, in the same stanza", () => {
    expect(move([0], "mergeNext")).toBe("1 2 3 / 4 5 || 6 | 7 8  (A, B)");
    expect(move([1], "mergePrev")).toBe("1 2 3 / 4 5 || 6 | 7 8  (A, B)");
  });

  it("merges the last strophe with the first of the next stanza, and the other way round", () => {
    expect(move([1], "mergeNext")).toBe("1 2 3 || 4 5 / 6 | 7 8  (A, B)");
    expect(move([2], "mergePrev")).toBe("1 2 3 | 4 5 / 6 || 7 8  (A, B)");
  });

  it("merges several strophes at once, and the stanzas when one is used up", () => {
    expect(move([0, 1], "mergeNext")).toBe("1 2 3 / 4 5 / 6 | 7 8  (A | B)");
    expect(move([2, 3], "mergePrev")).toBe("1 2 3 | 4 5 / 6 / 7 8  (A | B)");
  });

  it("can't merge past the passage's ends", () => {
    expect(move([3], "mergeNext")).toBe("not allowed");
    expect(move([0], "mergePrev")).toBe("not allowed");
  });

  it("starts a new stanza, without a heading", () => {
    expect(move([1], "newStanzaBelow")).toBe("1 2 3 || 4 5 || 6 | 7 8  (A, -, B)");
    expect(move([0], "newStanzaAbove")).toBe("1 2 3 || 4 5 || 6 | 7 8  (-, A, B)");
  });

  it("finds the dragged text again after the move, and after undoing it", () => {
    const passage = layout(four);
    const block = stropheBlock(passage, [1])!;
    const held = (metadata: StudyMetadata) =>
      strophesHolding(layout(metadata), [block]).map((s) => s.lines.flatMap((line) => line.words.map((w) => w.wordId)).join(" "));
    expect(held(applyBlockMove(four, passage, block, "nextStanza").metadata)).toEqual(["4 5"]);
    expect(held(applyBlockMove(four, passage, block, "mergePrev").metadata)).toEqual(["1 2 3 4 5"]);
    expect(held(four)).toEqual(["4 5"]);
  });

  it("refuses moves that change nothing, leave the passage, or split the selection", () => {
    expect(move([0, 1], "newStanzaBelow")).toBe("not allowed");
    expect(move([3], "nextStanza")).toBe("not allowed");
    expect(move([0], "prevStanza")).toBe("not allowed");
    expect(move([1, 2], "nextStanza")).toBe("not movable");
  });
});
