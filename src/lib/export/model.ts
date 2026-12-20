import type { ColorData, PassageProps, WordProps } from "@/lib/data";
import { CLEAR_SWATCH, hasBorderColor } from "@/lib/colors";
import { applyVocalization } from "@/lib/vocalization";
import { RefPoint, RefStyle, bookAbbreviation, formatRange, formatVerses, letterLines } from "./references";
import { COLOUR_KIND_NAMES, keyLine, lettering, type ColourKind, type LetterStyle, type Lettered } from "./letters";
import { colourKey, wordColours } from "./study";
import { buildKey, colourUsage, entryOfColour } from "@/lib/colourKey";
import type { ColourKeySettings } from "@/lib/data";

/*
  What an export contains, independent of the file it becomes: the passage's
  stanzas, strophes and lines as the study lays them out (one layer), each
  line with its reference, its Hebrew and its gloss, plus headings, credit
  lines and checks. Every output format (Word, clipboard, preview) is drawn
  from this one model, so they always agree.
*/

export type ExportOptions = {
  style: RefStyle;
  /** A "Prepared with Sela." line under the table (attribution). */
  credit: boolean;
  /** Vowel points on the Hebrew (cantillation is always left out). */
  pointed: boolean;
  /** A gloss column (the Discovery Bible glosses Sela shows, with any edits the user made). */
  gloss: boolean;
  /** A Hebrew column (with a gloss column, at least one of the two). */
  hebrew: boolean;
  /** Each strophe's note, in a row under its lines. */
  stropheNotes: boolean;
  /** The layer's note, under the table. */
  layerNotes: boolean;
  /** Words indented as in Sela's uniform boxes, by em spaces before them. */
  indents: boolean;
  stanzaTitles: boolean;
  stropheTitles: boolean;
  /** A stanza with no title: "Stanza 2", or no heading. */
  untitledStanzas: "numbered" | "none";
  /** The study's colours: none, the strophes' fills and borders, or those and the words' too. */
  colours: "off" | "strophes" | "all";
  /** How a word's border colour shows: a box around the word (Word, LibreOffice, Pages) or an underline. */
  wordBorders: "box" | "underline";
  /** Colours drawn as they are, or replaced by letters (for black-and-white printing). */
  marks: "colour" | "letters";
  letterStyle: LetterStyle;
  /**
    The app the table is made for. Word, Pages and LibreOffice: SBL Hebrew
    (once installed), and outlines as boxes or underlines in their colour.
    Google Docs: Noto Serif Hebrew (it offers only Google Fonts); it has no
    word boxes and draws an underline in the text's colour, so outlines are
    underlines and an outlined word's text takes the outline's colour.
  */
  app?: "word" | "gdocs";
};

/** The Hebrew font's name, as the files name it. */
export const hebrewFontName = (o: Pick<ExportOptions, "app">) => (o.app === "gdocs" ? "Noto Serif Hebrew" : "SBL Hebrew");

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  style: "sbl",
  credit: false,
  pointed: false,
  gloss: true,
  hebrew: true,
  stropheNotes: false,
  layerNotes: false,
  indents: false,
  stanzaTitles: true,
  stropheTitles: true,
  untitledStanzas: "numbered",
  colours: "off",
  wordBorders: "box",
  marks: "colour",
  letterStyle: "sup",
  app: "word",
};

/** A colour as six hex digits, upper case, no "#" (as Word writes them). */
export type Hex = string;

/** A word's or strophe's colours, keeping only those actually chosen. */
export type ExportColor = { fill?: Hex; border?: Hex; text?: Hex };

/**
  A run of a line's text. `verse` marks a verse that begins here, mid-line
  (shown raised); `glue` joins it to the run before with no space (after a
  maqaf); `color` is the word's own colours (one word per coloured run).
*/
export type TextPart = {
  text: string; verse?: string; glue?: boolean; color?: ExportColor; letters?: string[];
  /** The colours that mark this word, as "scope/key" (to light them up while naming them). */
  marks?: string[];
  /** Indent levels before this word (Sela's uniform boxes). */
  indent?: number;
};

