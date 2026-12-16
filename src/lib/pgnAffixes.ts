/**
 * PGN Hebrew Affixes: finds the Hebrew letters inside a word that carry its
 * person, gender and number, so they can be highlighted letter by letter.
 *
 * Unlike the word-box Person, Gender, Number tool, a word can show several
 * codes at once: a verb's subject (prefix and/or ending) and a pronominal
 * suffix (object or possessive) are found separately, e.g.
 * יַרְבִּיצֵנִי (V-Hifil-Imperf-3ms | 1cs): י = 3ms, נִי = 1cs.
 *
 * Input is the word's OSHB morphology (`heb_bible.morphology`), whose
 * morphemes are separated by " | ": prefixes, the host word, then an optional
 * suffix such as "3ms", "3mse" (energic) or "1cs, Pn" (paragogic nun).
 *
 * Every rule checks the letters actually written, so a form the rules do not
 * recognise is left unhighlighted rather than highlighted wrongly.
 */

import { DEFAULT_BORDER_COLOR, FALLBACK_SWATCH_GROUPS } from "@/lib/colors";
import type { WordProps } from "@/lib/data";
import { transliterateHebrewWithSources } from "@/lib/transliterate";

export type PgnAffixCode =
  | "3ms" | "3mp" | "2ms" | "2mp" | "1cs" | "1cp"
  | "2fs" | "2fp" | "3fs" | "3fp" | "3cp";

export type PgnAffixChip = {
  code: PgnAffixCode;
  gloss: string;
  palette: { fill: string; text: string; border: string };
};

const palette = (fill: string, text: string) => ({ fill, text, border: DEFAULT_BORDER_COLOR });

// Same hues as the Person, Gender, Number tool, each one swatch darker in the
// toolbar palette (FALLBACK_SWATCH_GROUPS) so single letters stand out.
// 1cs goes one step further so it stands apart from the PGN tool's light
// yellow box fill. 3cp has its own chip, one step darker than 3mp on the pink
// row, so it sits well on the PGN tool's 3mp/3cp box colour.
export const PGN_AFFIX_CHIPS: readonly PgnAffixChip[] = [
  { code: "3ms", gloss: "He Him His", palette: palette("#64B5F6", "#000000") },
  { code: "3mp", gloss: "They Them Their", palette: palette("#F06292", "#000000") },
  { code: "2ms", gloss: "You Your", palette: palette("#1A237E", "#FFFFFF") },
  { code: "2mp", gloss: "You Your", palette: palette("#C2185B", "#FFFFFF") },
  { code: "1cs", gloss: "I Me My", palette: palette("#FFEB3B", "#000000") },
  { code: "1cp", gloss: "We Us Our", palette: palette("#E8BB06", "#000000") },
  { code: "2fs", gloss: "You Your (f)", palette: palette("#7B1FA2", "#FFFFFF") },
  { code: "2fp", gloss: "You Your (f)", palette: palette("#455A64", "#FFFFFF") },
  { code: "3fs", gloss: "She Her Her", palette: palette("#BA68C8", "#000000") },
  { code: "3fp", gloss: "They Them Their (f)", palette: palette("#90A4AE", "#000000") },
  { code: "3cp", gloss: "They (perfect)", palette: palette("#E91E63", "#000000") },
];

export const PGN_AFFIX_CHIP_MAP = new Map(PGN_AFFIX_CHIPS.map((chip) => [chip.code, chip]));

const swatchPosition = (color: string): [string[], number] | undefined => {
  const target = color.toUpperCase();
  for (const row of FALLBACK_SWATCH_GROUPS) {
    const index = row.findIndex((swatch) => swatch.toUpperCase() === target);
    if (index >= 0) return [row, index];
  }
  return undefined;
};

const isDark = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16);
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
  return lum < 0.2;
};

/**
 * Affix letters are always darker than the English Person, Gender, Number box
 * behind them. When a letter's colour is on the same palette row as the box
 * and not at least two shades darker (a 3mp suffix on a 2mp verb, both
 * #F06292), it moves to two shades darker than the box so it stays visible.
 */
