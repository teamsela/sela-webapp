import type { PassageProps, StudyMetadata, WordMetadata, WordProps } from "@/lib/data";
import { startsSourceLine } from "@/lib/verseLayout";

/*
  Editing the passage's structure from the gaps between its pieces.

  On desktop, hovering the gap between two lines, two words, two strophes or
  two stanzas shows what can be done there (see Passage/StructureGapLayer):

    between two lines of a strophe   join the lines, or start a strophe or a stanza
    between two words of a line      split the line there
    between two strophes             join them, or make the gap a stanza break
    between two stanzas              join them

  Divisions only ever start at the start of a line. Each edit names the word
  just after the gap (the first word of the line, strophe or stanza below or
  after it), and `applyGapEdit` turns it into the same word metadata the
  toolbar's structure buttons write.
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

/** What each edit is called on its button, and in the undo history. */
export const GAP_EDIT_LABELS: Record<GapEditKind, string> = {
  splitLine: "Split line here",
  joinLines: "Join lines",
  newStrophe: "New strophe",
  newStanza: "New stanza",
  joinStrophes: "Join strophes",
  stropheToStanza: "Make it a stanza break",
  joinStanzas: "Join stanzas",
};

/** The kinds of gap, and the edits each one offers, in button order. */
export type GapKind = "word" | "line" | "strophe" | "stanza";
export const GAP_EDITS: Record<GapKind, GapEditKind[]> = {
  word: ["splitLine"],
  line: ["joinLines", "newStrophe", "newStanza"],
  strophe: ["joinStrophes", "stropheToStanza"],
  stanza: ["joinStanzas"],
};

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

/* ---------- Finding the gap under the pointer (pure, for testing) ---------- */

export type Box = { top: number; bottom: number; left: number; right: number };
export type Point = { x: number; y: number };

/** How far a gap reaches into the boxes on each side of it, in px. */
export const GAP_REACH = 4;

/**
  The gap between two stacked boxes that holds `y` (from the bottom of one,
  less `reach`, to the top of the next, plus `reach`), and inside the boxes'
  horizontal span. Returns the index of the box AFTER the gap.
*/
export const stackedGapAt = (boxes: Box[], p: Point, reach = GAP_REACH): number | null => {
  for (let i = 1; i < boxes.length; i++) {
    const a = boxes[i - 1];
    const b = boxes[i];
    if (b.top < a.bottom - 1) continue; // not stacked
    const left = Math.min(a.left, b.left);
    const right = Math.max(a.right, b.right);
    if (p.x < left || p.x > right) continue;
    if (p.y >= a.bottom - reach && p.y <= b.top + reach) return i;
  }
  return null;
};

/**
  The gap between two boxes side by side (in either reading direction) that
  holds `x`, inside both boxes' vertical span. Returns the index of the box
  AFTER the gap, in the order given.
*/
export const sideGapAt = (boxes: Box[], p: Point, reach = GAP_REACH): number | null => {
  for (let i = 1; i < boxes.length; i++) {
    const a = boxes[i - 1];
    const b = boxes[i];
    const top = Math.max(a.top, b.top);
    const bottom = Math.min(a.bottom, b.bottom);
    if (bottom <= top || p.y < top || p.y > bottom) continue;
    // Left to right, or right to left (Hebrew).
    const [lo, hi] = b.left >= a.right - 1 ? [a.right, b.left] : a.left >= b.right - 1 ? [b.right, a.left] : [NaN, NaN];
    if (Number.isNaN(lo)) continue;
    if (p.x >= lo - reach && p.x <= hi + reach) return i;
  }
  return null;
};
