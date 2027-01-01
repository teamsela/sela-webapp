import type { ColorData, ColourKeySettings, PassageProps, StropheProps, WordProps } from "@/lib/data";
import { hasBorderColor } from "@/lib/colors";
import { buildKey, colourKey, colourUsage, entryOfColour, hexOf, wordColours, type KeyEntry } from "@/lib/colourKey";
import type { lettering } from "./letters";

/*
  Which colours mark each word and strophe of a layer, as every export
  shows them: each colour the passage shows (a word's background, outline
  and text, from its Smart Highlight if it sets one, else its own; a
  strophe's background and outline), and the legend entries that name them
  (none for a colour left out of the legend), with their letters when the
  export hands out letters. Shared by the table and the study view (print,
  slides, figure), so a colour means the same in all of them.
*/

/** The legend entries marking something ("scope/key" of each entry), and their letters. */
export type Marked = { ids: string[]; letters: string[] };
/** A word's colours ("#RRGGBB") and marks. */
export type WordMarks = Marked & { fill?: string; border?: string; text?: string };
/** A strophe's colours ("#RRGGBB") and marks. */
export type StropheMarks = Marked & { fill?: string; border?: string };

export const colourMarker = (o: {
  passage: PassageProps;
  layerId: number;
  /** Smart Highlight colours by word id, as the passage shows them. */
  highlights?: Map<number, ColorData>;
  /** The study's own colours (strophes and words). */
  own: boolean;
  /** Smart Highlight colours. */
  smart: boolean;
  /** Words' colours at all (false: strophes' only). Default true. */
  words?: boolean;
  /** The legend's settings for the layer, and the study's colour names. */
  settings?: ColourKeySettings;
  labels?: Record<string, Record<string, string>>;
  /** Hands out letters, when the export uses them. */
  letters?: ReturnType<typeof lettering> | null;
  /** Called with each legend entry as it is met (in reading order). */
  onUse?: (e: KeyEntry) => void;
}) => {
  const scope = String(o.layerId);
  const highlights = o.smart ? o.highlights : undefined;
  const entries = buildKey(colourUsage(o.passage, o.layerId, highlights, { own: o.own, smart: o.smart }), o.settings, o.labels);
  const entryOf = entryOfColour(entries);

  const note = (id: string) => {
    const e = entryOf.get(id);
    if (!e || e.out) return null;
    o.onUse?.(e);
    return { id: e.id, letter: o.letters?.of({ scope: e.scope, key: e.key, kind: e.members[0].kind, hex: e.members[0].hex }) };
  };
  const collect = (found: ({ id: string; letter?: string } | null)[]): Marked => {
    const ids: string[] = [], letters: string[] = [];
    found.forEach((n) => {
      if (!n) return;
      if (!ids.includes(n.id)) ids.push(n.id);
      if (n.letter && !letters.includes(n.letter)) letters.push(n.letter);
    });
    return { ids, letters };
  };

  const word = (w: WordProps): WordMarks => {
    if (o.words === false) return { ids: [], letters: [] };
    const hl = highlights?.get(w.wordId);
    const c = wordColours(hl, o.own ? w.metadata?.color : undefined);
    const found = (["fill", "border", "text"] as const).map((k) => {
      const m = c[k];
      if (!m) return null;
      return m.hl ? note(`highlights/${colourKey(k, m.hex, "highlight", hl?.source)}`) : note(`${scope}/${colourKey(k, m.hex, "layer")}`);
    });
    return { ...collect(found), ...(c.fill ? { fill: c.fill.hex } : {}), ...(c.border ? { border: c.border.hex } : {}), ...(c.text ? { text: c.text.hex } : {}) };
  };

  const strophe = (s: StropheProps): StropheMarks => {
    if (!o.own) return { ids: [], letters: [] };
    const f = hexOf(s.metadata?.color?.fill);
    const b = hexOf(s.metadata?.color?.border);
    const fill = f && f !== "#FFFFFF" ? f : undefined;
    const border = b && hasBorderColor(b) ? b : undefined;
    const found = [
      fill ? note(`${scope}/${colourKey("sfill", fill, "layer")}`) : null,
      border ? note(`${scope}/${colourKey("sborder", border, "layer")}`) : null,
    ];
    return { ...collect(found), ...(fill ? { fill } : {}), ...(border ? { border } : {}) };
  };

  return { entries, word, strophe };
};
