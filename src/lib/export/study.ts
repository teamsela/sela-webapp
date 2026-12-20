import type { ColorData, LayerDef, PassageProps, StudyMetadata, WordProps } from "@/lib/data";
import type { StropheNote, StudyNotes } from "@/lib/types";
import { toRichDoc, type RichNode } from "@/lib/richText";
import { applyVocalization, type Vocalization } from "@/lib/vocalization";
import { DEFAULT_TEXT_COLOR, hasBorderColor } from "@/lib/colors";
import { buildKey, colourKey, colourUsage, entryOfColour, hexOf, wordColours, type KeyEntry as LegendEntry } from "@/lib/colourKey";
import { mergeData } from "@/lib/utils";
import { shownLabels, type ShownLabel } from "@/lib/labels";
import { bookAbbreviation, formatRange, letterLines, type RefPoint } from "./references";
import { COLOUR_KIND_NAMES, lettering, type ColourKind, type LetterStyle } from "./letters";

export { COLOUR_KIND_NAMES, colourKey, wordColours, type ColourKind };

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
  /** The study's labels (A, B′ …) on words, lines, strophes and stanzas, and a key of those with a note. Default on. */
  labels?: boolean;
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
  labels: true,
};

/** A colour as "#RRGGBB" (upper case). */
type Hex = string;

/** `letters`: the colours' letters, when colours are shown as letters (then the box has no colours). */
/** `marks`: the colours marking the word, as "scope/key"; `indent`: indent levels before it (uniform boxes). */
/** `tags`: the study's labels ending here (A, B′ …), as on a word, line, strophe or stanza. */
export type WordBox = { id: number; hebrew: string; gloss: string; fill?: Hex; border?: Hex; text: Hex; verse?: number; letters?: string[]; marks?: string[]; indent?: number; tags?: string[] };
export type ViewLine = { ref: string; from: RefPoint; to: RefPoint; words: WordBox[]; tags?: string[] };
/** `no`: the strophe's number in its layer, kept when others are left out. */
export type ViewStrophe = { no: number; title: string; note: string[]; fill?: Hex; border?: Hex; letters?: string[]; marks?: string[]; range: string; from: RefPoint; to: RefPoint; lines: ViewLine[]; tags?: string[] };
export type ViewStanza = { no: number; title: string; strophes: ViewStrophe[]; tags?: string[] };
/** A label for the key: its text and what it marks. */
export type LabelKeyEntry = { text: string; note: string };
/** `letter`: set when colours are shown as letters; `members`: every colour of a combined entry (the first is kind/hex). */
export type KeyEntry = { key: string; kind: ColourKind; hex: Hex; label: string; letter?: string; members?: { kind: ColourKind; hex: Hex }[] };
export type ViewLayer = { id: number; name: string; swatch: Hex; note: string[]; stanzas: ViewStanza[]; key: KeyEntry[]; labelKey?: LabelKeyEntry[] };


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

const hex = hexOf;

