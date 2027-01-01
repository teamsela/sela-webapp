/*
  Colours as letters, for exports read in black and white: each colour in use
  gets a letter (a, b, c … z, aa, ab …) in the order it first appears, and the
  words and strophes it marks carry that letter, raised, lowered or in
  brackets. A key lists the letters with the names the user gave the colours.
*/

/** What a colour colours: a word's background, outline or text, or a strophe's background or outline. */
export type ColourKind = "fill" | "border" | "text" | "sfill" | "sborder";

export const COLOUR_KIND_NAMES: Record<ColourKind, string> = {
  fill: "Background",
  border: "Outline",
  text: "Text",
  sfill: "Strophe background",
  sborder: "Strophe outline",
};

export type LetterStyle = "sup" | "sub" | "paren";

/** A colour in use: where its name is stored (scope and key), what it colours, and the colour. */
export type ColourMark = { scope: string; key: string; kind: ColourKind; hex: string };

/** The n-th letter (from 0): a … z, then aa, ab … */
export const letterName = (n: number): string => {
  let s = "";
  let k = n;
  do {
    s = String.fromCharCode(97 + (k % 26)) + s;
    k = Math.floor(k / 26) - 1;
  } while (k >= 0);
  return s;
};

/** `members`: every colour of a combined legend entry (the first is kind/hex). */
export type Lettered = ColourMark & { letter: string; label: string; members?: { kind: ColourKind; hex: string }[] };

/**
  Hands out letters as colours are met, and names them: the name the user
  gave the colour, or (unnamed) its kind, numbered when there are several.
*/
export const lettering = (labels: Record<string, Record<string, string>> = {}) => {
  const byId = new Map<string, Lettered>();
  const order: Lettered[] = [];
  const of = (m: ColourMark): string => {
    const id = `${m.scope}/${m.key}`;
    let e = byId.get(id);
    if (!e) {
      e = { ...m, letter: letterName(order.length), label: (labels[m.scope]?.[m.key] ?? "").trim() };
      byId.set(id, e);
      order.push(e);
    }
    return e.letter;
  };
  /** Every letter handed out, with a name for each (unnamed colours by kind). */
  const entries = (): Lettered[] => {
    const count = new Map<ColourKind, number>();
    order.forEach((e) => !e.label && count.set(e.kind, (count.get(e.kind) ?? 0) + 1));
    const seen = new Map<ColourKind, number>();
    return order.map((e) => {
      if (e.label) return e;
      const n = (seen.get(e.kind) ?? 0) + 1;
      seen.set(e.kind, n);
      const base = `${COLOUR_KIND_NAMES[e.kind].toLowerCase()} colour`;
      return { ...e, label: (count.get(e.kind) ?? 0) > 1 ? `${base} ${n}` : base };
    });
  };
  return { of, entries, get: (scope: string, key: string) => byId.get(`${scope}/${key}`) };
};

/** Letters as plain text: "a,b", or "(a,b)" in brackets. */
export const lettersText = (letters: string[], style: LetterStyle) =>
  style === "paren" ? `(${letters.join(",")})` : letters.join(",");

/** The key as one line of text: "a The way refused; b Verbs of the way". */
export const keyLine = (entries: { letter: string; label: string }[]) =>
  entries.map((e) => `${e.letter} ${e.label}`).join("; ");
