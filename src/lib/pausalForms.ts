/**
 * Pausal-forms catalogue: parsing, per-psalm verse alignment, and word matching.
 *
 * A *pausal form* is a word whose vowels/stress shift because it sits at a major
 * prosodic break, marked in the Masoretic system by a specific disjunctive (or,
 * occasionally, conjunctive) accent. The catalogue (embedded in
 * `@/lib/pausalFormsData`) records, per verse, WHICH accent marks the pausal
 * form(s). Highlighting "the word bearing accent X in verse Y" is what locates
 * the pausal form on screen.
 *
 * This module is deliberately pure (no fetch / no React) so it can be unit-tested
 * directly. It sits on top of `scanAccents` in `@/lib/poeticAccents` — the same
 * detector that powers "Accents in Poetry". Matching keys off the scan's *claimed
 * marks* (`spans[id][].claims`), so a word lights up only when it actually carries
 * a mark of the accent — a maqqef "leaner" that carries no mark of its own does
 * not, exactly as in the accent panel.
 */

import { getAccentLevel } from "@/lib/poeticAccents";
import type { AccentOccurrence } from "@/lib/poeticAccents";

/** Catalogue keyed by `"chapter:verse"` (Masoretic) → set of detector accent ids. */
export type PausalCatalogue = Map<string, Set<string>>;

/**
 * Minimal token shape. The verse coordinates are always read; the pointed Hebrew
 * (`wlcWord`, as on `WordProps`) is optional and enables the superscription split
 * and word-level disambiguation below. Without it those steps are skipped.
 */
export type PausalToken = { chapter: number; verse: number; wlcWord?: string };

/** Per-pattern occurrence lists, as produced by `scanAccents` (`ScanResult.spans`). */
export type AccentSpans = Record<string, AccentOccurrence[]>;

/**
 * Accent NAME as written in `pausal_forms.txt` → detector id emitted by
 * `scanAccents` (see ACCENT_REGISTRY in @/lib/poeticAccents). These are the 12
 * names that actually occur in the catalogue; every one maps to a real id.
 */
export const PAUSAL_NAME_TO_ID: Readonly<Record<string, string>> = {
  Etnachta: "etnachta",
  "Sof Pasuq": "sof-pasuq",
  "Ole VeYored": "ole-veyored",
  Revia: "revia",
  "Revia Mugrash": "revia-mugrash",
  Dechi: "dechi",
  Munach: "munach",
  Merkha: "merkha",
  "Azla Legarmeh": "azla-legarmeh",
  Pazer: "pazer",
  Tsinnor: "tsinnor",
  Tarcha: "tarcha",
};

// `Ps <chapter>:<verse> <Accent Name>` with optional trailing editorial markers
// (* notable, ? uncertain, ! emphatic) which are stripped for matching.
const LINE_RE = /^Ps\s+(\d+):(\d+)\s+([A-Za-z][A-Za-z ]+?)[*?!]*\s*$/;

/** Parse the raw catalogue text into `"ch:verse" → Set(accentId)`. */
export function parsePausalCatalogue(text: string): PausalCatalogue {
  const catalogue: PausalCatalogue = new Map();
  for (const raw of text.split("\n")) {
    const match = LINE_RE.exec(raw.trim());
    if (!match) {
      continue;
    }
    const id = PAUSAL_NAME_TO_ID[match[3].trim()];
    if (!id) {
      continue; // unmapped name → skip
    }
    const key = `${Number(match[1])}:${Number(match[2])}`;
    let set = catalogue.get(key);
    if (!set) {
      catalogue.set(key, (set = new Set<string>()));
    }
    set.add(id);
  }
  return catalogue;
}

/**
 * Masoretic − English verse offset per psalm, for the app text (`heb_bible`,
 * English numbering). The Masoretic text counts a psalm's superscription as verse
 * 1 (verses 1–2 for an offset of 2); `heb_bible` merges it into English verse 1.
 *
 * Fixed, not guessed: every value was checked against two independent sources,
 * which agree for all 150 psalms: (1) the verse count of each psalm in
 * `heb_bible` against the Masoretic verse count, and (2) the English (KJV) verse
 * map in the Open Scriptures Hebrew Bible (OSHB). Psalms not listed have offset 0.
 * (An earlier version inferred the offset from the accents and got 17 psalms
 * wrong, e.g. Ps 78 as +1 and Ps 8 as 0.)
 */