/** Labels by where they are drawn (each list in reading order), and those with a note, for the key. */
export const labelsByPlace = (labels: ShownLabel[]) => {
  const words = new Map<number, string[]>(), line = new Map<number, string[]>(), strophe = new Map<number, string[]>(), stanza = new Map<number, string[]>();
  const into = (m: Map<number, string[]>, at: number, t: string) => m.set(at, [...(m.get(at) ?? []), t]);
  labels.forEach((l) => into(l.on === "words" ? words : l.on === "line" ? line : l.on === "strophe" ? strophe : stanza, l.at, l.text));
  const key: LabelKeyEntry[] = [];
  labels.forEach((l) => l.note && !key.some((k) => k.text === l.text) && key.push({ text: l.text, note: l.note }));
  return { words, line, strophe, stanza, key };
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
      // The legend's entries for this layer: what its colours mean, as the study's legend groups them.
      const entries = buildKey(
        colourUsage(passage, layer.id, highlights, { own: options.colours, smart: options.highlights }),
        metadata.colorKey?.[scope],
        labels
      );
      const entryOf = entryOfColour(entries);
      const used: LegendEntry[] = [];
      /** A colour's entry (none if left out of the key): its id and, as letters, its letter. */
      const note = (scopeOf: string, key: string) => {
        const e = entryOf.get(`${scopeOf}/${key}`);
        if (!e || e.out) return null;
        if (!used.includes(e)) used.push(e);
        if (!seen.has(e.id)) {
          seen.add(e.id);
          colours.push({ scope: e.scope, key: e.key, kind: e.members[0].kind, hex: e.members[0].hex, source: e.scope === "highlights" ? "highlight" : "layer", members: e.members.map((m) => ({ kind: m.kind, hex: m.hex })) });
        }
        return { id: e.id, letter: letters?.of({ scope: e.scope, key: e.key, kind: e.members[0].kind, hex: e.members[0].hex }) };
      };
      const excluded = new Set(options.exclude?.[scope] ?? []);

      // The study's labels, by where they are drawn.
      // (A colour's labelled places follow the legend as the study shows it, whether or not colours are shown.)
      const tagged = labelsByPlace(
        options.labels === false ? [] : shownLabels(metadata, layer.id, passage, buildKey(colourUsage(passage, layer.id, highlights), metadata.colorKey?.[scope], labels))
      );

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
          const n = m.hl ? note("highlights", colourKey(kind, m.hex, "highlight", hl?.source)) : note(scope, colourKey(kind, m.hex, "layer"));
          if (!n) return;
          if (n.letter && !marked.includes(n.letter)) marked.push(n.letter);
          if (!ids.includes(n.id)) ids.push(n.id);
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
          ...(tagged.words.has(w.wordId) ? { tags: tagged.words.get(w.wordId)! } : {}),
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
            const sNotes = [
              fill ? note(scope, colourKey("sfill", fill, "layer")) : null,
              border ? note(scope, colourKey("sborder", border, "layer")) : null,
            ].filter((x): x is NonNullable<typeof x> => !!x);
            const sLetters = [...new Set(sNotes.map((x) => x.letter).filter((l): l is string => !!l))];
            const sMarks = [...new Set(sNotes.map((x) => x.id))];
            return {
              no,
              title: options.titles ? (n.title ? `Strophe ${no}: ${n.title}` : `Strophe ${no}`) : "",
              note: options.stropheNotes ? n.body : [],
              ...(sMarks.length ? { marks: sMarks } : {}),
              ...(letters ? (sLetters.length ? { letters: sLetters } : {}) : { ...(fill ? { fill } : {}), ...(border ? { border } : {}) }),
              range,
              from: first,
              to: last,
              ...(tagged.strophe.has(s.stropheId) ? { tags: tagged.strophe.get(s.stropheId)! } : {}),
              lines: own.map((l) => {
                const p = refOf.get(l)!;
                const t = tagged.line.get(l.words[0].wordId);
                return { ref: formatRange(p.start, p.end, "sbl"), from: p.start, to: p.end, words: l.words.map(box), ...(t ? { tags: t } : {}) };
              }),
            };
          });
        const title = (z.metadata?.title ?? "").trim();
        const zt = tagged.stanza.get(z.stanzaId);
        return { no: zi + 1, title: options.titles ? (title ? `Stanza ${zi + 1}: ${title}` : "") : "", strophes, ...(zt ? { tags: zt } : {}) };
      });

      const layerNote = options.layerNotes ? noteParagraphs(parsed.layerNotes?.[scope] ?? (layer.id === 0 ? parsed.main : undefined)) : [];
      const key: KeyEntry[] = [];
      // With letters the key is made once every layer has handed out its letters.
      if (letters) usedBy.set(layer.id, used);
      else if (options.colourKey) {
        // Only named entries go in the key.
        used.forEach((e) => {
          if (e.label) key.push({ key: e.id, kind: e.members[0].kind, hex: e.members[0].hex, label: e.label, members: e.members.map((m) => ({ kind: m.kind, hex: m.hex })) });
        });
      }
      const kept = stanzas.filter((z) => z.strophes.length);
      return { id: layer.id, name: layer.name, swatch: hex(layer.fill) ?? "#3C50E0", note: layerNote, stanzas: kept, key, ...(options.colourKey && tagged.key.length ? { labelKey: tagged.key } : {}) };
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

/** "Psalm 1:1–2" / "Ps 1:1–2" for headers. */
export const passageTitle = (book: string, passage: string) => `${bookAbbreviation(book, "sbl")} ${passage}`;

/** Colours in use with their current names, grouped for the naming panel. */
export const namedColours = (view: StudyView, metadata: StudyMetadata) =>
  view.colours.map((c) => ({ ...c, label: metadata.colorLabels?.[c.scope]?.[c.key] ?? "" }));
