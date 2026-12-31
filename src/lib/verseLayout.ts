import type { LineProps, PassageProps, WordProps } from "./data";

/*
  How a passage is divided into lines. Every verse starts on a new line, in
  every book, and any line division the Bible text has inside a verse (poetry,
  wherever it occurs) is kept. The translation's paragraph gaps are not shown.
  A verse divided into lines is poetry, whose lines never wrap (keepLinesOnOneRow).
*/

/** Books that are poetry throughout, one-line verses included. */
const POETRY_BOOKS = new Set(["psalms", "proverbs", "songs", "lamentations"]);

/** Whether `word` begins a verse other than the passage's first. */
export const startsNewVerse = (word: WordProps, previous: WordProps | undefined) =>
  previous !== undefined && (previous.verse !== word.verse || previous.chapter !== word.chapter);

/** Whether the text itself starts a line here (needs `newVerse`, which mergeData sets). */
export const startsSourceLine = (word: WordProps) =>
  Boolean(word.newVerse || word.BSBnewLine || word.BSBstanzaBreak);

const verseKey = (word: WordProps) => `${word.chapter}:${word.verse}`;

/**
 * The verses set as poetry: those divided into lines, plus a one-line verse
 * between two of them. A paragraph break alone doesn't count: prose has
 * those in the middle of verses too.
 */
export const findPoeticVerses = (words: WordProps[], book?: string): { has: (word: WordProps) => boolean } => {
  if (book && POETRY_BOOKS.has(book.toLowerCase())) return { has: () => true };

  const verses: string[] = [];
  const divided = new Set<string>();
  words.forEach((word, i) => {
    const key = verseKey(word);
    if (i === 0 || startsNewVerse(word, words[i - 1])) verses.push(key);
    else if (word.BSBnewLine && !word.BSBstanzaBreak) divided.add(key);
  });
  const poetic = new Set(
    verses.filter((key, i) => divided.has(key) || (divided.has(verses[i - 1]) && divided.has(verses[i + 1]))),
  );
  return { has: (word) => poetic.has(verseKey(word)) };
};

/**
 * Groups a strophe's lines into the rows that line up across the Hebrew,
 * counter and English columns. A row runs from one verse number to the next;
 * with `perLine` (the in-text counter is on) every line is its own row, so each
 * count stays beside its line.
 */
export const groupVerseRows = (lines: LineProps[], perLine: boolean): LineProps[][] => {
  const rows: LineProps[][] = [];
  lines.forEach((line) => {
    if (rows.length === 0 || perLine || line.words[0]?.newVerse) rows.push([line]);
    else rows[rows.length - 1].push(line);
  });
  return rows;
};

/**
 * Whether the overflow of a wrapped line is indented, so it can't be taken for
 * a new line: poetry, and any verse that is divided into lines.
 */
export const indentsOverflow = (lines: LineProps[], index: number) => {
  const startsVerse = (line: LineProps) => Boolean(line.words[0]?.showVerseNum);
  const next = lines[index + 1];
  return Boolean(lines[index].poetic) || !startsVerse(lines[index]) || (next !== undefined && !startsVerse(next));
};

/** Longer than any line of poetry, which seldom has more than seven words. */
const MAX_WORDS_ON_ONE_ROW = 12;

/**
 * Marks the lines that never wrap: those of a verse divided into lines, which is
 * what makes it poetry. A verse that is one undivided line may wrap, in any book.
 *
 * It goes by the lines on show, so the user's own divisions and merges count. A
 * paragraph break in the middle of a prose verse isn't a line division.
 */
export const keepLinesOnOneRow = (passage: PassageProps) => {
  const lines = passage.stanzaProps.flatMap((stanza) => stanza.strophes).flatMap((strophe) => strophe.lines);
  const verses: LineProps[][] = [];
  lines.forEach((line, i) => {
    if (i === 0 || startsNewVerse(line.words[0], lines[i - 1].words[0])) verses.push([line]);
    else verses[verses.length - 1].push(line);
  });
  verses.forEach((verse) => {
    const divided = verse.some((line, i) => i > 0 && (line.poetic || line.words[0].metadata?.lineBreak));
    verse.forEach((line) => {
      line.oneRow = divided && line.words.length <= MAX_WORDS_ON_ONE_ROW;
    });
  });
};

/** Whether any line of the passage must stay on one row. */
export const hasOneRowLines = (passage: PassageProps) =>
  passage.stanzaProps.some((stanza) => stanza.strophes.some((strophe) => strophe.lines.some((line) => line.oneRow)));
