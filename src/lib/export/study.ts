import type { ColorData, LayerDef, PassageProps, StudyMetadata, WordProps } from "@/lib/data";
import type { StropheNote, StudyNotes } from "@/lib/types";
import { toRichDoc, type RichNode } from "@/lib/richText";
import { applyVocalization, type Vocalization } from "@/lib/vocalization";
import { CLEAR_SWATCH, DEFAULT_TEXT_COLOR, hasBorderColor } from "@/lib/colors";
import { mergeData } from "@/lib/utils";
import { bookAbbreviation, formatRange, letterLines, type RefPoint } from "./references";
import { COLOUR_KIND_NAMES, lettering, type ColourKind, type LetterStyle } from "./letters";

export { COLOUR_KIND_NAMES, type ColourKind };

/*
  The study as it looks in Sela, for the print/PDF and slide exports: for
  each chosen layer, its stanzas, strophes and lines of word boxes, with the
  colours the passage shows (Smart Highlights over the layer's own colours),
  titles, strophe notes and the layer's note. Also the list of colours in use,
  so the user can name them for a key.
*/

export type Shown = "both" | "hebrew" | "gloss";

export type StudyExportOptions = {
  layerIds: number[];
  titles: boolean;
  colours: boolean;
  highlights: boolean;
  stropheNotes: boolean;
  layerNotes: boolean;
  /** A key naming the colours used (only colours that have a name; with letters, every colour). */
  colourKey: boolean;
  show: Shown;
  /** Colours drawn as they are, or replaced by letters (for black-and-white printing). */
  marks: "colour" | "letters";
  letterStyle: LetterStyle;
  /** Strophes left out, by number (1, 2 …, counted through the layer), for each layer id. */
  exclude?: Record<string, number[]>;
  /** Word boxes of one width, with the study's indents (Sela's uniform boxes). */
  uniform?: boolean;
};

export const DEFAULT_STUDY_EXPORT_OPTIONS: Omit<StudyExportOptions, "layerIds"> = {
  titles: true,
  colours: true,
  highlights: true,
  stropheNotes: true,
  layerNotes: true,
  colourKey: true,
  show: "both",
  marks: "colour",
  letterStyle: "sup",
};

/** A colour as "#RRGGBB" (upper case). */
type Hex = string;

/** `letters`: the colours' letters, when colours are shown as letters (then the box has no colours). */
/** `marks`: the colours marking the word, as "scope/key"; `indent`: indent levels before it (uniform boxes). */
export type WordBox = { id: number; hebrew: string; gloss: string; fill?: Hex; border?: Hex; text: Hex; verse?: number; letters?: string[]; marks?: string[]; indent?: number };
export type ViewLine = { ref: string; from: RefPoint; to: RefPoint; words: WordBox[] };
/** `no`: the strophe's number in its layer, kept when others are left out. */
export type ViewStrophe = { no: number; title: string; note: string[]; fill?: Hex; border?: Hex; letters?: string[]; marks?: string[]; range: string; from: RefPoint; to: RefPoint; lines: ViewLine[] };
export type ViewStanza = { no: number; title: string; strophes: ViewStrophe[] };
/** `letter`: set when colours are shown as letters. */
export type KeyEntry = { key: string; kind: ColourKind; hex: Hex; label: string; letter?: string };
export type ViewLayer = { id: number; name: string; swatch: Hex; note: string[]; stanzas: ViewStanza[]; key: KeyEntry[] };


/** A colour in use, to be named: where its name is stored, and what it colours. */
export type ColourInUse = { scope: string; key: string; kind: ColourKind; hex: Hex; source: "layer" | "highlight" };

/** `letters`: with colours as letters, each colour's letter by "scope/key" (named or not). */
export type StudyView = { book: string; passage: string; layers: ViewLayer[]; colours: ColourInUse[]; letters: Record<string, string> };

export type StudyViewInput = {
  bibleData: WordProps[];
  metadata: StudyMetadata;
  notes: string;
  layers: LayerDef[];
  activeLayerId: number;
  /** Smart Highlight colours by word id, as the passage shows them. */
  highlights: Map<number, ColorData>;
  book: string;
  passage: string;
  vocalization: Vocalization;
  options: StudyExportOptions;
};