export const pgnAffixFillOn = (
  fill: string,
  text: string,
  boxFill: string | undefined,
): { fill: string; text: string } => {
  if (!boxFill) return { fill, text };
  const letter = swatchPosition(fill);
  const box = swatchPosition(boxFill);
  if (!letter || !box || letter[0] !== box[0] || letter[1] <= box[1] - 2) return { fill, text };
  const darker = box[0][Math.max(0, box[1] - 2)];
  return { fill: darker, text: isDark(darker) ? "#FFFFFF" : "#000000" };
};
const CODES = new Set<string>(PGN_AFFIX_CHIPS.map((chip) => chip.code));

/**
 * - `subject`: a verb's subject prefix or ending (תִּ, ־תִּי, ־וּ …).
 * - `suffix`: a pronominal suffix, object or possessive (־נִי, ־וֹ, ־כֶם …).
 * - `pronoun`: an independent personal pronoun (אֲנִי, הוּא …), every letter.
 * - `unmarked`: a form with no affix letter (3ms perfect קָטַל, imperative
 *   ms קְטֹל); the last two stem letters carry its vowel pattern instead.
 */
export type PgnAffixKind = "subject" | "suffix" | "pronoun" | "unmarked";

export type PgnAffixMatch = {
  code: PgnAffixCode;
  kind: PgnAffixKind;
  /** Indices of the Hebrew letters (U+05D0–U+05EA) in the analysed text. */
  letters: number[];
};

const FINAL_FORMS: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
const isHebrewLetter = (char: string) => char >= "א" && char <= "ת";
const DAGESH = "ּ";

type Letter = { char: string; marks: string };

const getLetters = (hebrew: string): Letter[] => {
  const letters: Letter[] = [];
  for (const char of hebrew.normalize("NFD")) {
    if (isHebrewLetter(char)) {
      letters.push({ char: FINAL_FORMS[char] ?? char, marks: "" });
    } else if (letters.length && /\p{M}/u.test(char)) {
      letters[letters.length - 1].marks += char;
    }
  }
  return letters;
};

/** Number of letters that belong to the word itself (drops ס/פ after sof pasuq). */
const wordLength = (hebrew: string): number => {
  let count = 0;
  for (const char of hebrew.normalize("NFD")) {
    if (char === "׃") break; // sof pasuq: anything after it is a section mark
    if (isHebrewLetter(char)) count += 1;
  }
  return count;
};

const range = (from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from) }, (_, k) => from + k);

const parseCode = (text: string): PgnAffixCode | undefined => {
  const match = text.match(/^([123])([mfc])([sp])/);
  return match && CODES.has(match[0]) ? (match[0] as PgnAffixCode) : undefined;
};

const isSuffixSegment = (segment: string) => /^[123][mfc][sp]/.test(segment) || /^Pn\b/.test(segment);

type Verb = {
  tense: "perfect" | "imperfect" | "imperative" | "other";
  code?: PgnAffixCode;
  /** ConsecImperf, ConjImperf and ConjPerf are written with their ו. */
  hasVav: boolean;
};

const parseVerb = (segment: string): Verb | undefined => {
  const match = segment.match(/^V-[A-Za-z]+-([A-Za-z]+)(?:\.[A-Za-z]+)?(?:[- ](.*))?$/);
  if (!match) return undefined;
  const [, form, pgn = ""] = match;
  const hasVav = /^(Consec|Conj)/.test(form);
  const base = form.replace(/^(Consec|Conj)/, "");
  if (base === "Perf" || base === "Perfect") {
    return { tense: "perfect", code: parseCode(pgn), hasVav };
  }
  if (base === "Imperf" || base === "Imperfect") {
    return { tense: "imperfect", code: parseCode(pgn), hasVav };
  }
  if (base === "Imp") {
    const imp = pgn.match(/^([mf])([sp])$/);
    return { tense: "imperative", code: imp ? (`2${imp[1]}${imp[2]}` as PgnAffixCode) : undefined, hasVav };
  }
  return { tense: "other", hasVav };
};

