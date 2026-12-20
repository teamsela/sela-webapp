import type { ColorData, ColourKeySettings, PassageProps, PlaceLabels, StudyMetadata } from "@/lib/data";
import { CLEAR_SWATCH, DEFAULT_TEXT_COLOR, hasBorderColor } from "@/lib/colors";
import { COLOUR_KIND_NAMES, type ColourKind } from "@/lib/export/letters";

/*
  The legend: what a study's colours mean. A colour is one kind of colouring
  (a word's background, outline or text, or a strophe's background or
  outline) in one shade, from the layer or from a Smart Highlight. The
  legend groups them into entries, each with one name:

  - Neutral colours (black or grey text, grey outlines, near-white) are left
    out unless the user keeps them in: they read as plain text, not as a
    category.
  - Colours that always go together (the same words, or the same strophes)
    are combined automatically, so "pink background + red text" is one entry.
  - The user's choices win over both: leave out, keep in, combine, split.

  The legend in the study and every export (table, print, slides) read the
  same entries, so a key means the same thing everywhere.
*/

/** A colour as "#RRGGBB" (upper case). */
export type Hex = string;

export const hexOf = (c: string | undefined | null): Hex | undefined => {
  if (!c || c === CLEAR_SWATCH) return undefined;
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(c.trim());
  if (!m) return undefined;
  const h = m[1].length === 3 ? m[1].replace(/./g, (d) => d + d) : m[1];
  return "#" + h.toUpperCase();
};

/**
  A word's colours as the passage shows them: each of fill, border and text
  from its Smart Highlight if the highlight sets it, else the word's own.
  Only real colours: no white fill, no resting border, no default text.
  `hl` marks a colour taken from the highlight.
*/
export const wordColours = (hl: ColorData | undefined, own: ColorData | undefined) => {
  const pick = (k: "fill" | "border" | "text") => {
    if (hl && hl[k] !== undefined) return { h: hexOf(hl[k]), hl: true };
    return { h: hexOf(own?.[k]), hl: false };
  };
  const f = pick("fill"), b = pick("border"), t = pick("text");
  return {
    fill: f.h && f.h !== "#FFFFFF" ? { hex: f.h, hl: f.hl } : undefined,
    border: b.h && hasBorderColor(b.h) ? { hex: b.h, hl: b.hl } : undefined,
    text: t.h && t.h !== DEFAULT_TEXT_COLOR.toUpperCase() ? { hex: t.h, hl: t.hl } : undefined,
  };
};

/** The key a colour's name is stored under, within its scope. */
export const colourKey = (kind: ColourKind, h: Hex, source: "layer" | "highlight", highlightSource?: string) =>
  `${source === "highlight" ? `${highlightSource ?? "highlight"}:` : ""}${kind}|${h}`;

/** A colour in use, where it is used, and in what order it first appears. */
export type ColourUse = {
  /** "scope/key": scope is the layer's id, or "highlights". */
  id: string;
  scope: string;
  key: string;
  kind: ColourKind;
  hex: Hex;
  words: Set<number>;
  strophes: Set<number>;
  first: number;
};

/** Every colour a passage (one layer's) shows, with the words and strophes it marks. */
export const colourUsage = (
  passage: PassageProps,
  layerId: number,
  highlights: Map<number, ColorData> | undefined,
  { own = true, smart = true }: { own?: boolean; smart?: boolean } = {}
): Map<string, ColourUse> => {
  const scope = String(layerId);
  const uses = new Map<string, ColourUse>();
  let order = 0;
  const add = (sc: string, kind: ColourKind, h: Hex, key: string, at: { word?: number; strophe?: number }) => {
    const id = `${sc}/${key}`;
    let u = uses.get(id);
    if (!u) {
      u = { id, scope: sc, key, kind, hex: h, words: new Set(), strophes: new Set(), first: order++ };
      uses.set(id, u);
    }
    if (at.word !== undefined) u.words.add(at.word);
    if (at.strophe !== undefined) u.strophes.add(at.strophe);
  };
  passage.stanzaProps.forEach((z) =>
    z.strophes.forEach((s) => {
      if (own) {
        const f = hexOf(s.metadata?.color?.fill);
        const b = hexOf(s.metadata?.color?.border);
        if (f && f !== "#FFFFFF") add(scope, "sfill", f, colourKey("sfill", f, "layer"), { strophe: s.stropheId });
        if (b && hasBorderColor(b)) add(scope, "sborder", b, colourKey("sborder", b, "layer"), { strophe: s.stropheId });
      }
      s.lines.forEach((l) =>
        l.words.forEach((w) => {
          const hl = smart ? highlights?.get(w.wordId) : undefined;
          const c = wordColours(hl, own ? w.metadata?.color : undefined);
          (["fill", "border", "text"] as const).forEach((k) => {
            const m = c[k];
            if (!m) return;
            if (m.hl) add("highlights", k, m.hex, colourKey(k, m.hex, "highlight", hl?.source), { word: w.wordId });
            else add(scope, k, m.hex, colourKey(k, m.hex, "layer"), { word: w.wordId });
          });
        })
      );
    })
  );
  return uses;
};

