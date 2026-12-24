import type { PassageProps, WordProps } from "@/lib/data";
import type { KeyEntry } from "@/lib/colourKey";

/*
  Names to suggest for a legend entry that has none, from what Sela already
  knows about its words: a motif category (Motif panel) that most of them
  belong to, or the one word they all are (one lexeme, coloured each time it
  comes). Only for word colours of two or more words.
*/

const MIN_SHARE = 0.6;

export const suggestNames = (entry: Pick<KeyEntry, "words">, passage: PassageProps, max = 2): string[] => {
  if (entry.words.size < 2) return [];
  const byId = new Map<number, WordProps>();
  passage.stanzaProps.forEach((z) => z.strophes.forEach((s) => s.lines.forEach((l) => l.words.forEach((w) => byId.set(w.wordId, w)))));
  const words = [...entry.words].map((id) => byId.get(id)).filter((w): w is WordProps => !!w);
  if (words.length < 2) return [];
  const out: string[] = [];

  // One lexeme: its English label.
  const strongs = new Set(words.map((w) => w.strongNumber).filter(Boolean));
  if (strongs.size === 1 && words.every((w) => w.strongNumber)) {
    const m = words[0].motifData;
    const label = (m?.member?.label || m?.lemmaGloss || words[0].wordInformation?.gloss || "").trim();
    if (label) out.push(`“${label}”`);
  }

  // Motif categories most of the words share, the most widely shared first.
  const count = new Map<string, number>();
  words.forEach((w) => new Set(w.motifData?.categories ?? []).forEach((c) => count.set(c, (count.get(c) ?? 0) + 1)));
  [...count.entries()]
    .filter(([, n]) => n >= 2 && n / words.length >= MIN_SHARE)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .forEach(([c]) => out.push(c.charAt(0).toUpperCase() + c.slice(1)));

  return [...new Set(out)].slice(0, max);
};