/** Letters written before the host word: וְ, בְּ, לְ, שֶׁ, הַ … */
const countPrefixLetters = (segments: string[]) =>
  segments.reduce((total, segment) => {
    const parts = segment.split(",").map((part) => part.trim()).filter(Boolean);
    return total + parts.filter((part, index) =>
      // The article after בְּ/כְּ/לְ is only a vowel (בַּבַּיִת).
      !(part === "Art" && index > 0 && /^Prep-[bkl]$/.test(parts[index - 1])) &&
      !/^Pd$/.test(part),
    ).length;
  }, 0);

/** Does the written word end with these (normalised) letters before `end`? */
const endsWith = (letters: Letter[], end: number, tail: string) => {
  const chars = [...tail];
  if (end - chars.length < 0) return false;
  return chars.every((char, k) => letters[end - chars.length + k].char === char);
};

/** Letters of a pronominal suffix, counted back from `end`; 0 when not found. */
const suffixLength = (
  code: PgnAffixCode,
  letters: Letter[],
  end: number,
  host: { verb: boolean; interjection: boolean; pluralOrPrep: boolean; energic: boolean },
): number => {
  const has = (tail: string) => endsWith(letters, end, tail);
  const first = (...options: [boolean, string][]) => {
    const found = options.find(([allowed, tail]) => allowed && has(tail));
    return found ? [...found[1]].length : 0;
  };
  const { verb, interjection, pluralOrPrep } = host;
  // Energic nun (־ֶנּוּ, מִמֶּנָּה, עוֹדֶנִּי), marked or not in the morphology.
  const energic = host.energic ||
    (end >= 2 && letters[end - 2].char === "נ" && letters[end - 2].marks.includes(DAGESH));
  const last = letters[end - 1];
  // A real 3fs ־הּ has a mappiq (or ־ֶהָ a vowel); a bare ־ָה on a noun or
  // adverb is the directional ending (הַמִּדְבָּרָה), sometimes tagged 3fs.
  const markedHe = Boolean(last && last.char === "ה" && (verb || /[\u05B0-\u05BC]/.test(last.marks)));

  // Suffixes on plural nouns and many prepositions are written with a yod
  // (־ֶיךָ, ־ֵינוּ, ־ָיו, ־ֶיהָ, ־ֵיהֶם), and that yod is part of the form.
  switch (code) {
    case "1cs": // ־נִי on verbs (and energic ־נִּי), ־ִי / ־ַי elsewhere
      return first([verb || interjection || energic, "ני"], [true, "י"]);
    case "1cp":
      return first([pluralOrPrep, "ינו"], [true, "נו"]);
    case "2ms": // ־ךָ, ־כָה, ־ֶיךָ
      return first([pluralOrPrep, "יכ"], [true, "כה"], [true, "כ"]);
    case "2fs": // ־ךְ, ־כִי, ־ַיִךְ
      return first([pluralOrPrep, "יכ"], [true, "כי"], [true, "כ"]);
    case "2mp": // ־כֶם, ־ֵיכֶם (Aramaic ־כוֹן)
      return first([pluralOrPrep, "יכמ"], [true, "כמ"], [true, "כונ"]);
    case "2fp": // ־כֶן, ־כֶנָה, ־ֵיכֶן
      return first([pluralOrPrep, "יכנ"], [true, "כנה"], [true, "כנ"]);
    case "3ms": // ־וֹ, ־הוּ, ־ָיו, energic ־נּוּ, archaic ־ֹה
      return first(
        [energic, "נו"],
        [pluralOrPrep, "יהו"],
        [pluralOrPrep, "יו"],
        [true, "הו"],
        [true, "ו"],
        [markedHe, "ה"],
      );
    case "3fs": // ־הּ, ־ֶיהָ, energic ־נָּה
      return first([energic, "נה"], [pluralOrPrep && markedHe, "יה"], [markedHe, "ה"]);
    case "3mp": // ־ם, ־הֶם, ־ֵיהֶם, ־הֵמָּה, poetic ־מוֹ
      return first(
        [pluralOrPrep, "יהמ"],
        [true, "המה"],
        [true, "המ"],
        [pluralOrPrep, "ימו"],
        [true, "מו"],
        [true, "מ"],
      );
    case "3fp": // ־ן, ־הֶן, ־ֵיהֶן, ־הֵנָּה, ־ָנָה
      return first(
        [pluralOrPrep, "יהנ"],
        [true, "הנה"],
        [true, "הנ"],
        [true, "נה"],
        [true, "נ"],
        [true, "מ"],
      );
    default:
      return 0;
  }
};

