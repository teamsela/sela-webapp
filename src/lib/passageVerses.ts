import type { StanzaProps } from "./data";

type Verse = { chapter: number; verse: number; key: string };
/** The verse numbers of a stanza, and of each of its strophes. */
export type StanzaVerses = { stanza: string; strophes: string[] };

/**
 * The verse numbers that every stanza and strophe of a passage covers: "4", "10-12" or,
 * across chapters, "1:31-2:3". Where strophes divide a verse, its parts get letters: "4-5a"
 * is followed by "5b". Stanzas use the letters of their strophes, and a stanza or strophe
 * that holds the whole verse shows none.
 */
export const passageVerses = (stanzas: Pick<StanzaProps, "strophes">[]): StanzaVerses[] => {
  const partsOf = new Map<string, number>();
  // Each strophe's first and last verse, and which part of them it holds.
  const spans = stanzas.map(({ strophes }) => strophes.map(({ lines }) => {
    const verses: Verse[] = [];
    for (const { words } of lines) for (const { chapter, verse } of words) {
      const key = `${chapter}:${verse}`;
      if (verses.at(-1)?.key !== key) verses.push({ chapter, verse, key });
    }
    for (const key of new Set(verses.map((verse) => verse.key))) partsOf.set(key, (partsOf.get(key) ?? 0) + 1);
    const part = (verse?: Verse) => verse && { ...verse, part: partsOf.get(verse.key)! - 1 };
    return { first: part(verses[0]), last: part(verses.at(-1)) };
  }));

  const label = (strophes: (typeof spans)[number]): string => {
    const held = strophes.filter((strophe) => strophe.first);
    const first = held[0]?.first;
    const last = held.at(-1)?.last;
    if (!first || !last) return "";
    const letter = (part: number) => String.fromCharCode(97 + part);
    const endsVerse = last.part === partsOf.get(last.key)! - 1;
    if (first.key === last.key) {
      if (first.part === 0 && endsVerse) return `${first.verse}`;
      return `${first.verse}${letter(first.part)}${last.part > first.part ? `-${letter(last.part)}` : ""}`;
    }
    const start = `${first.verse}${first.part > 0 ? letter(first.part) : ""}`;
    const end = `${last.verse}${endsVerse ? "" : letter(last.part)}`;
    return first.chapter === last.chapter ? `${start}-${end}` : `${first.chapter}:${start}-${last.chapter}:${end}`;
  };

  return spans.map((strophes) => ({ stanza: label(strophes), strophes: strophes.map((strophe) => label([strophe])) }));
};

/** The longest of some verse numbers. */
export const longest = (verses: string[]): string =>
  verses.reduce((long, next) => (next.length > long.length ? next : long), "");
