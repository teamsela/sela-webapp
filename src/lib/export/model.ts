import type { PassageProps, WordProps } from "@/lib/data";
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
  /** Vowel points on the Hebrew (cantillation is always left out). */
  pointed: boolean;
  /** A gloss column (the Discovery Bible glosses Sela shows, with any edits the user made). */
  gloss: boolean;
  stanzaTitles: boolean;
  stropheTitles: boolean;
  /** A stanza with no title: "Stanza 2", or no heading. */
  untitledStanzas: "numbered" | "none";
};

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  style: "sbl",
  pointed: false,
  gloss: true,
  stanzaTitles: true,
  stropheTitles: true,
  untitledStanzas: "numbered",
};

/** A run of a line's text; `verse` marks a verse that begins here, mid-line (shown raised). */
export type TextPart = { text: string; verse?: string };

export type ExportLine = { ref: string; crossesVerse: boolean; hebrew: TextPart[]; gloss: TextPart[] };
export type ExportStrophe = { heading: string; title: string; lines: ExportLine[] };
export type ExportStanza = { heading: string; strophes: ExportStrophe[] };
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
  options: ExportOptions;
};

export const GLOSS_CREDIT = "English glosses: Discovery Bible, ©2023 HELPS Ministries Inc. Used by permission.";

const MAQAF = "־";

const hebrewOf = (w: WordProps, pointed: boolean) =>
  applyVocalization(w.wlcWord || w.wordInformation?.hebrew || "", pointed ? "niqqud" : "consonants").trim();

const glossOf = (w: WordProps) => (w.metadata?.glossOverride ?? w.gloss ?? "").trim();

/** A line's words as text runs, split where a new verse begins (Hebrew words joined by maqaf keep no space). */
const partsOf = (words: WordProps[], text: (w: WordProps) => string, hebrew: boolean): TextPart[] => {
  const parts: TextPart[] = [];
  words.forEach((w, i) => {
    const t = text(w);
    const prev = words[i - 1];
    const newVerse = prev && (prev.verse !== w.verse || prev.chapter !== w.chapter);
    if (!prev || newVerse) {
      parts.push({ text: t, ...(newVerse ? { verse: prev.chapter !== w.chapter ? `${w.chapter}:${w.verse}` : String(w.verse) } : {}) });
      return;
    }
    const last = parts[parts.length - 1];
    if (!t) return;
    last.text += (hebrew && last.text.endsWith(MAQAF)) || !last.text ? t : ` ${t}`;
  });
  return parts.filter((p) => p.text || p.verse);
};

export const buildExportModel = ({ passage, book, layerName, stropheTitle, options }: ExportInput): ExportModel => {
  const { style } = options;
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
            hebrew: partsOf(l.words, (w) => hebrewOf(w, options.pointed), true),
            gloss: options.gloss ? partsOf(l.words, glossOf, false) : [],
          };
        });
        const range = formatVerses(pointsOf.get(own[0])!.start, pointsOf.get(own[own.length - 1])!.end, style);
        const heading = options.stropheTitles ? `Strophe ${stropheNumber}${title ? `: ${title}` : ""} (${range})` : "";
        return { heading, title, lines: exportLines };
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
  checks.push({ ok: true, text: style === "sage" ? "References in Sage style (Ps. 1.1)" : "References in SBL style (Ps 1:1)" });

  const notes = [
    `Hebrew: Westminster Leningrad Codex, ${options.pointed ? "with vowel points" : "unpointed"}. Lines are lettered within each verse as divided here; a raised number marks where a verse begins mid-line.`,
    ...(options.gloss ? [GLOSS_CREDIT] : []),
    "Made with Sela.",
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
