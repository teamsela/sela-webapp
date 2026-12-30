/*
  How to share the screen between Hebrew and English when text wraps.

  Hebrew says the same thing in less space, so equal columns leave gaps beside
  every verse, where Hebrew waits for the longer English to finish. Giving each
  language its share of the total text makes both wrap to about the same number
  of rows.
*/

/** English always gets at least half, and Hebrew at least two fifths. */
const MIN_SHARE = 0.4;
const MAX_SHARE = 0.5;
/** Steps of 5%, so collapsing a strophe or a small edit doesn't shift the columns. */
const STEP = 0.05;

/** The Hebrew column's share of the width, from the total width of each language's words. */
export const hebrewShare = (hebrewWidth: number, englishWidth: number): number => {
  if (hebrewWidth <= 0 || englishWidth <= 0) return MAX_SHARE;
  const share = Math.round(hebrewWidth / (hebrewWidth + englishWidth) / STEP) * STEP;
  return Math.min(MAX_SHARE, Math.max(MIN_SHARE, share));
};