const hex = (c: string | undefined | null): Hex | undefined => {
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
    if (hl && hl[k] !== undefined) return { h: hex(hl[k]), hl: true };
    return { h: hex(own?.[k]), hl: false };
  };
  const f = pick("fill"), b = pick("border"), t = pick("text");
  return {
    fill: f.h && f.h !== "#FFFFFF" ? { hex: f.h, hl: f.hl } : undefined,
    border: b.h && hasBorderColor(b.h) ? { hex: b.h, hl: b.hl } : undefined,
    text: t.h && t.h !== DEFAULT_TEXT_COLOR.toUpperCase() ? { hex: t.h, hl: t.hl } : undefined,
  };
};

/** A note's paragraphs as plain text. */
export const noteParagraphs = (value: unknown): string[] => {
  const doc = toRichDoc(value);
  const text = (n: RichNode): string =>
    n.type === "text" ? n.text ?? "" : n.type === "hardBreak" ? "\n" : (n.content ?? []).map(text).join("");
  const out: string[] = [];
  const walk = (nodes: RichNode[] | undefined, bullet = "") => {
    (nodes ?? []).forEach((n) => {
      if (n.type === "bulletList" || n.type === "orderedList") {
        (n.content ?? []).forEach((li, i) => walk(li.content, n.type === "orderedList" ? `${i + 1}. ` : "• "));
      } else {
        const t = text(n).trim();
        if (t) out.push(bullet + t);
      }
    });
  };
  walk(doc.content);
  return out;
};

const parseNotes = (notes: string): Partial<StudyNotes> => {
  try {
    return (JSON.parse(notes) as Partial<StudyNotes>) ?? {};
  } catch {
    return {};
  }
};

/** A strophe's note for a layer: its title (the first line) and the rest. */
const stropheNote = (parsed: Partial<StudyNotes>, layerId: number, stropheId: number): { title: string; body: string[] } => {
  const note: StropheNote | undefined =
    parsed.layerStrophes?.[String(layerId)]?.[stropheId] ??
    (layerId === 0 && Array.isArray(parsed.strophes) ? parsed.strophes[stropheId] : undefined);
  if (!note) return { title: "", body: [] };
  const title = typeof note.title === "string" ? note.title.trim() : "";
  const paras = noteParagraphs(note.text);
  return { title, body: paras.length && paras[0] === title ? paras.slice(1) : paras };
};

/** A layer's notes for the table: each strophe's note paragraphs (without its title), and the layer's note. */
export const layerNotes = (notes: string, layerId: number) => {
  const parsed = parseNotes(notes);
  return {
    strophe: (stropheId: number) => stropheNote(parsed, layerId, stropheId).body,
    layer: noteParagraphs(parsed.layerNotes?.[String(layerId)] ?? (layerId === 0 ? parsed.main : undefined)),
  };
};

/** The key a colour's name is stored under. */
export const colourKey = (kind: ColourKind, h: Hex, source: "layer" | "highlight", highlightSource?: string) =>
  `${source === "highlight" ? `${highlightSource ?? "highlight"}:` : ""}${kind}|${h}`;

/** The passage as one layer divides it (and colours it). */
export const passageForLayer = (bibleData: WordProps[], metadata: StudyMetadata, layerId: number, activeLayerId: number): PassageProps => {
  const words = layerId === activeLayerId ? metadata.words : metadata.layerWordMaps?.[String(layerId)] ?? {};
  // mergeData writes onto the words it is given, so lay out copies: the
  // passage on screen keeps its own.
  return mergeData(bibleData.map((w) => ({ ...w })), { ...metadata, words: words ?? {} });
};

