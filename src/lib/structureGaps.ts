import type { PassageProps, StropheProps, StudyMetadata, WordMetadata, WordProps } from "@/lib/data";
import { startsSourceLine } from "@/lib/verseLayout";

/*
  Changes to the passage's structure made by dragging (Passage/StructureDragLayer):
  selected words to another line, lines to another strophe, strophes to another
  stanza. Text never changes order, so what moves is the breaks between the pieces.
  They are written as the same word metadata the toolbar's structure buttons use.
*/

/** A line break to add or take out just before a word. */
export type LineEdit = { kind: "splitLine" | "joinLines"; wordId: number };

const wordsOf = (passage: PassageProps): WordProps[] =>
  passage.stanzaProps.flatMap((stanza) => stanza.strophes.flatMap((strophe) => strophe.lines.flatMap((line) => line.words)));

/** A copy of the study's metadata to change, and the changes drags are made of. */
const editing = (metadata: StudyMetadata, passage: PassageProps) => {
  const next: StudyMetadata = structuredClone(metadata);
  next.words = next.words ?? {};
  const words = new Map(wordsOf(passage).map((word) => [word.wordId, word]));
  const set = (wordId: number, patch: Partial<WordMetadata>) => {
    next.words[wordId] = { ...(next.words[wordId] || {}), ...patch };
  };
  const drop = (wordId: number, ...keys: (keyof WordMetadata)[]) => {
    const entry = next.words[wordId];
    if (entry) keys.forEach((key) => delete entry[key]);
  };
  /** Where the Bible text itself starts a line. */
  const isSource = (wordId: number) => {
    const word = words.get(wordId);
    return word !== undefined && startsSourceLine(word);
  };
  /** The word starts a line, whatever else changes around it. */
  const startLine = (wordId: number) => {
    if (!isSource(wordId)) set(wordId, { lineBreak: true });
    drop(wordId, "ignoreNewLine");
  };
  /** The Bible's own break is switched off; a break someone added is removed. */
  const joinLine = (wordId: number) => {
    drop(wordId, "lineBreak", "ignoreNewLine");
    if (isSource(wordId)) set(wordId, { ignoreNewLine: true });
  };
  return { next, set, drop, startLine, joinLine };
};

/** The study's metadata after some line edits. Returns a new object; `metadata` is not changed. */
export const applyLineEdits = (metadata: StudyMetadata, passage: PassageProps, edits: LineEdit[]): StudyMetadata => {
  const { next, startLine, joinLine } = editing(metadata, passage);
  edits.forEach(({ kind, wordId }) => (kind === "splitLine" ? startLine(wordId) : joinLine(wordId)));
  return next;
};

/* ---------- Moving selected words to another line (drag and drop) ---------- */

/*
  Selected words dragged onto the line above join the end of it; onto the line
  below, the start of it; between their line and the one above or below, they
  become a line of their own (see lineDropAt). Words never change order, so moving
  the middle of a line up takes the words before it along (and down, the words
  after it), and a line of their own is made where they already are.
*/
export type LineDropTarget = "prevLine" | "nextLine" | "ownLine";

/** Where the selected words sit: their line's words, and the line's place in its strophe. */
export type MovableSelection = {
  /** Ids of the selection's first and last words. */
  first: number;
  last: number;
  /** Ids of the first and last words of the line they're in. */
  lineFirst: number;
  lineLast: number;
  /** The line's index in its strophe, and how many lines the strophe has. */
  lineIndex: number;
  lineCount: number;
  /** The first word of the next line in the strophe, if there is one. */
  nextLineFirst?: number;
};

/**
  The selection as something that can be dragged: words next to each other,
  all in one line. Otherwise null (the selection can't be moved).
*/
export const movableSelection = (passage: PassageProps, wordIds: number[]): MovableSelection | null => {
  if (wordIds.length === 0) return null;
  const ids = [...new Set(wordIds)].sort((a, b) => a - b);
  for (const stanza of passage.stanzaProps) {
    for (const strophe of stanza.strophes) {
      for (let i = 0; i < strophe.lines.length; i++) {
        const words = strophe.lines[i].words.map((w) => w.wordId);
        if (!words.includes(ids[0])) continue;
        // All in this line, with no gaps between them.
        const start = words.indexOf(ids[0]);
        const together = ids.every((id, k) => words[start + k] === id);
        if (!together) return null;
        return {
          first: ids[0],
          last: ids[ids.length - 1],
          lineFirst: words[0],
          lineLast: words[words.length - 1],
          lineIndex: i,
          lineCount: strophe.lines.length,
          nextLineFirst: strophe.lines[i + 1]?.words[0]?.wordId,
        };
      }
    }
  }
  return null;
};

