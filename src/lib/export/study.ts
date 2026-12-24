import type { ColorData, LayerDef, PassageProps, StudyMetadata, WordProps } from "@/lib/data";
import type { StropheHeading, StudyNotes } from "@/lib/types";
import { toRichDoc, type RichNode } from "@/lib/richText";
import { applyVocalization, type Vocalization } from "@/lib/vocalization";
import { DEFAULT_TEXT_COLOR } from "@/lib/colors";
import { colourKey, hexOf, wordColours, type KeyEntry as LegendEntry } from "@/lib/colourKey";
import { colourMarker } from "./colourMarks";
import { mergeData } from "@/lib/utils";
import { formatRange, lineRefs, type RefPoint } from "./references";
import { COLOUR_KIND_NAMES, lettering, type ColourKind, type LetterStyle } from "./letters";

export { COLOUR_KIND_NAMES, colourKey, wordColours, type ColourKind };

/*
  The study as it looks in Sela, for the print/PDF and slide exports: for
  each chosen layer, its stanzas, strophes and lines of word boxes, with the
  colours the passage shows (Smart Highlights over the layer's own colours),
  titles and the layer's note. Also the list of colours in use,
  so the user can name them for a key.
*/

export type Shown = "both" | "hebrew" | "gloss";

export type StudyExportOptions = {
  layerIds: number[];
  titles: boolean;
  colours: boolean;
  highlights: boolean;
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
export type ViewStrophe = { no: number; title: string; fill?: Hex; border?: Hex; letters?: string[]; marks?: string[]; range: string; from: RefPoint; to: RefPoint; lines: ViewLine[] };
export type ViewStanza = { no: number; title: string; strophes: ViewStrophe[] };
/** `letter`: set when colours are shown as letters; `members`: every colour of a combined entry (the first is kind/hex). */
export type KeyEntry = { key: string; kind: ColourKind; hex: Hex; label: string; letter?: string; members?: { kind: ColourKind; hex: Hex }[] };
export type ViewLayer = { id: number; name: string; swatch: Hex; note: string[]; stanzas: ViewStanza[]; key: KeyEntry[] };


/**
  An entry of the legend in use, to be named: where its name is stored, what
  its first colour colours, and all its colours (one, or several combined).
*/
export type ColourInUse = { scope: string; key: string; kind: ColourKind; hex: Hex; source: "layer" | "highlight"; members: { kind: ColourKind; hex: Hex }[] };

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

/** A strophe's heading for a layer (its root entry stands in for layer 0, as in the passage); "" for none. */
const stropheHeading = (parsed: Partial<StudyNotes>, layerId: number, stropheId: number): string => {
  const h: StropheHeading | undefined =
    parsed.layerStrophes?.[String(layerId)]?.[stropheId] ??
    (layerId === 0 && Array.isArray(parsed.strophes) ? parsed.strophes[stropheId] : undefined);
  return typeof h?.title === "string" ? h.title.trim() : "";
};

/** A layer's note, as paragraphs (layer 0's is the study's main note when it has none of its own). */
const layerNoteOf = (parsed: Partial<StudyNotes>, layerId: number) =>
  noteParagraphs(parsed.layerNotes?.[String(layerId)] ?? (layerId === 0 ? parsed.main : undefined));

/** A layer's note, as paragraphs, from the study's notes. */
export const layerNote = (notes: string, layerId: number) => layerNoteOf(parseNotes(notes), layerId);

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
  const usedBy = new Map<number, LegendEntry[]>();
  const colours: ColourInUse[] = [];
  const seen = new Set<string>();

  const view: ViewLayer[] = options.layerIds
    .map((id) => layers.find((l) => l.id === id))
    .filter((l): l is LayerDef => !!l)
    .map((layer) => {
      const scope = String(layer.id);
      const passage = passageForLayer(bibleData, metadata, layer.id, activeLayerId);
      const used: LegendEntry[] = [];
      // The colours marking each word and strophe, by the layer's legend.
      const marker = colourMarker({
        passage, layerId: layer.id, highlights, own: options.colours, smart: options.highlights,
        settings: metadata.colorKey?.[scope], labels, letters,
        onUse: (e) => {
          if (!used.includes(e)) used.push(e);
          if (seen.has(e.id)) return;
          seen.add(e.id);
          colours.push({ scope: e.scope, key: e.key, kind: e.members[0].kind, hex: e.members[0].hex, source: e.scope === "highlights" ? "highlight" : "layer", members: e.members.map((m) => ({ kind: m.kind, hex: m.hex })) });
        },
      });
      const excluded = new Set(options.exclude?.[scope] ?? []);
      const refOf = lineRefs(passage);

      const box = (w: WordProps): WordBox => {
        const m = marker.word(w);
        const newVerse = w.showVerseNum ? w.verse : undefined;
        const indent = options.uniform ? Math.max(0, Math.min(3, w.metadata?.indent ?? 0)) : 0;
        const base = {
          ...(m.ids.length ? { marks: m.ids } : {}),
          ...(indent ? { indent } : {}),
          id: w.wordId,
          hebrew: applyVocalization(w.wlcWord || w.wordInformation?.hebrew || "", input.vocalization).trim(),
          gloss: (w.metadata?.glossOverride ?? w.gloss ?? "").trim(),
          ...(newVerse !== undefined ? { verse: newVerse } : {}),
        };
        // As letters: no colours on the box, only its letters.
        if (letters) return { ...base, text: DEFAULT_TEXT_COLOR.toUpperCase(), ...(m.letters.length ? { letters: m.letters } : {}) };
        return { ...base, ...(m.fill ? { fill: m.fill } : {}), ...(m.border ? { border: m.border } : {}), text: m.text ?? DEFAULT_TEXT_COLOR.toUpperCase() };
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
            const heading = stropheHeading(parsed, layer.id, s.stropheId);
            // The strophe's own colours come before its words' (for the order of letters).
            const sm = marker.strophe(s);
            return {
              no,
              title: options.titles ? (heading ? `Strophe ${no}: ${heading}` : `Strophe ${no}`) : "",
              ...(sm.ids.length ? { marks: sm.ids } : {}),
              ...(letters ? (sm.letters.length ? { letters: sm.letters } : {}) : { ...(sm.fill ? { fill: sm.fill } : {}), ...(sm.border ? { border: sm.border } : {}) }),
              range: formatRange(first, last, "sbl"),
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

      const layerNote = options.layerNotes ? layerNoteOf(parsed, layer.id) : [];
      const key: KeyEntry[] = [];
      // With letters the key is made once every layer has handed out its letters.
      if (letters) usedBy.set(layer.id, used);
      else if (options.colourKey) {
        // Only named entries go in the key.
        used.forEach((e) => {
          if (e.label) key.push({ key: e.id, kind: e.members[0].kind, hex: e.members[0].hex, label: e.label, members: e.members.map((m) => ({ kind: m.kind, hex: m.hex })) });
        });
      }
      return { id: layer.id, name: layer.name, swatch: hexOf(layer.fill) ?? "#3C50E0", note: layerNote, stanzas: stanzas.filter((z) => z.strophes.length), key };
    });

  if (letters) {
    // Every colour a layer uses, by letter, named or not.
    const lettered = new Map(letters.entries().map((e) => [`${e.scope}/${e.key}`, e]));
    view.forEach((L) => {
      (usedBy.get(L.id) ?? []).forEach((e) => {
        const l = lettered.get(e.id);
        // Only named entries go in the key.
        if (l && e.label) L.key.push({ key: e.id, kind: e.members[0].kind, hex: e.members[0].hex, label: e.label, letter: l.letter, members: e.members.map((m) => ({ kind: m.kind, hex: m.hex })) });
      });
      L.key.sort((a, b) => a.letter!.length - b.letter!.length || a.letter!.localeCompare(b.letter!));
    });
  }

  const letterOf: Record<string, string> = {};
  letters?.entries().forEach((e) => (letterOf[`${e.scope}/${e.key}`] = e.letter));
  return { book: input.book, passage: input.passage, layers: view, colours, letters: letterOf };
};

