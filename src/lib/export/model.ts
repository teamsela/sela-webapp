import type { ColorData, PassageProps, WordProps } from "@/lib/data";
import { CLEAR_SWATCH, hasBorderColor } from "@/lib/colors";
import { applyVocalization } from "@/lib/vocalization";
import { RefPoint, RefStyle, bookAbbreviation, formatRange, formatVerses, letterLines } from "./references";

/*
  What an export contains, independent of the file it becomes: the passage's
  stanzas, strophes and lines as the study lays them out (one layer), each
  line with its reference, its Hebrew and its gloss, plus headings, credit
  lines and checks. Every output format (Word, clipboard, preview) is drawn
  from this one model, so they always agree.
*/

export type ExportOptions = {
  style: RefStyle;
  /**
    How the table looks. "journal": plain, for a publisher to restyle (black
    text, no shading, horizontal rules only). "handout": shaded headings,
    ruled cells, and the study's colours if chosen.
  */
  look: "journal" | "handout";
  /** A "Made with Sela." line under the table. */
  credit: boolean;
  /** Vowel points on the Hebrew (cantillation is always left out). */
  pointed: boolean;
  /** A gloss column (the Discovery Bible glosses Sela shows, with any edits the user made). */
  gloss: boolean;
  stanzaTitles: boolean;
  stropheTitles: boolean;
  /** A stanza with no title: "Stanza 2", or no heading. */
  untitledStanzas: "numbered" | "none";
  /** The study's colours: none, the strophes' fills and borders, or those and the words' too. */
  colours: "off" | "strophes" | "all";
  /** How a word's border colour shows: a box around the word (Word, LibreOffice, Pages) or an underline. */
  wordBorders: "box" | "underline";
};

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  style: "sbl",
  look: "journal",
  credit: false,
  pointed: false,
  gloss: true,
  stanzaTitles: true,
  stropheTitles: true,
  untitledStanzas: "numbered",
  colours: "off",
  wordBorders: "box",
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
export type TextPart = { text: string; verse?: string; glue?: boolean; color?: ExportColor };

export type ExportLine = { ref: string; crossesVerse: boolean; hebrew: TextPart[]; gloss: TextPart[] };
export type ExportStrophe = { heading: string; title: string; lines: ExportLine[]; color?: ExportColor };
export type ExportStanza = { heading: string; strophes: ExportStrophe[] };
export type Edges = { top?: boolean; left?: boolean; bottom?: boolean; right?: boolean };

/**
  Which outer edges of a strophe's block a cell sits on, so a strophe's
  border colour outlines its rows as Sela outlines the strophe. Row -1 is
  the heading row (one cell across).
*/
export const stropheOutline = (strophe: ExportStrophe) => {
  const first = strophe.heading ? -1 : 0;
  const last = strophe.lines.length - 1;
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
};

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
const partsOf = (
  words: WordProps[],
  text: (w: WordProps) => string,
  hebrew: boolean,
  color: (w: WordProps) => ExportColor | undefined
): TextPart[] => {
  const parts: TextPart[] = [];
  words.forEach((w, i) => {
    const t = text(w);
    const prev = words[i - 1];
    const newVerse = prev && (prev.verse !== w.verse || prev.chapter !== w.chapter);
    const verse = newVerse ? (prev.chapter !== w.chapter ? `${w.chapter}:${w.verse}` : String(w.verse)) : undefined;
    const c = color(w);
    const last = parts[parts.length - 1];
    if (last && !verse && !c && !last.color) {
      if (!t) return;
      last.text += (hebrew && last.text.endsWith(MAQAF)) || !last.text ? t : ` ${t}`;
      return;
    }
    if (!t && !verse) return;
    const glue = !!last && hebrew && last.text.endsWith(MAQAF);
    parts.push({ text: t, ...(verse ? { verse } : {}), ...(glue ? { glue } : {}), ...(c ? { color: c } : {}) });
  });
  return parts.filter((p) => p.text || p.verse);
};