export const buildStudyView = (input: StudyViewInput): StudyView => {
  const { bibleData, metadata, layers, activeLayerId, highlights, options } = input;
  const parsed = parseNotes(input.notes);
  const labels = metadata.colorLabels ?? {};
  const letters = options.marks === "letters" ? lettering(labels) : null;
  const usedBy = new Map<number, { scope: string; key: string; kind: ColourKind; hex: Hex }[]>();
  const colours: ColourInUse[] = [];
  const seen = new Set<string>();
  const inUse = (scope: string, kind: ColourKind, h: Hex, source: "layer" | "highlight", hlSource?: string) => {
    const key = colourKey(kind, h, source, hlSource);
    const id = `${scope}/${key}`;
    if (!seen.has(id)) {
      seen.add(id);
      colours.push({ scope, key, kind, hex: h, source });
    }
    return { scope, key };
  };

  const view: ViewLayer[] = options.layerIds
    .map((id) => layers.find((l) => l.id === id))
    .filter((l): l is LayerDef => !!l)
    .map((layer) => {
      const scope = String(layer.id);
      const passage = passageForLayer(bibleData, metadata, layer.id, activeLayerId);
      const used: { scope: string; key: string; kind: ColourKind; hex: Hex }[] = [];
      const note = (k: { scope: string; key: string }, kind: ColourKind, h: Hex) => {
        used.push({ ...k, kind, hex: h });
        return letters?.of({ ...k, kind, hex: h });
      };
      const excluded = new Set(options.exclude?.[scope] ?? []);

      const lines = passage.stanzaProps.flatMap((z) => z.strophes.flatMap((s) => s.lines)).filter((l) => l.words.length);
      const points = letterLines(lines.map((l) => ({
        first: { chapter: l.words[0].chapter, verse: l.words[0].verse },
        last: { chapter: l.words[l.words.length - 1].chapter, verse: l.words[l.words.length - 1].verse },
      })));
      const refOf = new Map(lines.map((l, i) => [l, points[i]]));

      const box = (w: WordProps): WordBox => {
        const hl = options.highlights ? highlights.get(w.wordId) : undefined;
        const own = options.colours ? w.metadata?.color : undefined;
        const c = wordColours(hl, own);
        const marked: string[] = [];
        const ids: string[] = [];
        const record = (kind: ColourKind, m: { hex: Hex; hl: boolean } | undefined) => {
          if (!m) return;
          const where = m.hl ? inUse("highlights", kind, m.hex, "highlight", hl?.source) : inUse(scope, kind, m.hex, "layer");
          const letter = note(where, kind, m.hex);
          if (letter && !marked.includes(letter)) marked.push(letter);
          const id = `${where.scope}/${where.key}`;
          if (!ids.includes(id)) ids.push(id);
        };
        record("fill", c.fill);
        record("border", c.border);
        record("text", c.text);
        const newVerse = w.showVerseNum ? w.verse : undefined;
        const indent = options.uniform ? Math.max(0, Math.min(3, w.metadata?.indent ?? 0)) : 0;
        const base = {
          ...(ids.length ? { marks: ids } : {}),
          ...(indent ? { indent } : {}),
          id: w.wordId,
          hebrew: applyVocalization(w.wlcWord || w.wordInformation?.hebrew || "", input.vocalization).trim(),
          gloss: (w.metadata?.glossOverride ?? w.gloss ?? "").trim(),
          ...(newVerse !== undefined ? { verse: newVerse } : {}),
        };
        // As letters: no colours on the box, only its letters.
        if (letters) return { ...base, text: DEFAULT_TEXT_COLOR.toUpperCase(), ...(marked.length ? { letters: marked } : {}) };
        return {
          ...base,
          ...(c.fill ? { fill: c.fill.hex } : {}),
          ...(c.border ? { border: c.border.hex } : {}),
          text: c.text?.hex ?? DEFAULT_TEXT_COLOR.toUpperCase(),
        };
      };

      let stropheNo = 0;
      const stanzas: ViewStanza[] = passage.stanzaProps.map((z, zi) => {
        const strophes = z.strophes
          .filter((s) => s.lines.some((l) => l.words.length))
          .map((s) => ({ s, no: ++stropheNo }))
          .filter(({ no }) => !excluded.has(no))
          .map(({ s, no }): ViewStrophe => {
            const own = s.lines.filter((l) => l.words.length);
            const first = refOf.get(own[0])!.start, last = refOf.get(own[own.length - 1])!.end;
            const range = formatRange(first, last, "sbl");
            const n = stropheNote(parsed, layer.id, s.stropheId);
            const sFill = options.colours ? hex(s.metadata?.color?.fill) : undefined;
            const sBorder = options.colours ? hex(s.metadata?.color?.border) : undefined;
            const fill = sFill && sFill !== "#FFFFFF" ? sFill : undefined;
            const border = sBorder && hasBorderColor(sBorder) ? sBorder : undefined;
            const sWhere = [
              fill ? { where: inUse(scope, "sfill", fill, "layer"), kind: "sfill" as const, h: fill } : undefined,
              border ? { where: inUse(scope, "sborder", border, "layer"), kind: "sborder" as const, h: border } : undefined,
            ].filter((x): x is NonNullable<typeof x> => !!x);
            const sLetters = sWhere.map((x) => note(x.where, x.kind, x.h)).filter((l): l is string => !!l);
            const sMarks = sWhere.map((x) => `${x.where.scope}/${x.where.key}`);
            return {
              no,
              title: options.titles ? (n.title ? `Strophe ${no}: ${n.title}` : `Strophe ${no}`) : "",
              note: options.stropheNotes ? n.body : [],
              ...(sMarks.length ? { marks: sMarks } : {}),
              ...(letters ? (sLetters.length ? { letters: sLetters } : {}) : { ...(fill ? { fill } : {}), ...(border ? { border } : {}) }),
              range,
              from: first,
              to: last,
              lines: own.map((l) => {
                const p = refOf.get(l)!;
                return { ref: formatRange(p.start, p.end, "sbl"), from: p.start, to: p.end, words: l.words.map(box) };
              }),
            };
          });
        const title = (z.metadata?.title ?? "").trim();
        return { no: zi + 1, title: options.titles ? (title ? `Stanza ${zi + 1}: ${title}` : "") : "", strophes };
      });

      const layerNote = options.layerNotes ? noteParagraphs(parsed.layerNotes?.[scope] ?? (layer.id === 0 ? parsed.main : undefined)) : [];
      const key: KeyEntry[] = [];
      // With letters the key is made once every layer has handed out its letters.
      if (letters) usedBy.set(layer.id, used);
      else if (options.colourKey) {
        const done = new Set<string>();
        used.forEach((u) => {
          const label = (labels[u.scope]?.[u.key] ?? "").trim();
          const id = `${u.scope}/${u.key}`;
          if (label && !done.has(id)) {
            done.add(id);
            key.push({ key: id, kind: u.kind, hex: u.hex, label });
          }
        });
      }
      return { id: layer.id, name: layer.name, swatch: hex(layer.fill) ?? "#3C50E0", note: layerNote, stanzas: stanzas.filter((z) => z.strophes.length), key };
    });

  if (letters) {
    // Every colour a layer uses, by letter, named or not.
    const named = new Map(letters.entries().map((e) => [`${e.scope}/${e.key}`, e]));
    view.forEach((L) => {
      const done = new Set<string>();
      (usedBy.get(L.id) ?? []).forEach((u) => {
        const id = `${u.scope}/${u.key}`;
        const e = named.get(id);
        // Only named colours go in the key.
        if (e && !done.has(id) && (labels[u.scope]?.[u.key] ?? "").trim()) {
          done.add(id);
          L.key.push({ key: id, kind: u.kind, hex: u.hex, label: e.label, letter: e.letter });
        }
      });
      L.key.sort((a, b) => a.letter!.length - b.letter!.length || a.letter!.localeCompare(b.letter!));
    });
  }

  const letterOf: Record<string, string> = {};
  letters?.entries().forEach((e) => (letterOf[`${e.scope}/${e.key}`] = e.letter));
  return { book: input.book, passage: input.passage, layers: view, colours, letters: letterOf };
};

/** "Psalm 1:1–2" / "Ps 1:1–2" for headers. */
export const passageTitle = (book: string, passage: string) => `${bookAbbreviation(book, "sbl")} ${passage}`;

/** Colours in use with their current names, grouped for the naming panel. */
export const namedColours = (view: StudyView, metadata: StudyMetadata) =>
  view.colours.map((c) => ({ ...c, label: metadata.colorLabels?.[c.scope]?.[c.key] ?? "" }));
