import type { PassageProps, StudyMetadata, WordMetadata, WordProps } from "@/lib/data";
import { startsSourceLine } from "@/lib/verseLayout";

/*
  Changes to the passage's structure at one gap between its pieces: between two
  lines, words, strophes or stanzas. Dragging words to another line
  (Passage/LineDragLayer) is made up of these.

  Each edit names the word just after the gap (the first word of the line,
  strophe or stanza below or after it), and `applyGapEdit` turns it into the
  same word metadata the toolbar's structure buttons write.
*/

export type GapEditKind =
  | "splitLine"
  | "joinLines"
  | "newStrophe"
  | "newStanza"
  | "joinStrophes"
  | "stropheToStanza"
  | "joinStanzas";

export type GapEdit = { kind: GapEditKind; wordId: number };

const findWord = (passage: PassageProps, wordId: number): WordProps | undefined => {
  for (const stanza of passage.stanzaProps) {
    for (const strophe of stanza.strophes) {
      for (const line of strophe.lines) {
        const word = line.words.find((w) => w.wordId === wordId);
        if (word) return word;
      }
    }
  }
  return undefined;
};

/** The stanza a word is in, by index. */
const stanzaIndexOf = (passage: PassageProps, wordId: number): number =>
  passage.stanzaProps.findIndex((stanza) =>
    stanza.strophes.some((strophe) => strophe.lines.some((line) => line.words.some((w) => w.wordId === wordId)))
  );

/**
  The study's word metadata after one gap edit. `passage` is the passage as
  shown (it tells which line breaks come from the Bible's own layout, and the
  stanza titles to merge). Returns a new object; `metadata` is not changed.
*/
export const applyGapEdit = (metadata: StudyMetadata, passage: PassageProps, edit: GapEdit): StudyMetadata => {
  const next: StudyMetadata = structuredClone(metadata);
  next.words = next.words ?? {};
  const id = edit.wordId;
  const set = (wordId: number, patch: Partial<WordMetadata>) => {
    next.words[wordId] = { ...(next.words[wordId] || {}), ...patch };
  };
  const drop = (wordId: number, ...keys: (keyof WordMetadata)[]) => {
    const entry = next.words[wordId];
    if (!entry) return;
    keys.forEach((key) => delete entry[key]);
  };
  // A line break that stays put whatever else changes around it.
  const keepLineStart = (wordId: number) => {
    set(wordId, { lineBreak: true });
    drop(wordId, "ignoreNewLine");
  };

  switch (edit.kind) {
    case "splitLine":
      keepLineStart(id);
      break;
    case "joinLines": {
      // The Bible's own break is switched off; a break someone added is removed.
      const word = findWord(passage, id);
      drop(id, "lineBreak");
      if (word && startsSourceLine(word)) set(id, { ignoreNewLine: true });
      else drop(id, "ignoreNewLine");
      break;
    }
    case "newStrophe":
      set(id, { stropheDiv: true });
      break;
    case "newStanza":
    case "stropheToStanza":
      set(id, { stropheDiv: true, stanzaDiv: true });
      break;
    case "joinStrophes":
      // The strophe's first line stays a line of its own.
      drop(id, "stropheDiv", "stropheMd");
      keepLineStart(id);
      break;
    case "joinStanzas": {
      // Both titles are kept, joined, on the stanza that remains (as the
      // toolbar's "merge with previous stanza" does).
      const at = stanzaIndexOf(passage, id);
      const before = passage.stanzaProps[at - 1];
      const after = passage.stanzaProps[at];
      const title = [before?.metadata?.title ?? "", after?.metadata?.title ?? ""].filter(Boolean).join(" | ");
      const firstOfBefore = before?.strophes[0]?.lines[0]?.words[0]?.wordId;
      if (title && firstOfBefore !== undefined) {
        set(firstOfBefore, { stanzaMd: { ...(next.words[firstOfBefore]?.stanzaMd ?? {}), title } });
      }
      drop(id, "stanzaDiv", "stanzaMd");
      // The gap stays a strophe break.
      set(id, { stropheDiv: true });
      break;
    }
  }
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
export const lineMoveEdits = (sel: MovableSelection, target: LineDropTarget): GapEdit[] => {
  if (!canDropOn(sel, target)) return [];
  const edits: GapEdit[] = [];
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