/** Whether the selection can be dropped there. */
export const canDropOn = (sel: MovableSelection, target: LineDropTarget): boolean => {
  if (target === "prevLine") return sel.lineIndex > 0;
  if (target === "nextLine") return sel.lineIndex < sel.lineCount - 1 && sel.nextLineFirst !== undefined;
  return !(sel.first === sel.lineFirst && sel.last === sel.lineLast);
};

/** The line-break changes a drop makes, in order; empty if it can't be dropped there. */
export const lineMoveEdits = (sel: MovableSelection, target: LineDropTarget): LineEdit[] => {
  if (!canDropOn(sel, target)) return [];
  const edits: LineEdit[] = [];
  const after = sel.last < sel.lineLast ? sel.last + 1 : null;
  if (target === "prevLine") {
    // The line's start joins the line above; the rest stays on a line below.
    edits.push({ kind: "joinLines", wordId: sel.lineFirst });
    if (after !== null) edits.push({ kind: "splitLine", wordId: after });
  } else if (target === "nextLine") {
    // The line below joins on; the words before the selection keep their line.
    edits.push({ kind: "joinLines", wordId: sel.nextLineFirst! });
    if (sel.first > sel.lineFirst) edits.push({ kind: "splitLine", wordId: sel.first });
  } else {
    if (sel.first > sel.lineFirst) edits.push({ kind: "splitLine", wordId: sel.first });
    if (after !== null) edits.push({ kind: "splitLine", wordId: after });
  }
  return edits;
};

/** The words a drop moves (dragging the middle of a line carries the words beside it along). */
export const movedWordIds = (sel: MovableSelection, target: LineDropTarget): number[] => {
  const [from, to] =
    target === "prevLine" ? [sel.lineFirst, sel.last] : target === "nextLine" ? [sel.first, sel.lineLast] : [sel.first, sel.last];
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
};

export type Box = { top: number; bottom: number; left: number; right: number };

/** Where a drop lands; `side`: which side of their own line the pointer is on. */
export type LineDrop = { target: LineDropTarget; side: "above" | "below" };

// How far past the strophe's first or last line still counts as beside it, in px.
const OUTER_BAND = 8;

/**
  The drop at height `y`, for words from the line `own`, with the lines above and
  below it in the strophe. Between two lines, and `edge` px into each, they go on a
  line of their own; further onto the other line, they join it. Words that fill
  their line already have it to themselves, so the space between joins too.
*/
export const lineDropAt = (
  sel: MovableSelection,
  y: number,
  { own, prev, next }: { own: Box; prev?: Box; next?: Box },
  edge: number
): LineDrop | null => {
  const splits = canDropOn(sel, "ownLine");
  if (splits && y >= own.bottom - edge && y <= (next ? next.top : own.bottom + OUTER_BAND) + edge) return { target: "ownLine", side: "below" };
  if (splits && y <= own.top + edge && y >= (prev ? prev.bottom : own.top - OUTER_BAND) - edge) return { target: "ownLine", side: "above" };
  if (next && y > own.bottom && y <= next.bottom) return { target: "nextLine", side: "below" };
  if (prev && y < own.top && y >= prev.top) return { target: "prevLine", side: "above" };
  return null;
};

/* ---------- Moving lines to another strophe, and strophes to another stanza ---------- */

/** First and last word ids. */
export type Span = { first: number; last: number };
/** What is dragged, and the strophe and stanza it is in (for several strophes, the first of them). */
export type Block = Span & { strophe: Span; stanza: Span };