export type ExportLine = { ref: string; crossesVerse: boolean; hebrew: TextPart[]; gloss: TextPart[] };
export type ExportStrophe = { heading: string; title: string; lines: ExportLine[]; color?: ExportColor; letters?: string[]; marks?: string[]; note?: string[] };
export type ExportStanza = { heading: string; strophes: ExportStrophe[] };
export type Edges = { top?: boolean; left?: boolean; bottom?: boolean; right?: boolean };

/**
  Which outer edges of a strophe's block a cell sits on, so a strophe's
  border colour outlines its rows as Sela outlines the strophe. Row -1 is
  the heading row (one cell across).
*/
export const stropheOutline = (strophe: ExportStrophe) => {
  const first = strophe.heading ? -1 : 0;
  // The note row, if any, is the strophe's last.
  const last = strophe.lines.length - 1 + (strophe.note?.length ? 1 : 0);
  return (rowIndex: number, col: number, cols: number): Edges => ({
    top: rowIndex === first,
    bottom: rowIndex === last,
    left: col === 0,
    right: col === cols - 1,
  });
};

export type ExportCheck = { ok: boolean; text: string };

export type ExportModel = {
  /** "Table 1. The structure of Ps 1:1–6" */
  caption: string;
  passageRef: string;
  options: ExportOptions;
  stanzas: ExportStanza[];
  /** Lines under the table: sources and how to read it. */
  notes: string[];
  checks: ExportCheck[];
  /** With colours as letters: every letter used (named or not), for naming them. */
  lettered: Lettered[];
  /** The key under the table: the named colours only (by letter, or by swatch in colour). */
  key: Lettered[];
  /** Whether the table shows colours as letters (else in colour). */
  asLetters: boolean;
  /** The layer's note, under the table (when asked for). */
  layerNote: string[];
};

export type ExportInput = {
  passage: PassageProps;
  /** The study's book, as Sela names it ("psalms", "1 samuel"). */
  book: string;
  /** The layer's name, shown in the caption when the study has more than one layer. */
  layerName?: string;
  /** A strophe's title, from the study's notes for this layer ("" when none). */
  stropheTitle: (stropheId: number) => string;
  /** A word's colours as the passage shows them (highlights first, then the word's own). */
  wordColor?: (wordId: number) => ColorData | undefined;
  options: ExportOptions;
  /** For colours as letters: Smart Highlight colours by word id (as the passage shows them). */
  highlights?: Map<number, ColorData>;
  /** The layer's id, as a string: where its colour names are stored. */
  scope?: string;
  /** The layer's legend settings (metadata.colorKey): colours left out, kept in, combined. */
  keySettings?: ColourKeySettings;
  /** The study's colour names (metadata.colorLabels). */
  labels?: Record<string, Record<string, string>>;
  /** Strophes left out, by number (1, 2 …, counted through the passage). */
  exclude?: number[];
  /** The table's number in the document ("Table 2."), when there are several. */
  number?: number;
  /** The study's own colours (strophes and words); false keeps only the highlights. */
  ownColours?: boolean;
  /** A strophe's note paragraphs (without its title), and the layer's note. */
  notes?: { strophe: (stropheId: number) => string[]; layer: string[] };
};

/** The attribution line, when the user chooses to credit Sela. */
export const SELA_CREDIT = "Prepared with Sela.";

export const GLOSS_CREDIT = "English glosses: Discovery Bible, ©2023 HELPS Ministries Inc. Used by permission.";

const MAQAF = "־";

const hex = (c: string | undefined): Hex | undefined => {
  if (!c || c === CLEAR_SWATCH) return undefined;
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim()) ?? /^#?([0-9a-f]{3})$/i.exec(c.trim());
  if (!m) return undefined;
  const h = m[1].length === 3 ? m[1].replace(/./g, (d) => d + d) : m[1];
  return h.toUpperCase();
};