export const PSALM_VERSE_OFFSETS: ReadonlyMap<number, number> = new Map<number, number>([
  [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [9, 1], [12, 1], [13, 1], [18, 1], [19, 1],
  [20, 1], [21, 1], [22, 1], [30, 1], [31, 1], [34, 1], [36, 1], [38, 1], [39, 1], [40, 1],
  [41, 1], [42, 1], [44, 1], [45, 1], [46, 1], [47, 1], [48, 1], [49, 1], [53, 1], [55, 1],
  [56, 1], [57, 1], [58, 1], [59, 1], [61, 1], [62, 1], [63, 1], [64, 1], [65, 1], [67, 1],
  [68, 1], [69, 1], [70, 1], [75, 1], [76, 1], [77, 1], [80, 1], [81, 1], [83, 1], [84, 1],
  [85, 1], [88, 1], [89, 1], [92, 1], [102, 1], [108, 1], [140, 1], [142, 1],
  [51, 2], [52, 2], [54, 2], [60, 2],
]);

/**
 * English verses that do not follow their psalm's offset, `"chapter:verse"` →
 * Masoretic verse. Ps 13: English 13:5 and 13:6 are the two halves of Masoretic
 * 13:6, so English 13:6 keeps its number while 13:1–5 shift by one.
 */
export const PSALM_VERSE_EXCEPTIONS: Readonly<Record<string, number>> = {
  "13:6": 6,
};

/** Offsets (from PSALM_VERSE_OFFSETS) for the chapters present; zero offsets are omitted. */
export function computePsalmOffsets(tokens: PausalToken[]): Map<number, number> {
  const offsets = new Map<number, number>();
  for (const chapter of new Set(tokens.map((token) => token.chapter))) {
    const offset = PSALM_VERSE_OFFSETS.get(chapter);
    if (offset) {
      offsets.set(chapter, offset);
    }
  }
  return offsets;
}

const SOF_PASUQ = "\u05C3";

/** Consonants only (letters U+05D0–U+05EA, final forms included). */
export const consonantalSkeleton = (hebrew: string): string => hebrew.replace(/[^\u05D0-\u05EA]/g, "");

/**
 * Masoretic verse of every token, given the per-psalm offsets.
 *
 * The app text (English numbering) merges a psalm's superscription into verse 1,
 * whereas the Masoretic text counts it as verse 1 (or verses 1–2 for an offset of
 * 2). So for a shifted chapter, the words of English verse 1 up to and including
 * the `offset`-th sof pasuq are the superscription and belong to Masoretic verses
 * 1…offset; only the words after it are Masoretic verse `1 + offset`. Every other
 * verse is simply `verse + offset`.
 *
 * The split needs the pointed text. If English verse 1 does not contain `offset`
 * sof pasuqs before its last word (no text, or a text that does not mark the
 * superscription), the whole verse falls back to `1 + offset`.
 */
export function masoreticVerses(tokens: PausalToken[], offsets: Map<number, number>): number[] {
  const result = tokens.map((token) => {
    const exception = offsets.get(token.chapter)
      ? PSALM_VERSE_EXCEPTIONS[`${token.chapter}:${token.verse}`]
      : undefined;
    return exception ?? token.verse + (offsets.get(token.chapter) ?? 0);
  });

  // Indices of English verse 1, per shifted chapter, in reading order.
  const verseOne = new Map<number, number[]>();
  tokens.forEach((token, index) => {
    if (token.verse === 1 && offsets.get(token.chapter)) {
      let list = verseOne.get(token.chapter);
      if (!list) {
        verseOne.set(token.chapter, (list = []));
      }
      list.push(index);
    }
  });

  for (const [chapter, indices] of verseOne) {
    const offset = offsets.get(chapter)!;
    const ends = indices
      .slice(0, -1)
      .filter((index) => (tokens[index].wlcWord ?? "").includes(SOF_PASUQ));
    if (ends.length < offset) {
      continue; // superscription not identifiable → keep `1 + offset`
    }
    let segment = 0;
    for (const index of indices) {
      result[index] = 1 + Math.min(segment, offset);
      if (segment < offset && index === ends[segment]) {
        segment += 1;
      }
    }
  }
  return result;
}

/**
 * Word-level disambiguation for the catalogue entries whose accent occurs on more
 * than one word of the verse (Revell names a verse and an accent, not a word).
 *
 * Key: `"chapter:verse:accentId"` (Masoretic numbering) → consonantal skeleton(s)
 * of the word(s) that are pausal. Only occurrences of that accent on a listed word
 * are marked.
 *
 * GENERATED by `scripts/pausal/derive_word_choice.py`, which decides by the
 * vowels: a pausal form deviates from the normal (contextual) pointing of the
 * same form, typically with a lengthened vowel. "Normal" is measured over the
 * whole Hebrew Bible (OSHB lemma + morphology): how often the candidate's vowels
 * occur on words with a conjunctive accent (context) versus words with etnachta
 * or silluq (pause). Comments give the evidence. The table is a superset: entries
 * for ties the accent scanner does not produce are inert.
 *
 * Manual entries, marked below:
 * - Ps 76:8 Revia*: the pausal feature of אַ֗תָּה is its STRESS (retracted to the
 *   first syllable; Revell's "*" category is defined as exactly this form),
 *   which a vowel comparison cannot see.
 * - Ps 78:57 Munach: the script leans to וַיִּסֹּגוּ on too few examples (5 < 10),
 *   and the other candidate, כְּקֶשֶׁת, is a construct that never occurs in pause.
 * - Ps 52:5 and 73:8 Munach?: רָע leans pausal (76/76 pause vs 9/18 context;
 *   context is mixed because רָע also has qamets as a noun). It is exactly
 *   Revell's "?" category 1 (monosyllabic noun with qamets from short *a before a
 *   doubled consonant, here רעע); the other candidates have contextual vowels.
 *
 * If a listed word is not found (a text variant), every candidate is marked.
 * Applied after the disjunctive rule drops conjunctive-only candidates, and
 * before the strongest-level tie-break (see `selectPausalTokens`).
 */
export const PAUSAL_WORD_CHOICE: Readonly<Record<string, readonly string[]>> = {
  "4:3:munach": ["תאהבון"], // full vowel before -וּ (paradigm: 399/512 pause vs 125/610 context); not כְבוֹדִי
  "7:7:revia": ["באפך"], // בְּאַפֶּךָ 7/7 pause vs 0/1 context
  "19:14:revia": ["עבדך"], // עַבְדֶּךָ 46/47 pause vs 0/36 context
  "20:6:revia": ["בישועתך"], // בִּישׁוּעָתֶךָ 5/7 pause vs 0/2 context
  "23:4:revia": ["ומשענתך"], // ־ֶךָ ending 29/195 pause vs 0/96 context; not רָע
  "23:4:revia-mugrash": ["ומשענתך"], // as above
  "28:9:revia": ["עמך"], // עַמֶּךָ 17/17 pause vs 0/35 context
  "35:13:revia": ["שק"], // שָׂק 6/6 pause vs 0/5 context
  "40:10:revia": ["רב"], // רָב 24/24 pause vs 0/22 context
  "44:4:revia": ["ארץ"], // אָרֶץ 105/109 pause vs 3/60 context; not פָּנֶיךָ
  "47:10:revia": ["נאספו"], // full vowel before -וּ (52/66 pause vs 13/110 context); אֶרֶץ here is contextual
  "51:6:revia": ["בדברך"], // ־ֶךָ ending 7/22 pause vs 0/40 context; not בְּעֵינֶיךָ
  "52:5:munach": ["רע"], // MANUAL: רָע (ctx. רַע), Revell's "?" category 1; not צֶדֶק / אָהַבְתָּ (contextual)
  "56:7:revia": ["יצפונו"], // full vowel before -וּ (paradigm); not כַּאֲשֶׁר
  "68:13:munach": ["ידדון"], // full vowel before -וּ (paradigm); not מַלְכֵי (never in pause)
  "68:19:revia": ["שבי"], // שֶּׁבִי 3/3 pause vs 0/2 context
  "73:8:munach": ["ברע"], // MANUAL: בְרָע (ctx. בְרַע), as 52:5; not וִידַבְּרוּ
  "76:8:revia": ["אתה"], // MANUAL: stressed patah, Revell's "*" (see above); not לְפָנֶיךָ
  "78:57:munach": ["ויסגו"], // MANUAL: leans pausal (5/5 pause vs 9/58 context); כְּקֶשֶׁת is construct, never in pause
  "79:1:revia": ["בנחלתך"], // בְּנַחֲלָתֶךָ 6/6 pause vs 0/3 context; not מִזְמוֹר
  "79:3:revia": ["ירושלם"], // qamets under ל: 133/281 pause vs 0/14 context; not כַּמַּיִם
  "86:11:revia": ["דרכך"], // ־ֶךָ ending 16/129 pause vs 0/37 context
  "90:2:revia": ["ילדו"], // יֻלָּדוּ 6/9 pause vs 0/2 context
  "96:10:revia": ["מלך"], // מָלָךְ 5/5 pause vs 0/24 context
  "116:19:revia": ["ירושלם"], // qamets under ל (as 79:3); not יְהוָה
  "119:43:munach": ["למשפטך"], // ־ֶךָ ending 48/469 pause vs 2/238 context
  "119:48:revia": ["אהבתי"], // אָהָבְתִּי 4/4 pause vs 0/5 context; not כַפַּי
  "135:21:revia": ["ירושלם"], // qamets under ל (as 79:3); not מִצִּיּוֹן
  "138:2:revia": ["שמך"], // שְׁמֶךָ 29/29 pause vs 0/31 context
};

/** Mark codepoint → catalogue id, for the conjunctives Revell names. */
const CONJUNCTIVE_BY_MARK: Readonly<Record<string, string>> = {
  "\u05A3": "munach",
  "\u05A5": "merkha",
  "\u0596": "tarcha",
};

/** Rank given to a word whose accents are all conjunctive (weaker than Level 4). */
const CONJUNCTIVE_ONLY = 5;

/**
 * Per token, the strongest accent level among the occurrences that claim one of
 * its marks (1 = strongest). Conjunctive-only tokens get CONJUNCTIVE_ONLY; tokens
 * with no accent are absent.
 */
export function tokenStrengths(spans: AccentSpans): Map<number, number> {
  const strength = new Map<number, number>();
  for (const [id, occurrences] of Object.entries(spans)) {
    const level = getAccentLevel(id) ?? CONJUNCTIVE_ONLY;
    for (const occ of occurrences) {
      for (const claim of occ.claims ?? []) {
        strength.set(claim.t, Math.min(strength.get(claim.t) ?? CONJUNCTIVE_ONLY, level));
      }
    }
  }
  return strength;
}

/**
 * Token indices (into `tokens`) of every word that carries a mark of a catalogued
 * pausal accent for its Masoretic verse (spec §5), plus the offsets used.
 *
 * Selection keys off the claimed marks of each accent occurrence, so both words
 * of a cross-word compound (e.g. an Ole VeYored spanning two words) light up,
 * while a maqqef "leaner" carrying no mark of its own does not.
 *
 * A psalm's superscription is matched against its own Masoretic verse(s), not the
 * verse it is merged into (see `masoreticVerses`). Where the accent occurs on
 * several words of the verse, the candidates are narrowed by (1) dropping
 * conjunctive-only words beside a disjunctive one, (2) `PAUSAL_WORD_CHOICE`,
 * (3) the strongest accent level; whatever is still tied stays marked. A
 * conjunctive Revell names but the scanner absorbed into a disjunctive compound
 * is matched through the absorbed mark when the verse has no plain occurrence.
 */
export function selectPausalTokens(
  tokens: PausalToken[],
  spans: AccentSpans,
  catalogue: PausalCatalogue,
  offsets: Map<number, number> = computePsalmOffsets(tokens),
): { indices: number[]; offsets: Map<number, number> } {
  const verses = masoreticVerses(tokens, offsets);

  // Matching occurrences grouped by "chapter:masoreticVerse:accentId".
  const groups = new Map<string, AccentOccurrence[]>();
  for (const [id, occurrences] of Object.entries(spans)) {
    for (const occ of occurrences) {
      if (!occ.claims || !occ.claims.length) {
        continue;
      }
      const first = occ.claims[0].t;
      const token = tokens[first];
      if (!token) {
        continue;
      }
      const verse = verses[first];
      const accents = catalogue.get(`${token.chapter}:${verse}`);
      if (!accents || !accents.has(id)) {
        continue;
      }
      const key = `${token.chapter}:${verse}:${id}`;
      let list = groups.get(key);
      if (!list) {
        groups.set(key, (list = []));
      }
      list.push(occ);
    }
  }

  // Absorbed marks: Revell sometimes names a conjunctive (Munach, Merkha, Tarcha)
  // whose mark the scanner reads as part of a two-word disjunctive (e.g. Tarcha
  // Munach, Munach Munach). When the verse has NO plain occurrence of that
  // conjunctive, each word carrying such an absorbed mark becomes a candidate.
  const absorbed = new Map<string, AccentOccurrence[]>();
  for (const [id, occurrences] of Object.entries(spans)) {
    for (const occ of occurrences) {
      for (const claim of occ.claims ?? []) {
        const token = tokens[claim.t];
        const conjunctive = CONJUNCTIVE_BY_MARK[(token?.wlcWord ?? "")[claim.i] ?? ""];
        if (!token || !conjunctive || conjunctive === id) {
          continue;
        }
        const verse = verses[claim.t];
        if (!catalogue.get(`${token.chapter}:${verse}`)?.has(conjunctive)) {
          continue;
        }
        const key = `${token.chapter}:${verse}:${conjunctive}`;
        let list = absorbed.get(key);
        if (!list) {
          absorbed.set(key, (list = []));
        }
        list.push({ lead: [], head: [claim.t], claims: [claim] });
      }
    }
  }
  for (const [key, list] of absorbed) {
    if (!groups.has(key)) {
      groups.set(key, list);
    }
  }

  // Strength of every token: the strongest accent whose marks it carries
  // (disjunctive level 1–4; conjunctive-only = CONJUNCTIVE_ONLY).
  const strength = tokenStrengths(spans);
  const strengthOf = (occ: AccentOccurrence): number =>
    Math.min(...occ.claims.map((claim) => strength.get(claim.t) ?? CONJUNCTIVE_ONLY));

  const selected = new Set<number>();
  for (const [key, occurrences] of groups) {
    let chosen = occurrences;
    // 1. Disjunctive rule: a pause falls on a disjunctive accent, so a word whose
    //    only accent is conjunctive is never kept beside a disjunctive candidate.
    if (chosen.length > 1 && chosen.some((occ) => strengthOf(occ) < CONJUNCTIVE_ONLY)) {
      chosen = chosen.filter((occ) => strengthOf(occ) < CONJUNCTIVE_ONLY);
    }
    // 2. Vowel rule: the word named in PAUSAL_WORD_CHOICE (evidence about that
    //    very word), among the survivors.
    const words = PAUSAL_WORD_CHOICE[key];
    if (words && chosen.length > 1) {
      const narrowed = chosen.filter((occ) =>
        occ.claims.some((claim) => words.includes(consonantalSkeleton(tokens[claim.t].wlcWord ?? ""))),
      );
      if (narrowed.length) {
        chosen = narrowed;
      }
    }
    // 3. Still tied: keep the candidates whose word carries the strongest accent
    //    (Level 1 > 2 > 3 > 4).
    if (chosen.length > 1) {
      const best = Math.min(...chosen.map(strengthOf));
      chosen = chosen.filter((occ) => strengthOf(occ) === best);
    }
    chosen.forEach((occ) => occ.claims.forEach((claim) => selected.add(claim.t)));
  }
  return { indices: Array.from(selected).sort((a, b) => a - b), offsets };
}