/** HSL saturation and lightness (0–1) of a "#RRGGBB" colour. */
const sl = (h: Hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const s = max === min ? 0 : l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
  return { s, l };
};

/**
  Whether a colour reads as plain rather than as a category: black, grey or
  near-white text and outlines, near-white or grey backgrounds.
*/
export const isNeutral = (kind: ColourKind, h: Hex) => {
  const { s, l } = sl(h);
  if (s < 0.12) return true; // greys, black, white
  if (kind === "text" || kind === "border" || kind === "sborder") return l < 0.12 || l > 0.96;
  return l > 0.97;
};

/** One entry of the legend: one name for one or more colours. */
export type KeyEntry = {
  /** The colour holding the entry's name ("scope/key"). */
  id: string;
  scope: string;
  key: string;
  members: ColourUse[];
  /** The name (empty when the user hasn't given one). */
  label: string;
  /** How the entry came about: one colour, combined automatically, or by the user. */
  made: "single" | "auto" | "user";
  /** Left out of the key, and why. */
  out: false | "user" | "neutral";
  /** Every word and strophe the entry's colours mark. */
  words: Set<number>;
  strophes: Set<number>;
};

/** A readable name for an unnamed entry: "Background colour", "Strophe outline colour" … */
export const kindName = (e: Pick<KeyEntry, "members">) => `${COLOUR_KIND_NAMES[e.members[0].kind]} colour`;

/**
  The legend's entries for the colours in use, in order of first appearance:
  the user's choices first, then the automatic rules.
*/
export const buildKey = (
  uses: Map<string, ColourUse>,
  settings: ColourKeySettings | undefined,
  labels: Record<string, Record<string, string>> | undefined
): KeyEntry[] => {
  const set = settings ?? {};
  const labelOf = (u: ColourUse) => (labels?.[u.scope]?.[u.key] ?? "").trim();
  const userOut = new Set(set.out ?? []);
  const keep = new Set(set.keep ?? []);
  const apart = new Set(set.apart ?? []);
  const all = [...uses.values()].sort((a, b) => a.first - b.first);

  // Groups: the user's first (in their order: the first colour names the group) …
  const groupOf = new Map<string, string[]>();
  const made = new Map<string[], KeyEntry["made"]>();
  (set.groups ?? []).forEach((g) => {
    const present = g.filter((id) => uses.has(id) && !groupOf.has(id));
    if (present.length < 2) return;
    present.forEach((id) => groupOf.set(id, present));
    made.set(present, "user");
  });
  // … then colours that always go together, among the rest still in the key.
  const isOut = (u: ColourUse) => userOut.has(u.id) || (isNeutral(u.kind, u.hex) && !keep.has(u.id));
  const bySignature = new Map<string, string[]>();
  all.forEach((u) => {
    if (groupOf.has(u.id) || apart.has(u.id) || isOut(u)) return;
    const sig = u.words.size ? `w:${[...u.words].sort((a, b) => a - b).join(",")}` : `s:${[...u.strophes].sort((a, b) => a - b).join(",")}`;
    bySignature.set(sig, [...(bySignature.get(sig) ?? []), u.id]);
  });
  bySignature.forEach((ids) => {
    if (ids.length < 2) return;
    // A named colour holds the group's name.
    const named = ids.find((id) => labelOf(uses.get(id)!));
    const g = named ? [named, ...ids.filter((id) => id !== named)] : ids;
    g.forEach((id) => groupOf.set(id, g));
    made.set(g, "auto");
  });

  const entries: KeyEntry[] = [];
  const done = new Set<string>();
  all.forEach((u) => {
    if (done.has(u.id)) return;
    const ids = groupOf.get(u.id) ?? [u.id];
    ids.forEach((id) => done.add(id));
    const members = ids.map((id) => uses.get(id)!);
    const head = members[0];
    const label = labelOf(head) || members.map(labelOf).find(Boolean) || "";
    const outs = members.map((m) => (userOut.has(m.id) ? "user" : isNeutral(m.kind, m.hex) && !keep.has(m.id) ? "neutral" : false));
    const out = outs.every(Boolean) ? (outs.includes("user") ? "user" : "neutral") : false;
    entries.push({
      id: head.id, scope: head.scope, key: head.key, members, label,
      made: made.get(groupOf.get(u.id) ?? []) ?? "single",
      out: out as KeyEntry["out"],
      words: new Set(members.flatMap((m) => [...m.words])),
      strophes: new Set(members.flatMap((m) => [...m.strophes])),
    });
  });
  return entries;
};