/**
  The colours worth carrying into a document: a fill other than white, a
  border Sela draws as a real colour (not the resting grey), any text colour.
*/
export const exportColor = (c: ColorData | undefined): ExportColor | undefined => {
  if (!c) return undefined;
  const fill = hex(c.fill);
  const out: ExportColor = {
    ...(fill && fill !== "FFFFFF" ? { fill } : {}),
    ...(hasBorderColor(c.border) && hex(c.border) ? { border: hex(c.border) } : {}),
    ...(hex(c.text) ? { text: hex(c.text) } : {}),
  };
  return Object.keys(out).length ? out : undefined;
};

const hebrewOf = (w: WordProps, pointed: boolean) =>
  applyVocalization(w.wlcWord || w.wordInformation?.hebrew || "", pointed ? "niqqud" : "consonants").trim();

const glossOf = (w: WordProps) => (w.metadata?.glossOverride ?? w.gloss ?? "").trim();

/**
  A line's words as text runs. Plain words run together; a run is split
  where a new verse begins and around each coloured word, so each coloured
  word keeps its own highlight and border. Hebrew words joined by maqaf take
  no space between them.
*/
type Marks = { color?: ExportColor; letters?: string[]; marks?: string[] };

const partsOf = (
  words: WordProps[],
  text: (w: WordProps) => string,
  hebrew: boolean,
  marksOf: (w: WordProps) => Marks,
  indentOf: (w: WordProps) => number
): TextPart[] => {
  const parts: TextPart[] = [];
  words.forEach((w, i) => {
    const t = text(w);
    const prev = words[i - 1];
    const newVerse = prev && (prev.verse !== w.verse || prev.chapter !== w.chapter);
    const verse = newVerse ? (prev.chapter !== w.chapter ? `${w.chapter}:${w.verse}` : String(w.verse)) : undefined;
    const { color: c, letters, marks } = marksOf(w);
    const indent = indentOf(w);
    const marked = !!c || !!letters?.length || !!marks?.length || !!indent;
    const last = parts[parts.length - 1];
    if (last && !verse && !marked && !last.color && !last.letters && !last.marks) {
      if (!t) return;
      last.text += (hebrew && last.text.endsWith(MAQAF)) || !last.text ? t : ` ${t}`;
      return;
    }
    if (!t && !verse) return;
    const glue = !!last && hebrew && last.text.endsWith(MAQAF);
    parts.push({
      text: t, ...(verse ? { verse } : {}), ...(glue ? { glue } : {}), ...(c ? { color: c } : {}),
      ...(letters?.length ? { letters } : {}), ...(marks?.length ? { marks } : {}), ...(indent ? { indent } : {}),
    });
  });
  return parts.filter((p) => p.text || p.verse);
};