/*
  Down ("next", "Below"), whatever follows in the same strophe or stanza comes
  along; up ("prev", "Above"), whatever comes before.
*/
export type BlockTarget =
  | "nextStrophe" | "prevStrophe" | "newStropheBelow" | "newStropheAbove"
  | "nextStanza" | "prevStanza" | "newStanzaBelow" | "newStanzaAbove"
  // Whole strophes become one with the strophe right beside them, in its stanza.
  | "mergeNext" | "mergePrev";

const isMerge = (target: BlockTarget) => target === "mergeNext" || target === "mergePrev";
const isDown = (target: BlockTarget) => target.startsWith("next") || target.endsWith("Below") || target === "mergeNext";
const containerOf = (block: Block, target: BlockTarget): Span => (/strophe/i.test(target) ? block.strophe : block.stanza);

const spanOf = (words: WordProps[]): Span => ({ first: words[0].wordId, last: words[words.length - 1].wordId });
export const spanOfStrophe = (strophe: StropheProps): Span => spanOf(strophe.lines.flatMap((line) => line.words));

/** The strophes that hold any of these words. */
export const strophesHolding = (passage: PassageProps, spans: Span[]): StropheProps[] =>
  passage.stanzaProps
    .flatMap((stanza) => stanza.strophes)
    .filter((strophe) => {
      const own = spanOfStrophe(strophe);
      return spans.some(({ first, last }) => first <= own.last && last >= own.first);
    });

/** Selected words as something to drag out of their strophe: next to each other, all in one strophe. */
export const wordBlock = (passage: PassageProps, wordIds: number[]): Block | null => {
  const ids = [...new Set(wordIds)].sort((a, b) => a - b);
  if (ids.length === 0) return null;
  for (const stanza of passage.stanzaProps) {
    for (const strophe of stanza.strophes) {
      const words = strophe.lines.flatMap((line) => line.words);
      const start = words.findIndex((word) => word.wordId === ids[0]);
      if (start < 0) continue;
      if (!ids.every((id, i) => words[start + i]?.wordId === id)) return null;
      return {
        first: ids[0],
        last: ids[ids.length - 1],
        strophe: spanOf(words),
        stanza: spanOf(stanza.strophes.flatMap((s) => s.lines.flatMap((line) => line.words))),
      };
    }
  }
  return null;
};

/** Selected strophes as something to drag: next to each other, all in one stanza. */
export const stropheBlock = (passage: PassageProps, stropheIds: number[]): Block | null => {
  const ids = [...new Set(stropheIds)].sort((a, b) => a - b);
  if (ids.length === 0) return null;
  for (const stanza of passage.stanzaProps) {
    const start = stanza.strophes.findIndex((strophe) => strophe.stropheId === ids[0]);
    if (start < 0) continue;
    if (!ids.every((id, i) => stanza.strophes[start + i]?.stropheId === id)) return null;
    const spans = stanza.strophes.map((strophe) => spanOf(strophe.lines.flatMap((line) => line.words)));
    return {
      first: spans[start].first,
      last: spans[start + ids.length - 1].last,
      strophe: spans[start],
      stanza: { first: spans[0].first, last: spans[spans.length - 1].last },
    };
  }
  return null;
};

/** Whether the move is possible and would change anything. */
export const canMoveBlock = (passage: PassageProps, block: Block, target: BlockTarget): boolean => {
  // A merge is with what is right beside the block; the others, with what is beside its strophe or stanza.
  const container = isMerge(target) ? block : containerOf(block, target);
  if (target.startsWith("new")) return isDown(target) ? block.first > container.first : block.last < container.last;
  const all = spanOf(wordsOf(passage));
  return isDown(target) ? container.last < all.last : container.first > all.first;
};

/** Everything the move takes along. */
export const movedBlock = (block: Block, target: BlockTarget): Span =>
  isMerge(target) ? { first: block.first, last: block.last } :
  isDown(target) ? { first: block.first, last: containerOf(block, target).last } : { first: containerOf(block, target).first, last: block.last };

