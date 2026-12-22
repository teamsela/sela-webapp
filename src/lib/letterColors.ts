/*
  Letter colours: Sounds, Hebrew Letters Distribution and PGN Hebrew Affixes
  colour single letters across the passage. They are view state, not study
  metadata, but the clear buttons change them, so undo/redo carries them too.

  `clearedWordIds` are the words Clear selection's color took the letter colours off. They
  belong to one set of highlights: once a letter tool changes what it colours,
  every word is coloured again.
*/

export type LetterColorState = {
  soundIds: string[];
  soundOn: boolean;
  letterIds: string[];
  letterOn: boolean;
  pgnCodes: string[];
  pgnOn: boolean;
  clearedWordIds: number[];
};

export const LETTER_COLORS_OFF: LetterColorState = {
  soundIds: [],
  soundOn: false,
  letterIds: [],
  letterOn: false,
  pgnCodes: [],
  pgnOn: false,
  clearedWordIds: [],
};

/** Identifies what the letter tools colour, ignoring the cleared words. */
export const letterHighlightSignature = (s: Omit<LetterColorState, "clearedWordIds">) =>
  JSON.stringify([s.soundOn, s.soundIds, s.letterOn, s.letterIds, s.pgnOn, s.pgnCodes]);

/** True when any letter is coloured somewhere in the passage. */
export const hasLetterColors = (s: LetterColorState) =>
  (s.soundOn && s.soundIds.length > 0) ||
  (s.letterOn && s.letterIds.length > 0) ||
  (s.pgnOn && s.pgnCodes.length > 0);

export const sameLetterColors = (a: LetterColorState, b: LetterColorState) =>
  letterHighlightSignature(a) === letterHighlightSignature(b) &&
  a.clearedWordIds.length === b.clearedWordIds.length &&
  a.clearedWordIds.every((id, i) => id === b.clearedWordIds[i]);

/** The same highlights with the letter colours taken off `wordIds` too. */
export const withLetterColorsCleared = (s: LetterColorState, wordIds: number[]): LetterColorState => ({
  ...s,
  clearedWordIds: [...new Set([...s.clearedWordIds, ...wordIds])].sort((a, b) => a - b),
});
