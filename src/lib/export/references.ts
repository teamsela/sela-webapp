import type { LineProps, PassageProps } from "@/lib/data";

/*
  Scripture references for exports, in the house style a journal asks for.

    SBL style (SBL Handbook of Style: JBL, CBQ, BBR…)  Ps 1:3a, Ps 1:1d–2a (en dash)
    Sage (JSOT)                                       Ps. 1.3a, Ps. 1.1d-2a (hyphen)

  Lines can start or end partway through a verse, so a line is referenced by
  its place in the verse: the lines that touch a verse are lettered a, b, c…
  in order. A verse that lies on one line alone takes no letter. A line that
  runs from one verse into the next is a range (1d–2a).
*/

export type RefStyle = "sbl" | "sage";

/** Where a point falls: chapter, verse, and the line's letter within the verse ("" for a verse on one line). */
export type RefPoint = { chapter: number; verse: number; letter: string };

/** SBL Handbook abbreviations for the books, keyed as Sela names them. */
export const BOOK_ABBREVIATIONS: Record<string, string> = {
  genesis: "Gen", exodus: "Exod", leviticus: "Lev", numbers: "Num", deuteronomy: "Deut",
  joshua: "Josh", judges: "Judg", ruth: "Ruth", "1 samuel": "1 Sam", "2 samuel": "2 Sam",
  "1 kings": "1 Kgs", "2 kings": "2 Kgs", "1 chronicles": "1 Chr", "2 chronicles": "2 Chr",
  ezra: "Ezra", nehemiah: "Neh", esther: "Esth", job: "Job", psalms: "Ps", proverbs: "Prov",
  ecclesiastes: "Eccl", songs: "Song", isaiah: "Isa", jeremiah: "Jer", lamentations: "Lam",
  ezekiel: "Ezek", daniel: "Dan", hosea: "Hos", joel: "Joel", amos: "Amos", obadiah: "Obad",
  jonah: "Jonah", micah: "Mic", nahum: "Nah", habakkuk: "Hab", zephaniah: "Zeph",
  haggai: "Hag", zechariah: "Zech", malachi: "Mal",
};

/** The book's abbreviation: Sage adds a full stop to shortened names (Gen., 1 Sam., Ps.), not to whole ones (Ruth, Job). */
export const bookAbbreviation = (book: string, style: RefStyle): string => {
  const key = book.trim().toLowerCase();
  const abbr = BOOK_ABBREVIATIONS[key];
  if (!abbr) return book.charAt(0).toUpperCase() + book.slice(1);
  const whole = abbr.toLowerCase() === key;
  return style === "sage" && !whole ? `${abbr}.` : abbr;
};

const SEP: Record<RefStyle, string> = { sbl: ":", sage: "." };
const DASH: Record<RefStyle, string> = { sbl: "–", sage: "-" };

const point = (p: RefPoint, style: RefStyle) => `${p.chapter}${SEP[style]}${p.verse}${p.letter}`;

/** A reference or range: 1:3a, 1:3a–c, 1:1d–2a, 1:6–2:3 (SBL), 1.1d-2a (Sage). */
export const formatRange = (a: RefPoint, b: RefPoint, style: RefStyle): string => {
  const dash = DASH[style];
  if (a.chapter !== b.chapter) return `${point(a, style)}${dash}${point(b, style)}`;
  if (a.verse !== b.verse) return `${point(a, style)}${dash}${b.verse}${b.letter}`;
  if (a.letter !== b.letter) return `${point(a, style)}${dash}${b.letter}`;
  return point(a, style);
};

/** A heading's range in verses: "v. 3a", "v. 1a–d", "vv. 1b–2a", or with chapters when it crosses one. */
export const formatVerses = (a: RefPoint, b: RefPoint, style: RefStyle): string => {
  const dash = DASH[style];
  if (a.chapter !== b.chapter) return `vv. ${point(a, style)}${dash}${point(b, style)}`;
  const s = `${a.verse}${a.letter}`;
  if (a.verse !== b.verse) return `vv. ${s}${dash}${b.verse}${b.letter}`;
  if (a.letter !== b.letter) return `v. ${s}${dash}${b.letter}`;
  return `v. ${s}`;
};

type VerseKey = string;
const keyOf = (chapter: number, verse: number): VerseKey => `${chapter}:${verse}`;

/** A line by the verses of its first and last words. */
export type LineSpan = { first: { chapter: number; verse: number }; last: { chapter: number; verse: number } };

/**
  Each line's start and end as reference points. Lines are lettered within
  each verse they touch, in passage order; a verse touched by one line only
  is not lettered.
*/
export const letterLines = (lines: LineSpan[]): { start: RefPoint; end: RefPoint }[] => {
  const total = new Map<VerseKey, number>();
  const touch = (k: VerseKey) => total.set(k, (total.get(k) ?? 0) + 1);
  lines.forEach(({ first, last }) => {
    touch(keyOf(first.chapter, first.verse));
    if (first.chapter !== last.chapter || first.verse !== last.verse) touch(keyOf(last.chapter, last.verse));
  });
  const seen = new Map<VerseKey, number>();
  const letterFor = (chapter: number, verse: number) => {
    const k = keyOf(chapter, verse);
    const n = (seen.get(k) ?? 0) + 1;
    seen.set(k, n);
    return (total.get(k) ?? 0) > 1 ? String.fromCharCode(96 + n) : "";
  };
  return lines.map(({ first, last }) => {
    const start = { chapter: first.chapter, verse: first.verse, letter: letterFor(first.chapter, first.verse) };
    const same = first.chapter === last.chapter && first.verse === last.verse;
    const end = same ? start : { chapter: last.chapter, verse: last.verse, letter: letterFor(last.chapter, last.verse) };
    return { start, end };
  });
};

/** Each line of a passage (with words) and the reference it gets (1:1a, 1:1b–2a …), in reading order. */
export const lineRefs = (passage: PassageProps): Map<LineProps, { start: RefPoint; end: RefPoint }> => {
  const lines = passage.stanzaProps.flatMap((z) => z.strophes.flatMap((s) => s.lines)).filter((l) => l.words.length > 0);
  const points = letterLines(
    lines.map((l) => ({
      first: { chapter: l.words[0].chapter, verse: l.words[0].verse },
      last: { chapter: l.words[l.words.length - 1].chapter, verse: l.words[l.words.length - 1].verse },
    }))
  );
  return new Map(lines.map((l, i) => [l, points[i]]));
};