export const buildExportModel = ({ passage, book, layerName, stropheTitle, wordColor, options }: ExportInput): ExportModel => {
  const { style } = options;
  // Colours belong to the handout look; a journal table is plain.
  const colours = options.look === "handout" ? options.colours : "off";
  const colorOfWord = (w: WordProps) =>
    colours === "all" ? exportColor(wordColor ? wordColor(w.wordId) : w.metadata?.color) : undefined;
  let colouredWords = 0;
  const lines = passage.stanzaProps.flatMap((z) => z.strophes.flatMap((s) => s.lines)).filter((l) => l.words.length > 0);
  const points = letterLines(lines.map((l) => ({
    first: { chapter: l.words[0].chapter, verse: l.words[0].verse },
    last: { chapter: l.words[l.words.length - 1].chapter, verse: l.words[l.words.length - 1].verse },
  })));
  const pointsOf = new Map(lines.map((l, i) => [l, points[i]]));

  const abbr = bookAbbreviation(book, style);
  const firstPoint = points[0]?.start;
  const lastPoint = points[points.length - 1]?.end;
  const bare = (p: RefPoint): RefPoint => ({ ...p, letter: "" });
  const passageRef = firstPoint && lastPoint ? `${abbr} ${formatRange(bare(firstPoint), bare(lastPoint), style)}` : abbr;

  const checks: ExportCheck[] = [{ ok: true, text: "Hebrew is Unicode text, right to left, in a real Word table" }];
  const merged: string[] = [];
  let crossing = 0;
  let stropheNumber = 0;

  const stanzas: ExportStanza[] = passage.stanzaProps.map((stanza, zi) => {
    const strophes: ExportStrophe[] = stanza.strophes
      .filter((s) => s.lines.some((l) => l.words.length > 0))
      .map((strophe) => {
        stropheNumber++;
        const title = stropheTitle(strophe.stropheId).trim();
        if (title.includes(" | ")) merged.push(title);
        const own = strophe.lines.filter((l) => l.words.length > 0);
        const exportLines: ExportLine[] = own.map((l) => {
          const p = pointsOf.get(l)!;
          const crossesVerse = p.start.verse !== p.end.verse || p.start.chapter !== p.end.chapter;
          if (crossesVerse) crossing++;
          return {
            ref: formatRange(p.start, p.end, style),
            crossesVerse,
            hebrew: partsOf(l.words, (w) => hebrewOf(w, options.pointed), true, colorOfWord),
            gloss: options.gloss ? partsOf(l.words, glossOf, false, colorOfWord) : [],
          };
        });
        const range = formatVerses(pointsOf.get(own[0])!.start, pointsOf.get(own[own.length - 1])!.end, style);
        const heading = options.stropheTitles ? `Strophe ${stropheNumber}${title ? `: ${title}` : ""} (${range})` : "";
        const color = colours === "off" ? undefined : exportColor(strophe.metadata?.color);
        colouredWords += own.reduce((n, l) => n + l.words.filter((w) => colorOfWord(w)).length, 0);
        return { heading, title, lines: exportLines, ...(color ? { color } : {}) };
      });
    const all = stanza.strophes.flatMap((s) => s.lines).filter((l) => l.words.length > 0);
    const title = (stanza.metadata?.title ?? "").trim();
    const named = title ? `Stanza ${zi + 1}: ${title}` : options.untitledStanzas === "numbered" ? `Stanza ${zi + 1}` : "";
    const range = all.length ? ` (${formatVerses(pointsOf.get(all[0])!.start, pointsOf.get(all[all.length - 1])!.end, style)})` : "";
    return { heading: options.stanzaTitles && named ? named + range : "", strophes };
  });

  if (options.stropheTitles && merged.length) {
    checks.push({ ok: false, text: `A strophe title looks merged (“${merged[0]}”): check it reads as you want` });
  }
  if (crossing) {
    checks.push({ ok: true, text: `${crossing} ${crossing === 1 ? "line crosses" : "lines cross"} a verse boundary: shown as a range, with a raised verse number` });
  }
  if (options.gloss) {
    checks.push({ ok: false, text: "Discovery Bible glosses: credit line added; reuse in publications is still to be confirmed with HELPS Ministries" });
  }
  if (options.look === "journal") {
    checks.push({ ok: true, text: "Plain table (black text, no shading, horizontal rules only), ready for the publisher's house style" });
  }
  if (colours !== "off") {
    checks.push({ ok: false, text: "Colours: most journals print in black and white, so check the table still reads without them" });
    if (colouredWords && options.wordBorders === "box") {
      checks.push({ ok: false, text: "Word boxes show in Word, LibreOffice and Pages; Google Docs drops them (fills and text colours stay)" });
    }
  }
  checks.push({ ok: true, text: style === "sage" ? "References in Sage style (Ps. 1.1)" : "References in SBL style (Ps 1:1)" });

  const notes = [
    `Hebrew: Westminster Leningrad Codex, ${options.pointed ? "with vowel points" : "unpointed"}. Lines are lettered within each verse as divided here; a raised number marks where a verse begins mid-line.`,
    ...(options.gloss ? [GLOSS_CREDIT] : []),
    ...(options.credit ? ["Made with Sela."] : []),
  ];

  return {
    caption: `Table 1. The structure of ${passageRef}${layerName ? ` (${layerName})` : ""}`,
    passageRef,
    options,
    stanzas,
    notes,
    checks,
  };
};