// The prefix letter of each imperfect person (3fp is sometimes written with י).
const IMPERFECT_PREFIX: Record<PgnAffixCode, string[]> = {
  "3ms": ["י"], "3mp": ["י"], "3fs": ["ת"], "3fp": ["ת", "י"],
  "2ms": ["ת"], "2mp": ["ת"], "2fs": ["ת"], "2fp": ["ת"],
  "1cs": ["א"], "1cp": ["נ"], "3cp": ["י"],
};

const QUBBUTS = "\u05BB";
// Sheva … qubbuts, and qamets qatan.
const VOWEL = /[\u05B0-\u05BB\u05C7]/;
const FULL_VOWEL = /[\u05B1-\u05BB\u05C7]/;

/**
 * The plural "-u" ending: ־וּ (with paragogic ־וּן or ־וּא), or written
 * defectively as just a qubbuts under the last letter (יְנַחֲמֻנִי), in which
 * case that letter carries the ending.
 */
const uEnding = (letters: Letter[], end: number): number => {
  const has = (tail: string) => endsWith(letters, end, tail);
  if (has("ונ") || has("וא")) return 2;
  if (has("ו")) return 1;
  return end > 0 && letters[end - 1].marks.includes(QUBBUTS) ? 1 : 0;
};

/** Ending of an imperfect (or imperative) subject, by code. */
const imperfectEnding = (code: PgnAffixCode, letters: Letter[], end: number): number => {
  const has = (tail: string) => endsWith(letters, end, tail);
  switch (code) {
    case "2fs": // ־ִי, with paragogic nun ־ִין
      return has("ינ") ? 2 : has("י") ? 1 : 0;
    case "3mp":
    case "2mp": // ־וּ, with paragogic nun ־וּן, or defective ־ֻ
      return uEnding(letters, end);
    case "3fp":
    case "2fp":
      return has("נה") ? 2 : has("נ") ? 1 : 0;
    default:
      return 0;
  }
};

/** Ending of a perfect subject, by code (with or without an object suffix). */
const perfectEnding = (code: PgnAffixCode, letters: Letter[], end: number): number => {
  const has = (tail: string) => endsWith(letters, end, tail);
  switch (code) {
    case "3fs": // ־ָה, ־ַת before a suffix
      return has("ה") || has("ת") ? 1 : 0;
    case "2ms": // ־תָּ, ־תָּה
      return has("תה") ? 2 : has("ת") ? 1 : 0;
    case "2fs": // ־תְּ, ־תִּי
      return has("תי") ? 2 : has("ת") ? 1 : 0;
    case "1cs":
      return has("תי") ? 2 : 0;
    case "3cp":
    case "3mp":
    case "3fp":
      return uEnding(letters, end);
    case "2mp": // ־תֶּם, ־תוּ before a suffix
      return has("תמ") || has("תו") ? 2 : 0;
    case "2fp":
      return has("תנ") ? 2 : 0;
    case "1cp":
      return has("נו") ? 2 : 0;
    default:
      return 0;
  }
};