export const buildExportModel = ({ passage, book, layerName, stropheTitle, wordColor, options, highlights, scope = "0", labels, exclude, number = 1, ownColours = true, notes: noteSource, keySettings }: ExportInput): ExportModel => {
  const { style } = options;
  const { colours } = options;
  const gdocs = options.app === "gdocs";
  // Words whose own text colour gives way to their outline's (Google Docs).
  let recoloured = 0;
  /** For Google Docs, which draws an underline in the text's colour: an outlined word's text takes the outline's colour. */
  const forApp = (color: ExportColor): ExportColor => {
    if (!gdocs || !color.border) return color;
    if (color.text && color.text !== color.border) recoloured++;
    return { ...color, text: color.border };
  };
  const asLetters = colours !== "off" && options.marks === "letters";
  const letters = lettering(labels);
  // The legend's entries: what the colours mean, as the study's legend groups them.
  const entries = buildKey(
    colourUsage(passage, Number(scope), highlights, { own: ownColours && colours !== "off", smart: !!highlights }),
    keySettings,
    labels
  );
  const entryOf = entryOfColour(entries);
  /** A colour's entry: its letter and id ("scope/key" of the colour naming it); none if left out of the key. */
  const mark = (kind: ColourKind, hex: string, fromHl: boolean, hlSource?: string) => {
    const e = entryOf.get(`${fromHl ? "highlights" : scope}/${colourKey(kind, hex, fromHl ? "highlight" : "layer", hlSource)}`);
    if (!e || e.out) return null;
    return { letter: letters.of({ scope: e.scope, key: e.key, kind: e.members[0].kind, hex: e.members[0].hex }), id: e.id };
  };
  const ownOf = (w: WordProps) => (ownColours ? w.metadata?.color : undefined);
  const marksOfWord = (w: WordProps): Marks => {
    if (colours !== "all") return {};
    // As the passage shows them: each of fill, border and text from the highlight if it sets it, else the word's own.
    const hl = highlights?.get(w.wordId);
    const c = wordColours(hl, ownOf(w));
    // Every colour gets a letter, shown or not: the key is built from them.
    const ls: string[] = [];
    const ids: string[] = [];
    (["fill", "border", "text"] as const).forEach((k) => {
      const m = c[k];
      if (!m) return;
      const got = mark(k, m.hex, m.hl, hl?.source);
      if (!got) return;
      const { letter, id } = got;
      if (!ls.includes(letter)) ls.push(letter);
      if (!ids.includes(id)) ids.push(id);
    });
    const marks = ids.length ? { marks: ids } : {};
    if (asLetters) return { letters: ls, ...marks };
    if (highlights || !wordColor) {
      const color: ExportColor = {
        ...(c.fill ? { fill: c.fill.hex.slice(1) } : {}),
        ...(c.border ? { border: c.border.hex.slice(1) } : {}),
        ...(c.text ? { text: c.text.hex.slice(1) } : {}),
      };
      return Object.keys(color).length ? { color: forApp(color), ...marks } : marks;
    }
    const color = exportColor(wordColor(w.wordId) ?? ownOf(w));
    return color ? { color: forApp(color), ...marks } : marks;
  };
  const indentOf = (w: WordProps) => (options.indents ? Math.max(0, Math.min(3, w.metadata?.indent ?? 0)) : 0);
  // The words' marks, worked out once per word in reading order (so letters go a, b, c down the page).
  const marksCache = new Map<number, Marks>();
  const marksOf = (w: WordProps) => {
    if (!marksCache.has(w.wordId)) marksCache.set(w.wordId, marksOfWord(w));
    return marksCache.get(w.wordId)!;
  };
  const excluded = new Set(exclude ?? []);
  let colouredWords = 0;
  const lines = passage.stanzaProps.flatMap((z) => z.strophes.flatMap((s) => s.lines)).filter((l) => l.words.length > 0);
  const points = letterLines(lines.map((l) => ({
    first: { chapter: l.words[0].chapter, verse: l.words[0].verse },
    last: { chapter: l.words[l.words.length - 1].chapter, verse: l.words[l.words.length - 1].verse },
  })));
  const pointsOf = new Map(lines.map((l, i) => [l, points[i]]));

  const abbr = bookAbbreviation(book, style);
  // The passage's reference: only the strophes exported.
  let n = 0;
  const kept = passage.stanzaProps.flatMap((z) =>
    z.strophes.filter((s) => s.lines.some((l) => l.words.length > 0)).flatMap((s) => (excluded.has(++n) ? [] : s.lines.filter((l) => l.words.length > 0)))
  );
  const firstPoint = kept.length ? pointsOf.get(kept[0])?.start : points[0]?.start;
  const lastPoint = kept.length ? pointsOf.get(kept[kept.length - 1])?.end : points[points.length - 1]?.end;
  const bare = (p: RefPoint): RefPoint => ({ ...p, letter: "" });
  const passageRef = firstPoint && lastPoint ? `${abbr} ${formatRange(bare(firstPoint), bare(lastPoint), style)}` : abbr;

  const checks: ExportCheck[] = [{ ok: true, text: "Hebrew is Unicode text, right to left, in a real Word table" }];
  const merged: string[] = [];
  let crossing = 0;
  let stropheNumber = 0;

  const stanzas: ExportStanza[] = passage.stanzaProps.map((stanza, zi) => {
    const strophes: ExportStrophe[] = stanza.strophes
      .filter((s) => s.lines.some((l) => l.words.length > 0))
      .map((strophe) => ({ strophe, no: ++stropheNumber }))
      .filter(({ no }) => !excluded.has(no))
      .map(({ strophe, no }) => {
        const title = stropheTitle(strophe.stropheId).trim();
        if (title.includes(" | ")) merged.push(title);
        const own = strophe.lines.filter((l) => l.words.length > 0);
        // A strophe's own colours come before its words' (for the order of letters).
        const sc = colours === "off" || !ownColours ? undefined : exportColor(strophe.metadata?.color);
        const sMarks = sc ? [sc.fill ? mark("sfill", "#" + sc.fill, false) : null, sc.border ? mark("sborder", "#" + sc.border, false) : null].filter((m): m is { letter: string; id: string } => !!m).filter((m, i, all) => all.findIndex((x) => x.id === m.id) === i) : [];
        const sLetters = sMarks.map((m) => m.letter);
        const exportLines: ExportLine[] = own.map((l) => {
          const p = pointsOf.get(l)!;
          const crossesVerse = p.start.verse !== p.end.verse || p.start.chapter !== p.end.chapter;
          if (crossesVerse) crossing++;
          return {
            ref: formatRange(p.start, p.end, style),
            crossesVerse,
            hebrew: options.hebrew || !options.gloss ? partsOf(l.words, (w) => hebrewOf(w, options.pointed), true, marksOf, indentOf) : [],
            gloss: options.gloss ? partsOf(l.words, glossOf, false, marksOf, options.hebrew ? () => 0 : indentOf) : [],
          };
        });
        const range = formatVerses(pointsOf.get(own[0])!.start, pointsOf.get(own[own.length - 1])!.end, style);
        const heading = options.stropheTitles ? `Strophe ${no}${title ? `: ${title}` : ""} (${range})` : "";
        colouredWords += own.reduce((k, l) => k + l.words.filter((w) => marksOf(w).color).length, 0);
        return { heading, title, lines: exportLines, ...(sc && !asLetters ? { color: sc } : {}), ...(asLetters && sLetters.length ? { letters: sLetters } : {}),
          ...(sMarks.length ? { marks: sMarks.map((m) => m.id) } : {}),
          ...(options.stropheNotes && noteSource ? (() => {
            const note = noteSource.strophe(strophe.stropheId);
            return note.length ? { note } : {};
          })() : {}),
        };
      });
    const all = strophes.length
      ? stanza.strophes.flatMap((s) => s.lines).filter((l) => l.words.length > 0 && kept.includes(l))
      : [];
    const title = (stanza.metadata?.title ?? "").trim();
    const named = title ? `Stanza ${zi + 1}: ${title}` : options.untitledStanzas === "numbered" ? `Stanza ${zi + 1}` : "";
    const range = all.length ? ` (${formatVerses(pointsOf.get(all[0])!.start, pointsOf.get(all[all.length - 1])!.end, style)})` : "";
    return { heading: options.stanzaTitles && named ? named + range : "", strophes };
  }).filter((z) => z.strophes.length > 0);

  if (options.stropheTitles && merged.length) {
    checks.push({ ok: false, text: `A strophe title looks merged: “${merged[0]}”` });
  }
  if (crossing) {
    checks.push({ ok: true, text: `${crossing} ${crossing === 1 ? "line crosses" : "lines cross"} a verse boundary: shown as a range, with a raised verse number` });
  }
  if (options.gloss) {
    checks.push({ ok: false, text: "Publishing the glosses still needs HELPS Ministries’ permission (a credit line is added)" });
  }
  if (colours === "off") {
    checks.push({ ok: true, text: "Plain table (black text, no shading, horizontal rules only), ready for the publisher's house style" });
  }
  // Each letter with its entry's name (which may come from any of its colours) and colours.
  const byId = new Map(entries.map((e) => [e.id, e]));
  const lettered: Lettered[] = colours !== "off"
    ? letters.entries().map((l) => {
        const e = byId.get(`${l.scope}/${l.key}`);
        return e ? { ...l, label: e.label || l.label, members: e.members.map((m) => ({ kind: m.kind, hex: m.hex })) } : l;
      })
    : [];
  const named = (e: Lettered) => !!byId.get(`${e.scope}/${e.key}`)?.label;
  // The key holds the colours given a name; with none named, there is no key.
  const key = lettered.filter(named);
  const unnamed = lettered.length - key.length;
  if (unnamed) checks.push({ ok: false, text: `${unnamed} ${asLetters ? (unnamed === 1 ? "letter has" : "letters have") : unnamed === 1 ? "colour has" : "colours have"} no name, so ${unnamed === 1 ? "it stays" : "they stay"} out of the key` });
  if (!asLetters && colours !== "off") {
    checks.push({ ok: false, text: "Most journals print in black and white: try showing colours as letters" });
    if (colouredWords && options.wordBorders === "box" && !gdocs) {
      checks.push({ ok: false, text: "Google Docs drops word boxes (make the table for Google Docs)" });
    }
    if (recoloured) {
      checks.push({ ok: false, text: `${recoloured} outlined ${recoloured === 1 ? "word has" : "words have"} a text colour too: Google Docs underlines in the text's colour, so ${recoloured === 1 ? "its" : "their"} text takes the outline's colour` });
    }
  }
  checks.push({ ok: true, text: style === "sage" ? "References in Sage style (Ps. 1.1)" : "References in SBL style (Ps 1:1)" });

  const notes = [
    `Hebrew: Westminster Leningrad Codex, ${options.pointed ? "with vowel points" : "unpointed"}. Lines are lettered within each verse as divided here; a raised number marks where a verse begins mid-line.`,
    ...(options.gloss ? [GLOSS_CREDIT] : []),
    ...(options.credit ? [SELA_CREDIT] : []),
  ];

  return {
    caption: `Table ${number}. The structure of ${passageRef}${layerName ? ` (${layerName})` : ""}`,
    passageRef,
    // Google Docs has no word boxes: outlines are underlines there.
    options: gdocs ? { ...options, wordBorders: "underline" } : options,
    stanzas,
    notes,
    checks,
    lettered,
    key,
    asLetters,
    layerNote: options.layerNotes ? noteSource?.layer ?? [] : [],
  };
};

/** The key as one line of text: "Key: a Places; b Verbs" (letters) or "Key: Places (background); …". */
export const keyText = (model: ExportModel) =>
  model.key.length
    ? `Key: ${model.asLetters ? keyLine(model.key) : model.key.map((k) => `${k.label} (${COLOUR_KIND_NAMES[k.kind].toLowerCase()})`).join("; ")}.`
    : "";

/** Indent levels as em spaces (two a level), which no viewer collapses. */
export const indentText = (n: number | undefined) => (n ? "\u2003\u2003".repeat(n) : "");

/** Which columns the table has: Hebrew unless only the gloss is asked for. */
export const columnsOf = (o: ExportOptions) => ({ hebrew: o.hebrew || !o.gloss, gloss: o.gloss });

/** One table or several (one per layer). */
export const asList = (m: ExportModel | ExportModel[]): ExportModel[] => (Array.isArray(m) ? m : [m]);