/**
  The study's metadata after a move. Headings, colours and collapsing stay with the
  text that is left behind and with the strophe or stanza that is joined; when nothing
  is left behind the two are merged, and the stanza headings joined with " | ".
  Strophe headings are kept by first word, in the notes: `stropheStarts` gives the
  strophes whose first word is now another one. `joinLine`: the words join the
  neighbouring strophe's line instead of having their own.
*/
export const applyBlockMove = (
  metadata: StudyMetadata,
  passage: PassageProps,
  block: Block,
  target: BlockTarget,
  joinLine = false
): { metadata: StudyMetadata; stropheStarts: Map<number, number> } => {
  const edit = editing(metadata, passage);
  const { next, set, drop } = edit;
  const stropheStarts = new Map<number, number>();
  const result = { metadata: next, stropheStarts };
  if (!canMoveBlock(passage, block, target)) return result;

  const firstOf = (strophe: PassageProps["stanzaProps"][number]["strophes"][number]) => strophe.lines[0].words[0].wordId;
  const stanzas = passage.stanzaProps.map((stanza) => firstOf(stanza.strophes[0]));
  const strophes = new Set(passage.stanzaProps.flatMap((stanza) => stanza.strophes.map(firstOf)));
  const lastWord = spanOf(wordsOf(passage)).last;
  const container = containerOf(block, target);
  const down = isDown(target);
  /** The first word of what is left behind, going up; it may be the next strophe's or stanza's, or past the end. */
  const rest = block.last + 1;

  /** Moves the break at the start of a stanza, with its heading, or merges that stanza into the one before. */
  const moveStanza = (from: number, to: number) => {
    const moved = next.words[from]?.stanzaMd;
    drop(from, "stanzaDiv", "stanzaMd");
    if (to <= lastWord && !stanzas.includes(to)) {
      set(to, { stanzaDiv: true, stanzaMd: moved });
      return;
    }
    const kept = stanzas[stanzas.indexOf(from) - 1];
    const title = [next.words[kept]?.stanzaMd?.title, moved?.title].filter(Boolean).join(" | ");
    if (title) set(kept, { stanzaMd: { ...next.words[kept]?.stanzaMd, title } });
  };

  switch (target) {
    case "nextStrophe":
    case "prevStrophe": {
      // The break between the two strophes goes to the other side of what moves.
      const from = down ? container.last + 1 : container.first;
      const to = down ? block.first : rest;
      if (stanzas.includes(from)) moveStanza(from, to);
      const moved = next.words[from]?.stropheMd;
      drop(from, "stropheDiv", "stropheMd");
      if (to <= lastWord && !strophes.has(to)) {
        set(to, { stropheDiv: true, stropheMd: moved });
        stropheStarts.set(from, to);
      }
      if (joinLine) edit.joinLine(from);
      else edit.startLine(from);
      break;
    }
    case "newStropheBelow":
      set(block.first, { stropheDiv: true });
      break;
    case "newStropheAbove":
      set(rest, { stropheDiv: true, stropheMd: next.words[container.first]?.stropheMd });
      drop(container.first, "stropheMd");
      stropheStarts.set(container.first, rest);
      break;
    case "nextStanza":
    case "prevStanza": {
      const from = down ? container.last + 1 : container.first;
      moveStanza(from, down ? block.first : rest);
      // It still starts a strophe.
      set(from, { stropheDiv: true });
      break;
    }
    case "mergeNext":
    case "mergePrev": {
      const from = down ? rest : block.first;
      if (stanzas.includes(from)) moveStanza(from, down ? block.first : rest);
      // Every strophe after the first loses its start, and keeps its lines. The
      // first keeps its colour; their headings are joined with the notes.
      const starts = [...strophes].filter((id) => (id > block.first && id <= block.last) || id === from);
      starts.forEach((id) => {
        drop(id, "stropheDiv", "stropheMd");
        edit.startLine(id);
      });
      break;
    }
    case "newStanzaBelow":
      set(block.first, { stanzaDiv: true, stropheDiv: true });
      break;
    case "newStanzaAbove":
      set(rest, { stanzaDiv: true, stropheDiv: true, stanzaMd: next.words[container.first]?.stanzaMd });
      // Empty, not missing: a missing one is put back for the passage's first stanza.
      set(container.first, { stanzaMd: {} });
      break;
  }
  return result;
};