/** Letters a stem adds in front of the root in the perfect and imperative. */
const stemFormative = (
  letters: Letter[],
  start: number,
  host: string,
  tense: Verb["tense"],
): number[] => {
  const stem = host.match(/^V-([A-Za-z]+)-/)?.[1] ?? "";
  const at = (index: number, chars: string) =>
    index < letters.length && chars.includes(letters[index].char);
  if (/^Hit|^Nith/.test(stem)) {
    const lead = stem.startsWith("Nith") ? "נ" : "ה";
    if (!at(start, lead)) return [];
    // הִתְ…, or after a sibilant (metathesis) הִשְׁתַּ…, הִצְטַ…
    if (at(start + 1, "ת")) return [start, start + 1];
    if (at(start + 1, "שסצז") && at(start + 2, "תט")) return [start, start + 2];
    return [start];
  }
  if (/^(Hifil|Hofal)$/.test(stem) && at(start, "ה")) return [start];
  if (stem === "Nifal") {
    if (tense === "perfect" && at(start, "נ")) return [start];
    if (tense === "imperative" && at(start, "ה")) return [start];
  }
  return [];
};

/**
 * The root letters of the word, matched right to left against the lexical form
 * (STEP Bible lemma). Letters a weak root drops are skipped (בּוֹא → בָּא),
 * as are the stem's own letters (Hifil ה, Nifal נ, Hitpael הת).
 */
const findRootLetters = (
  letters: Letter[],
  start: number,
  end: number,
  lemma: string | null | undefined,
  host: string,
  tense: Verb["tense"],
): number[] | undefined => {
  if (!lemma) return undefined;
  const root = getLetters(lemma).map((letter) => letter.char);
  if (root.length < 2 || root.length > 4) return undefined;
  const skip = new Set(stemFormative(letters, start, host, tense));
  const found: number[] = [];
  let cursor = end - 1;
  for (let r = root.length - 1; r >= 0 && cursor >= start; r -= 1) {
    let index = cursor;
    while (index >= start && (skip.has(index) || letters[index].char !== root[r])) index -= 1;
    if (index >= start) {
      found.unshift(index);
      cursor = index - 1;
    }
  }
  return found.length ? found : undefined;
};

/** Every letter from the first index to the last, so the outline is one unit. */
const span = (indices: number[]) => range(Math.min(...indices), Math.max(...indices) + 1);

/** Fallback: the last two stem letters carrying a full vowel (then a vocal shewa). */
const vowelLetters = (letters: Letter[], start: number, end: number) => {
  const stem = range(start, end);
  const full = stem.filter((index) => FULL_VOWEL.test(letters[index].marks));
  const voweled = stem.filter((index) => VOWEL.test(letters[index].marks));
  const pick = full.length >= 2 ? full : voweled.length >= 2 ? voweled : range(end - 2, end);
  return pick.slice(-2);
};

/**
 * Find the letters carrying person, gender and number in a word.
 *
 * @param hebrew the word as written (WLC/OHB, pointed or not)
 * @param morphology the word's OSHB morphology
 */