/** Each colour's entry, by "scope/key". */
export const entryOfColour = (entries: KeyEntry[]) => new Map(entries.flatMap((e) => e.members.map((m) => [m.id, e] as const)));

/* ---------- The user's changes (each returns new settings) ---------- */

const without = (list: string[] | undefined, ids: string[]) => (list ?? []).filter((id) => !ids.includes(id));
const tidy = (s: ColourKeySettings): ColourKeySettings => {
  const out: ColourKeySettings = {};
  if (s.out?.length) out.out = s.out;
  if (s.keep?.length) out.keep = s.keep;
  if (s.groups?.length) out.groups = s.groups;
  if (s.apart?.length) out.apart = s.apart;
  if (s.places && Object.keys(s.places).length) out.places = s.places;
  return out;
};

/** Leave an entry out of the key. */
export const leaveOut = (s: ColourKeySettings, e: KeyEntry): ColourKeySettings => {
  const ids = e.members.map((m) => m.id);
  return tidy({ ...s, out: [...without(s.out, ids), ...ids], keep: without(s.keep, ids) });
};

/** Put an entry back in the key (keeping it in, if it is a neutral colour). */
export const bringBack = (s: ColourKeySettings, e: KeyEntry): ColourKeySettings => {
  const ids = e.members.map((m) => m.id);
  const neutral = e.members.filter((m) => isNeutral(m.kind, m.hex)).map((m) => m.id);
  return tidy({ ...s, out: without(s.out, ids), keep: [...without(s.keep, neutral), ...neutral] });
};

/** Combine `from` into `into`: one entry, named as `into` is. */
export const combine = (s: ColourKeySettings, into: KeyEntry, from: KeyEntry): ColourKeySettings => {
  const ids = [...into.members, ...from.members].map((m) => m.id);
  const groups = (s.groups ?? []).filter((g) => !g.some((id) => ids.includes(id)));
  return tidy({ ...s, groups: [...groups, ids], apart: without(s.apart, ids) });
};

/** Split an entry into its colours (and keep them from being combined again automatically). */
export const split = (s: ColourKeySettings, e: KeyEntry): ColourKeySettings => {
  const ids = e.members.map((m) => m.id);
  const groups = (s.groups ?? []).filter((g) => !g.some((id) => ids.includes(id)));
  return tidy({ ...s, groups, apart: [...without(s.apart, ids), ...ids] });
};

/** Label each place of an entry separately (A, A′, A″ …), or change how; null stops. */
export const withPlaces = (s: ColourKeySettings, entryId: string, p: PlaceLabels | null): ColourKeySettings => {
  const places = { ...(s.places ?? {}) };
  if (p) places[entryId] = p;
  else delete places[entryId];
  return tidy({ ...s, places });
};

/** A study's legend settings for a layer, and the metadata with them changed. */
export const keySettings = (m: StudyMetadata, layerId: number) => m.colorKey?.[String(layerId)] ?? {};
export const withKeySettings = (m: StudyMetadata, layerId: number, s: ColourKeySettings): StudyMetadata => {
  const all = { ...(m.colorKey ?? {}) };
  if (Object.keys(s).length) all[String(layerId)] = s;
  else delete all[String(layerId)];
  return { ...m, colorKey: all };
};

/** The metadata with one entry's name set (stored under the colour that names it). */
export const withLabel = (m: StudyMetadata, e: Pick<KeyEntry, "scope" | "key">, name: string): StudyMetadata => {
  const labels = { ...(m.colorLabels ?? {}) };
  const scoped = { ...(labels[e.scope] ?? {}) };
  if (name.trim()) scoped[e.key] = name.trim();
  else delete scoped[e.key];
  labels[e.scope] = scoped;
  return { ...m, colorLabels: labels };
};
