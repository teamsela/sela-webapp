/*
  How to share the screen between Hebrew and English when text wraps.

  Each verse starts at the same height in both languages, so when one side wraps
  to more rows than the other, the shorter side is left with a gap. The best
  split is the one where most verses take the same number of rows on each side.
  It depends on the passage, the screen and the zoom, so it is worked out by
  counting the rows each verse would take at every split we allow.
*/

/**
 * The widths of a line's words, in order, how far its overflow is indented, and
 * how much shorter its first row is (beside a strophe's buttons).
 */
export type Line = { words: number[]; indent: number; firstRowGap?: number };
/** One verse: its lines in each language. */
export type VerseWidths = { hebrew: Line[]; english: Line[] };

/** English always gets at least half. Below this, Hebrew looks cramped and few more verses match. */
const MIN_PERCENT = 37;
const MAX_PERCENT = 50;
/** Where to stay when the split makes no difference, as in short lines of poetry. */
const USUAL_PERCENT = 45;

/** How many rows a line wraps to, filling each row as the browser does. */
const rowsInLine = ({ words, indent, firstRowGap = 0 }: Line, room: number) => {
  let rows = 1;
  let used = 0;
  words.forEach((width) => {
    if (used > 0 && used + width > (rows === 1 ? room - firstRowGap : room)) {
      rows += 1;
      used = indent;
    }
    used += width;
  });
  return rows;
};

const rowsInVerse = (lines: Line[], room: number) =>
  lines.reduce((total, line) => total + rowsInLine(line, room), 0);

/**
 * Hebrew's share of `room`, the width the two languages have between them for text.
 */
export const hebrewShare = (verses: VerseWidths[], room: number): number => {
  let best = { percent: USUAL_PERCENT, gaps: Infinity, height: Infinity };
  for (let percent = MIN_PERCENT; percent <= MAX_PERCENT; percent += 1) {
    const hebrewRoom = (room * percent) / 100;
    const englishRoom = (room * (100 - percent)) / 100;
    let gaps = 0;
    let height = 0;
    verses.forEach((verse) => {
      const hebrew = rowsInVerse(verse.hebrew, hebrewRoom);
      const english = rowsInVerse(verse.english, englishRoom);
      gaps += Math.abs(hebrew - english);
      height += Math.max(hebrew, english);
    });
    // Fewest gaps, then the shortest page, then the least change from usual.
    const better =
      gaps - best.gaps ||
      height - best.height ||
      Math.abs(percent - USUAL_PERCENT) - Math.abs(best.percent - USUAL_PERCENT);
    if (better < 0) best = { percent, gaps, height };
  }
  return best.percent / 100;
};