export const analyzePgnAffixes = (
  hebrew: string | undefined | null,
  morphology: string | undefined | null,
  lemma?: string | null,
): PgnAffixMatch[] => {
  if (!hebrew || !morphology) return [];
  const letters = getLetters(hebrew);
  let end = Math.min(wordLength(hebrew), letters.length);
  if (!end) return [];

  const segments = morphology.split("|").map((segment) => segment.trim()).filter(Boolean);
  let hostIndex = segments.length - 1;
  while (hostIndex > 0 && isSuffixSegment(segments[hostIndex])) hostIndex -= 1;
  const host = segments[hostIndex];
  const suffixSegments = segments.slice(hostIndex + 1);
  const prefixLetters = countPrefixLetters(segments.slice(0, hostIndex));
  const matches: PgnAffixMatch[] = [];

  // Independent personal pronoun: every letter after any prefix (וַאֲנִי).
  if (/^Pro-[123]/.test(host)) {
    const code = parseCode(host.slice(4));
    if (code && prefixLetters < end) {
      matches.push({ code, kind: "pronoun", letters: range(prefixLetters, end) });
    }
    return matches;
  }

  const verb = parseVerb(host);
  // Plural/dual hosts take ־ָיו, ־ֶיהָ, ־ֵיהֶם (N-mpc, Adj-fp, Prtcpl-mpc …).
  const hostPlural = /-[mfc]?[pd][cd]?$/.test(host);
  const hostPrep = /^Prep/.test(host);
  const suffixText = suffixSegments.join(", ");
  const hasParagogicNun = /\bPn\b/.test(suffixText);
  const suffixMatch = suffixText.match(/(?:^|,\s*)([123][mfc][sp])(e?)/);

  // 1. Pronominal suffix (object or possessive), at the very end.
  if (suffixMatch) {
    const code = parseCode(suffixMatch[1]);
    if (code) {
      const length = suffixLength(code, letters, end, {
        verb: Boolean(verb),
        interjection: /^Interj/.test(host),
        pluralOrPrep: hostPlural || hostPrep,
        energic: suffixMatch[2] === "e",
      });
      // Leave at least one letter of the word itself.
      if (length > 0 && length < end) {
        matches.push({ code, kind: "suffix", letters: range(end - length, end) });
        end -= length;
      }
    }
  }

  // 2. Paragogic nun (תִּשְׁמְעוּן, יְשַׁבְּחוּנְךָ) belongs with the subject ending.
  let paragogicNun: number | undefined;
  if (hasParagogicNun && end > 1 && letters[end - 1].char === "נ") {
    paragogicNun = end - 1;
    end -= 1;
  }

  if (!verb?.code) return matches;
  const code = verb.code;
  const start = prefixLetters + (verb.hasVav ? 1 : 0);
  if (start >= end) return matches;
  const subject: number[] = [];

  if (verb.tense === "imperfect") {
    // Prefix (an unmarked interrogative הֲ may come first).
    const expected = IMPERFECT_PREFIX[code];
    const prefixAt = [start, start + 1].find((index) =>
      index < end - 1 && expected.includes(letters[index].char));
    if (prefixAt !== undefined) subject.push(prefixAt);
    const length = imperfectEnding(code, letters, end);
    if (length && end - length > (prefixAt ?? start)) subject.push(...range(end - length, end));
  } else if (verb.tense === "perfect") {
    const length = perfectEnding(code, letters, end);
    if (length && end - length > start) subject.push(...range(end - length, end));
  } else if (verb.tense === "imperative") {
    const length = imperfectEnding(code, letters, end);
    if (length && end - length > start) subject.push(...range(end - length, end));
  }

  if (paragogicNun !== undefined && subject.length) subject.push(paragogicNun);

  const unmarked =
    (verb.tense === "perfect" && code === "3ms") ||
    (verb.tense === "imperative" && code === "2ms");
  if (subject.length) {
    matches.unshift({ code, kind: "subject", letters: subject.sort((a, b) => a - b) });
  } else if (unmarked && end - start >= 2) {
    // No affix: the bare root is the form. Outline it as one unit, from the
    // first root letter to the last (בָּרָא, הִ[גְדִּיל], בָּא), or failing that
    // from the first to the last of the two stem letters carrying the vowels.
    matches.unshift({
      code,
      kind: "unmarked",
      letters: span(
        findRootLetters(letters, start, end, lemma, host, verb.tense) ??
          vowelLetters(letters, start, end),
      ),
    });
  }
  return matches;
};

/** The Hebrew text a word box shows in Hebrew mode. */
export const getWordHebrew = (word: Pick<WordProps, "wlcWord" | "wordInformation">) =>
  word.wlcWord || word.wordInformation?.hebrew?.trim() || "";

export const getWordPgnAffixes = (word: Pick<WordProps, "wlcWord" | "wordInformation" | "morphology">) =>
  analyzePgnAffixes(getWordHebrew(word), word.morphology, getWordLemma(word));

/** The word's lexical form, when it differs from the word itself. */
export const getWordLemma = (word: Pick<WordProps, "wlcWord" | "wordInformation">) => {
  const lemma = word.wordInformation?.hebrew?.trim();
  return lemma && lemma !== word.wlcWord?.trim() ? lemma : undefined;
};

/** Number of words in which each code has at least one highlighted letter. */
export const countPgnAffixWords = (words: WordProps[]) => {
  const counts = new Map<PgnAffixCode, number>(PGN_AFFIX_CHIPS.map(({ code }) => [code, 0]));
  words.forEach((word) => {
    new Set(getWordPgnAffixes(word).map((match) => match.code)).forEach((code) =>
      counts.set(code, (counts.get(code) ?? 0) + 1));
  });
  return counts;
};

export type PgnLetterHighlight = { code: PgnAffixCode; kind: PgnAffixKind };

/** Letter index → highlight, for the selected codes (first match wins). */
export const getPgnLetterHighlights = (
  matches: PgnAffixMatch[],
  codes: ReadonlySet<string>,
): Map<number, PgnLetterHighlight> => {
  const map = new Map<number, PgnLetterHighlight>();
  matches.forEach(({ code, kind, letters }) => {
    if (!codes.has(code)) return;
    letters.forEach((index) => {
      if (!map.has(index)) map.set(index, { code, kind });
    });
  });
  return map;
};

export type PgnTextSegment = { text: string; highlight?: PgnLetterHighlight };

const pushSegment = (segments: PgnTextSegment[], text: string, highlight?: PgnLetterHighlight) => {
  if (!text) return;
  const last = segments[segments.length - 1];
  if (last && last.highlight?.code === highlight?.code && last.highlight?.kind === highlight?.kind) {
    last.text += text;
  } else {
    segments.push({ text, highlight });
  }
};

/**
 * Split displayed Hebrew into segments by letter highlight. `display` may have
 * fewer marks than the analysed text (vocalization settings) but has the same
 * letters; each letter keeps its own vowels and accents.
 */
export const buildPgnHebrewSegments = (
  display: string,
  highlights: Map<number, PgnLetterHighlight>,
): PgnTextSegment[] => {
  const segments: PgnTextSegment[] = [];
  let letterIndex = -1;
  let current = "";
  let currentHighlight: PgnLetterHighlight | undefined;
  for (const char of display) {
    if (isHebrewLetter(char)) {
      pushSegment(segments, current, currentHighlight);
      letterIndex += 1;
      current = char;
      currentHighlight = highlights.get(letterIndex);
    } else if (/\p{M}/u.test(char) && letterIndex >= 0 && current) {
      current += char;
    } else {
      pushSegment(segments, current, currentHighlight);
      current = "";
      currentHighlight = undefined;
      pushSegment(segments, char);
    }
  }
  pushSegment(segments, current, currentHighlight);
  return segments;
};

/**
 * Split a transliteration by letter highlight. `source` is the Hebrew it was
 * made from; when transliterating it does not reproduce `transliteration`
 * exactly, nothing is highlighted rather than the wrong characters.
 */
export const buildPgnTransliterationSegments = (
  transliteration: string,
  source: string,
  highlights: Map<number, PgnLetterHighlight>,
): PgnTextSegment[] => {
  if (!highlights.size || !source) return [{ text: transliteration }];
  const tracked = transliterateHebrewWithSources(source);
  if (tracked.text !== transliteration) return [{ text: transliteration }];
  const chars = [...tracked.text];
  const highlightAt = (index: number) => {
    const letter = tracked.sources[index]?.find((source) => highlights.has(source));
    return letter === undefined ? undefined : highlights.get(letter);
  };
  const segments: PgnTextSegment[] = [];
  chars.forEach((char, index) => {
    let highlight = highlightAt(index);
    // A syllable dot inside one highlighted affix (he.mah) joins it.
    if (!highlight && char === ".") {
      const before = highlightAt(index - 1);
      const after = highlightAt(index + 1);
      if (before && after && before.code === after.code && before.kind === after.kind) highlight = before;
    }
    pushSegment(segments, char, highlight);
  });
  return segments;
};
