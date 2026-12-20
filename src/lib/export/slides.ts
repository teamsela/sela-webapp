import type { KeyEntry, LabelKeyEntry, Shown, StudyView, ViewLayer, ViewStrophe, WordBox } from "./study";
import { GLOSS_CREDIT, SELA_CREDIT } from "./model";
import { formatRange } from "./references";
import { lettersText, type LetterStyle } from "./letters";

/*
  The study as a 16:9 deck. Layout is worked out here, in inches, as plain
  shapes (boxes and text), so the same layout drives the preview in the
  export window and the PowerPoint file: a title slide, one slide per strophe
  (or per stanza), and a notes slide per layer. Each word is its own box, so
  Hebrew never has to wrap or reorder inside a text box.
*/

export const SLIDE_W = 13.333;
export const SLIDE_H = 7.5;
const MARGIN = 0.6;

export type SlideOptions = {
  per: "strophe" | "stanza"; notes: "speaker" | "slide"; show: Shown; title: string; letterStyle?: LetterStyle;
  /** Word boxes of one width, with the study's indents (as Sela's uniform boxes). */
  uniform?: boolean;
  /** "Prepared with Sela." on the title slide. */
  credit?: boolean;
};

export type Font = "hebrew" | "serif" | "sans";
export type TextShape = {
  type: "text"; x: number; y: number; w: number; h: number;
  text: string; size: number; color: string; font: Font;
  bold?: boolean; italic?: boolean; align?: "left" | "center" | "right"; valign?: "top" | "middle" | "bottom"; rtl?: boolean;
};
/** `marks` (on boxes and words): the colours marking it, as "scope/key", for lighting them up in the preview. */
/** `first`: a strophe box's first word id (for labelling it from the preview). */
export type BoxShape = { type: "box"; x: number; y: number; w: number; h: number; fill?: string; line?: string; lineW?: number; radius?: number; marks?: string[]; first?: number };
/** One of the study's labels (A, B′ …): white on a dark pill. */
export type TagShape = { type: "tag"; x: number; y: number; w: number; h: number; text: string; size: number };
export type WordShape = {
  type: "word"; x: number; y: number; w: number; h: number;
  hebrew?: string; gloss?: string; hebSize: number; glossSize: number; fill?: string; line?: string; lineW: number; color: string; verse?: number;
  /** Colour letters, after the gloss (or the Hebrew, when there is no gloss). */
  letters?: string; letterStyle?: LetterStyle;
  marks?: string[];
  /** The word's id (for labelling it from the preview). */
  id?: number;
};
export type Shape = TextShape | BoxShape | WordShape | TagShape;
/** `scale` is how far a strophe slide's words were shrunk to fit (1 = full size). */
/** `layer`: the layer a strophe slide shows (for labelling from the preview). */
export type SlideSpec = { label: string; shapes: Shape[]; speakerNotes: string; scale?: number; layer?: number };

// Hebrew points and accents take no width of their own.
const MARKS = /[\u0591-\u05AF\u05B0-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g;
const hebrewWidth = (s: string, pt: number) => (s.replace(MARKS, "").length * pt * 0.6) / 72;
const latinWidth = (s: string, pt: number) => (s.length * pt * 0.5) / 72;

/*
  Text that must stay inside its box: viewers don't agree on shrinking text to
  fit (the export preview and most viewers clip it, PowerPoint only shrinks on
  edit), so the size is worked out here. The largest size from \`max\` down to
  \`min\` whose lines fit the box; failing that, the text cut short with "…" at
  \`min\`. Widths are estimated per character (bold sans runs wide), with room
  left for line breaks falling between words.
*/
const CHAR = { sans: 0.5, sansBold: 0.58, serif: 0.45, serifItalic: 0.45 } as const;
export const fitText = (text: string, w: number, h: number, max: number, min: number, perChar: number): { text: string; size: number } => {
  const usable = w * 0.9;
  for (let size = max; size >= min; size -= 0.5) {
    const lines = Math.max(1, Math.ceil((text.length * size * perChar) / 72 / usable));
    if ((lines * size * 1.2) / 72 <= h) return { text, size };
  }
  const lines = Math.max(1, Math.floor((h * 72) / (min * 1.2)));
  const chars = Math.max(1, Math.floor((lines * usable * 72) / (min * perChar)) - 1);
  return { text: text.length > chars ? `${text.slice(0, chars).trimEnd()}…` : text, size: min };
};
/** A heading's text shape, sized by fitText. */
const heading = (shape: Omit<TextShape, "type" | "size">, max: number, min: number): TextShape => {
  const perChar = shape.font === "sans" ? (shape.bold ? CHAR.sansBold : CHAR.sans) : CHAR.serif;
  const fit = fitText(shape.text, shape.w, shape.h, max, min, perChar);
  return { type: "text", ...shape, text: fit.text, size: fit.size };
};

type Placed = { shapes: Shape[]; height: number };

/** A tag's shape for labels at a size (pt), its top-left at x, y. */
const tagShape = (tags: string[], x: number, y: number, size: number): TagShape => {
  const text = tags.join(" · ");
  return { type: "tag", x, y, w: latinWidth(text, size * 1.2) + 0.12, h: (size * 1.4) / 72, text, size };
};

/** A strophe's lines as word boxes, right to left, wrapping inside `width`; scale 1 = 28 pt Hebrew. */
/** A word box's natural width at a scale, in inches. */
const naturalWidth = (w: WordBox, scale: number, show: Shown, ls: LetterStyle) => {
  const heb = 28 * scale, gl = 13 * scale, pad = 0.13 * scale;
  const lt = w.letters?.length ? latinWidth(lettersText(w.letters, ls), gl * (ls === "paren" ? 0.85 : 0.7)) + 0.04 : 0;
  return Math.max(show !== "gloss" ? hebrewWidth(w.hebrew, heb) + (show === "hebrew" ? lt : 0) : 0, show !== "hebrew" ? latinWidth(w.gloss, gl) + lt : 0) + pad * 2;
};

/** `uw`: with uniform boxes, every box's width at scale 1 (0 for natural widths). */
const layoutLines = (s: ViewStrophe, x: number, y: number, width: number, scale: number, show: Shown, ls: LetterStyle, uw = 0): Placed => {
  const heb = 28 * scale, gl = 13 * scale;
  const pad = 0.13 * scale, gap = 0.1 * scale, lineGap = 0.16 * scale;
  const hH = show !== "gloss" ? (heb * 1.3) / 72 : 0;
  const gH = show !== "hebrew" ? (gl * 1.3) / 72 : 0;
  const boxH = hH + gH + pad * 1.2;
  const refW = Math.max(0.55, 0.7 * scale);
  const shapes: Shape[] = [];
  let cy = y;
  const tagSize = Math.max(8, 10 * scale);
  s.lines.forEach((ln) => {
    // A line's label sits under its reference.
    const lt = ln.tags?.length ? tagShape(ln.tags, x, cy + boxH / 2 + 0.02, tagSize) : null;
    shapes.push({ type: "text", x, y: cy, w: refW, h: lt ? boxH / 2 : boxH, text: ln.ref, size: Math.max(9, 11 * scale), color: "64748B", font: "sans", valign: lt ? "bottom" : "middle" });
    if (lt) shapes.push(lt);
    let right = x + width;
    const left = x + refW;
    ln.words.forEach((w) => {
      const ww = uw ? uw * scale : naturalWidth(w, scale, show, ls);
      // An indent: empty box widths before the word (to its right), as in Sela.
      if (uw && w.indent) right -= (ww + gap) * w.indent;
      if (right - ww < left && right < x + width) {
        right = x + width;
        cy += boxH + gap;
      }
      shapes.push(wordShape(w, right - ww, cy, ww, boxH, heb, gl, show, scale, ls));
      // A label ending at this word: on the box's top-left corner (where the word ends, right to left).
      if (w.tags?.length) shapes.push(tagShape(w.tags, right - ww - 0.05, cy - (tagSize * 0.8) / 72, tagSize));
      right -= ww + gap;
    });
    cy += boxH + lineGap;
  });
  return { shapes, height: cy - y - lineGap };
};

const wordShape = (w: WordBox, x: number, y: number, ww: number, h: number, heb: number, gl: number, show: Shown, scale: number, ls: LetterStyle): WordShape => ({
  type: "word", x, y, w: ww, h,
  ...(show !== "gloss" ? { hebrew: w.hebrew } : {}),
  ...(show !== "hebrew" ? { gloss: w.gloss } : {}),
  hebSize: heb, glossSize: gl,
  ...(w.fill ? { fill: w.fill.slice(1) } : {}),
  line: (w.border ?? "#CBD5E1").slice(1),
  lineW: w.border ? 2 * scale : 0.75,
  color: w.text.slice(1),
  ...(w.verse !== undefined ? { verse: w.verse } : {}),
  ...(w.letters?.length ? { letters: lettersText(w.letters, ls), letterStyle: ls } : {}),
  ...(w.marks?.length ? { marks: w.marks } : {}),
  id: w.id,
});

const keyShapes = (key: KeyEntry[], y: number, labels: LabelKeyEntry[] = []): Shape[] => {
  const shapes: Shape[] = [];
  let x = MARGIN;
  labels.forEach((l) => {
    const t = tagShape([l.text], x, y + 0.03, 11);
    const labelW = latinWidth(l.note, 12) + 0.15;
    shapes.push(t, { type: "text", x: x + t.w + 0.08, y, w: labelW, h: 0.28, text: l.note, size: 12, color: "334155", font: "sans", valign: "middle" });
    x += t.w + 0.08 + labelW + 0.25;
  });
  key.forEach((k) => {
    const labelW = latinWidth(k.label, 12) + 0.15;
    if (k.letter) shapes.push({ type: "text", x, y, w: 0.35, h: 0.28, text: k.letter, size: 13, bold: true, color: "1C2434", font: "sans", valign: "middle", align: "center" });
    else {
      // A combined entry shows a sample of each of its colours.
      (k.members ?? [k]).forEach((m, i) => {
        const mx = x + i * 0.38;
        if (m.kind === "text") shapes.push({ type: "text", x: mx, y, w: 0.35, h: 0.28, text: "Aa", size: 12, bold: true, color: m.hex.slice(1), font: "sans", valign: "middle" });
        else shapes.push({ type: "box", x: mx, y: y + 0.05, w: 0.3, h: 0.18, radius: 0.03, ...(m.kind === "border" || m.kind === "sborder" ? { line: m.hex.slice(1), lineW: 2 } : { fill: m.hex.slice(1), line: "94A3B8", lineW: 0.75 }) });
      });
    }
    const sw = k.letter ? 0.38 : 0.38 * (k.members?.length ?? 1);
    shapes.push({ type: "text", x: x + sw, y, w: labelW, h: 0.28, text: k.label, size: 12, color: "334155", font: "sans", valign: "middle" });
    x += sw + labelW + 0.25;
  });
  return shapes;
};

const keyFor = (L: ViewLayer, strophes: ViewStrophe[]): KeyEntry[] => {
  // only the entries these strophes use (by the legend entries marking them)
  const used = new Set<string>();
  strophes.forEach((s) => {
    s.marks?.forEach((m) => used.add(m));
    s.lines.forEach((l) => l.words.forEach((w) => w.marks?.forEach((m) => used.add(m))));
  });
  return L.key.filter((k) => used.has(k.key));
};

/** The labels with a note that these strophes (and their stanza's tags) show, for the key. */
const labelKeyFor = (L: ViewLayer, strophes: ViewStrophe[], extra: string[] = []): LabelKeyEntry[] => {
  const shown = new Set(extra);
  strophes.forEach((s) => {
    s.tags?.forEach((t) => shown.add(t));
    s.lines.forEach((l) => {
      l.tags?.forEach((t) => shown.add(t));
      l.words.forEach((w) => w.tags?.forEach((t) => shown.add(t)));
    });
  });
  return (L.labelKey ?? []).filter((k) => shown.has(k.text));
};

/** Smallest scale before a strophe goes on to another slide (about 20 pt Hebrew, 9 pt gloss). */
const MIN_SCALE = 0.7;

/** Strophes stacked in a box each, at one scale. */
const layoutAt = (strophes: ViewStrophe[], top: number, scale: number, show: Shown, withTitles: boolean, ls: LetterStyle = "sup", uw = 0) => {
  const width = SLIDE_W - MARGIN * 2;
  const shapes: Shape[] = [];
  let y = top;
  strophes.forEach((s, i) => {
    const inner = 0.22 * Math.max(scale, 0.6);
    const titleH = withTitles && s.title ? 0.32 * Math.max(scale, 0.7) : 0;
    // A strophe's colour letters: after its title, or on their own above its lines.
    const tag = s.letters?.length ? lettersText(s.letters, "paren") : "";
    // The strophe's own labels: first on its title row (or on a row of their own).
    const sTag = s.tags?.length ? tagShape(s.tags, MARGIN + inner, y + inner * 0.6 + 0.02, Math.max(9, 11 * Math.max(scale, 0.7))) : null;
    const tagH = (tag || sTag) && !titleH ? 0.26 * Math.max(scale, 0.7) : 0;
    const shift = sTag ? sTag.w + 0.08 : 0;
    const body = layoutLines(s, MARGIN + inner, y + inner + titleH + tagH, width - inner * 2, scale, show, ls, uw);
    const h = body.height + inner * 2 + titleH + tagH;
    shapes.push({ type: "box", x: MARGIN, y, w: width, h, radius: 0.12, ...(s.fill ? { fill: s.fill.slice(1) } : { fill: "FFFFFF" }), line: (s.border ?? "#CBD5E1").slice(1), lineW: s.border ? 2.25 : 1, ...(s.marks?.length ? { marks: s.marks } : {}), first: s.lines[0]?.words[0]?.id });
    if (sTag) shapes.push(sTag);
    if (titleH) shapes.push(heading({ x: MARGIN + inner + shift, y: y + inner * 0.6, w: width - inner * 2 - shift, h: titleH, text: tag ? `${s.title} ${tag}` : s.title, italic: true, color: "334155", font: "serif" }, 15 * Math.max(scale, 0.7), 9));
    else if (tagH && tag) shapes.push({ type: "text", x: MARGIN + inner + shift, y: y + inner * 0.6, w: 2, h: tagH, text: tag, size: 12 * Math.max(scale, 0.7), bold: true, color: "1C2434", font: "sans" });
    shapes.push(...body.shapes);
    y += h + (i < strophes.length - 1 ? 0.18 : 0);
  });
  return { shapes, bottom: y };
};

/** The largest scale (from `start` down) at which the strophes fit between `top` and `bottom`. */
const fitStrophes = (strophes: ViewStrophe[], top: number, bottom: number, start: number, show: Shown, withTitles: boolean, ls: LetterStyle, uw = 0): { shapes: Shape[]; bottom: number; scale: number } => {
  for (let scale = start; ; scale *= 0.94) {
    const laid = layoutAt(strophes, top, scale, show, withTitles, ls, uw);
    if (laid.bottom <= bottom || scale < 0.3) return { ...laid, scale };
  }
};

const noteLines = (text: string, size: number, width: number) => Math.max(1, Math.ceil(latinWidth(text, size) / width));

export const buildSlides = (view: StudyView, o: SlideOptions): SlideSpec[] => {
  const ls = o.letterStyle ?? "sup";
  const slides: SlideSpec[] = [];
  const first = view.layers[0]?.stanzas[0]?.strophes[0]?.lines[0];
  slides.push({
    label: "Title",
    speakerNotes: "",
    shapes: [
      ...(first && o.show !== "gloss"
        ? [{ type: "text", x: MARGIN, y: 2.0, w: SLIDE_W - MARGIN * 2, h: 0.9, text: first.words.map((w) => w.hebrew).join(" "), size: 36, color: "1C2434", font: "hebrew", align: "left", rtl: true } as TextShape]
        : []),
      heading({ x: MARGIN, y: 3.0, w: SLIDE_W - MARGIN * 2, h: 1.0, text: o.title, bold: true, color: "1C2434", font: "sans" }, 40, 20),
      heading({ x: MARGIN, y: 4.05, w: SLIDE_W - MARGIN * 2, h: 0.5, text: `${view.passage} · ${view.layers.map((l) => l.name).join(" and ")}`, color: "64748B", font: "sans" }, 18, 11),
      ...(o.show !== "hebrew" ? [{ type: "text", x: MARGIN, y: SLIDE_H - 0.55, w: SLIDE_W - MARGIN * 2 - 2.6, h: 0.3, text: GLOSS_CREDIT, size: 10, color: "94A3B8", font: "sans" } as TextShape] : []),
      ...(o.credit ? [{ type: "text", x: SLIDE_W - MARGIN - 2.5, y: SLIDE_H - 0.55, w: 2.5, h: 0.3, text: SELA_CREDIT, size: 10, color: "94A3B8", font: "sans", align: "right" } as TextShape] : []),
    ],
  });

  view.layers.forEach((L) => {
    // Uniform boxes: one width for the whole layer, its widest word's, as Sela sizes boxes alike.
    const uw = o.uniform
      ? Math.max(0, ...L.stanzas.flatMap((z) => z.strophes.flatMap((s) => s.lines.flatMap((l) => l.words.map((w) => naturalWidth(w, 1, o.show, ls))))))
      : 0;
    // `tags`: the stanza's labels, on its slide (or its first strophe's).
    const groups: { title: string; strophes: ViewStrophe[]; range: string; tags?: string[] }[] =
      o.per === "stanza"
        ? L.stanzas.map((z) => ({ title: z.title || `Stanza ${z.no}`, strophes: z.strophes, range: formatRange(z.strophes[0].from, z.strophes[z.strophes.length - 1].to, "sbl"), tags: z.tags }))
        : L.stanzas.flatMap((z) => z.strophes.map((s, i) => ({ title: s.title ? s.title : s.range, strophes: [s], range: s.range, ...(i === 0 ? { tags: z.tags } : {}) })));
    groups.forEach((g) => {
      const withTitles = o.per === "stanza";
      const top = 1.35;
      const noteOf = (parts: ViewStrophe[]) => parts.flatMap((s) => s.note);
      const reserve = (parts: ViewStrophe[]) => {
        const noteText = noteOf(parts).join(" ");
        const noteH = o.notes === "slide" && noteText ? noteLines(noteText, 16, SLIDE_W - MARGIN * 2) * 0.32 + 0.15 : 0;
        const keyH = keyFor(L, parts).length || labelKeyFor(L, parts, g.tags).length ? 0.4 : 0;
        return SLIDE_H - MARGIN - keyH - noteH;
      };
      const fits = (parts: ViewStrophe[]) => layoutAt(parts, top, MIN_SCALE, o.show, withTitles, ls, uw).bottom <= reserve(parts);

      // A strophe too long for one slide at a readable size goes on over
      // several, by whole lines; its note stays with the first part.
      const units: ViewStrophe[] = g.strophes.flatMap((s) => {
        if (fits([s]) || s.lines.length < 2) return [s];
        const parts: ViewStrophe[] = [];
        let cur: ViewStrophe = { ...s, lines: [] };
        s.lines.forEach((line) => {
          const next = { ...cur, lines: [...cur.lines, line] };
          if (cur.lines.length && !fits([next])) {
            parts.push(cur);
            cur = { ...s, title: s.title ? `${s.title} (cont.)` : "", note: [], lines: [line] };
          } else cur = next;
        });
        parts.push(cur);
        // Even the parts out (7 + 3 lines reads worse than 5 + 5) when they still fit.
        const per = Math.ceil(s.lines.length / parts.length);
        const even = parts.map((p, i) => ({ ...p, lines: s.lines.slice(i * per, (i + 1) * per) })).filter((p) => p.lines.length);
        return even.length === parts.length && even.every((p) => fits([p])) ? even : parts;
      });

      // Slides: one per strophe (or part); per stanza, as many strophes as fit.
      const pages: ViewStrophe[][] = [];
      units.forEach((u) => {
        const last = pages[pages.length - 1];
        if (o.per === "stanza" && last && fits([...last, u])) last.push(u);
        else pages.push([u]);
      });

      pages.forEach((parts, pi) => {
        const notes = noteOf(parts);
        const noteText = notes.join(" ");
        const onSlide = o.notes === "slide" && noteText;
        const key = keyFor(L, parts);
        const labelKey = labelKeyFor(L, parts, pi === 0 ? g.tags : []);
        const zTag = pi === 0 && g.tags?.length ? tagShape(g.tags, MARGIN, 0.45 + 0.2, 13) : null;
        const bottom = reserve(parts);
        const fitted = fitStrophes(parts, top, bottom, o.per === "stanza" ? 0.8 : 1, o.show, withTitles, ls, uw);
        const lines = parts.flatMap((s) => s.lines);
        const range = formatRange(lines[0].from, lines[lines.length - 1].to, "sbl");
        const base = o.per === "stanza" ? g.title : g.title.replace(/ \(.*\)$/, "");
        const of = pages.length > 1 ? ` (${pi + 1} of ${pages.length})` : "";
        const shapes: Shape[] = [
          ...(zTag ? [zTag] : []),
          heading({ x: MARGIN + (zTag ? zTag.w + 0.12 : 0), y: 0.45, w: SLIDE_W - MARGIN * 2 - 3.4 - (zTag ? zTag.w + 0.12 : 0), h: 0.65, text: base + of, bold: true, color: "1C2434", font: "sans", valign: "middle" }, 28, 14),
          heading({ x: SLIDE_W - MARGIN - 3.2, y: 0.45, w: 3.2, h: 0.65, text: `${L.name} · ${range}`, color: "64748B", font: "sans", align: "right", valign: "middle" }, 13, 9),
          ...fitted.shapes,
        ];
        if (onSlide) shapes.push({ type: "text", x: MARGIN, y: fitted.bottom + 0.15, w: SLIDE_W - MARGIN * 2, h: Math.max(0.3, bottom - fitted.bottom + (SLIDE_H - MARGIN - (key.length || labelKey.length ? 0.4 : 0) - bottom) - 0.15), text: noteText, size: 16, color: "334155", font: "serif" });
        if (key.length || labelKey.length) shapes.push(...keyShapes(key, SLIDE_H - MARGIN - 0.3, labelKey));
        slides.push({ label: base + of, shapes, speakerNotes: o.notes === "speaker" ? notes.join("\n\n") : "", scale: fitted.scale, layer: L.id });
      });
    });
    if (L.note.length) {
      slides.push({
        label: `${L.name}: notes`,
        speakerNotes: "",
        shapes: [
          heading({ x: MARGIN, y: 0.45, w: SLIDE_W - MARGIN * 2, h: 0.65, text: `${L.name}: notes`, bold: true, color: "1C2434", font: "sans", valign: "middle" }, 28, 14),
          { type: "text", x: MARGIN, y: 1.35, w: SLIDE_W - MARGIN * 2, h: SLIDE_H - 1.35 - MARGIN, text: L.note.join("\n"), size: 20, color: "1C2434", font: "serif" },
        ],
      });
    }
  });
  return slides;
};

/**
  The Hebrew font the deck names. PowerPoint, Keynote and Google Slides
  don't use fonts carried in a .pptx: SBL Hebrew shows only where it is
  installed (Keynote and PowerPoint, once downloaded from the SBL), and
  Google Slides offers only Google Fonts, so Noto Serif Hebrew (a Google
  Font with every vowel point and accent) is the choice for Google Slides.
  The preview and the slides PDF use the same font from Sela's own copy.
*/
export type HebrewFont = "sbl" | "noto";
export const HEBREW_FONTS: Record<HebrewFont, { name: string; css: string; file: string; format: string; local: string[] }> = {
  sbl: { name: "SBL Hebrew", css: "'Sela SBL Hebrew','SBL Hebrew','Times New Roman',serif", file: "/fonts/SBL_BLit.ttf", format: "truetype", local: ["SBL Hebrew", "SBLHebrew", "SBL BibLit"] },
  noto: { name: "Noto Serif Hebrew", css: "'Sela Noto Serif Hebrew','Noto Serif Hebrew','Times New Roman',serif", file: "/fonts/NotoSerifHebrew-Regular.woff2", format: "woff2", local: ["Noto Serif Hebrew", "NotoSerifHebrew-Regular"] },
};
/** The @font-face for a Hebrew font, from Sela's own copy at `origin` (installed copies first). */
export const hebrewFontFace = (f: HebrewFont, origin: string) => {
  const h = HEBREW_FONTS[f];
  return `@font-face{font-family:'Sela ${h.name}';src:${h.local.map((l) => `local('${l}')`).join(",")},url('${origin}${h.file}') format('${h.format}');unicode-range:U+0590-05FF,U+FB1D-FB4F;}`;
};
/** Where to get SBL Hebrew (free for non-commercial use). */
export const SBL_HEBREW_URL = "https://sbl-site.org/educational/BiblicalFonts_SBLHebrew.aspx";


/** The deck as a PowerPoint file. */
export const slidesToPptx = async (slides: SlideSpec[], title: string, output: "blob" | "nodebuffer" = "blob", hebrewFont: HebrewFont = "sbl") => {
  const FACE: Record<Font, string> = { hebrew: HEBREW_FONTS[hebrewFont].name, serif: "Times New Roman", sans: "Arial" };
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE"; // 13.333 x 7.5 in
  pptx.title = title;
  pptx.company = "Made with Sela";
  slides.forEach((spec) => {
    const slide = pptx.addSlide();
    slide.background = { color: "FFFFFF" };
    spec.shapes.forEach((s) => {
      if (s.type === "box") {
        slide.addShape(s.radius ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, {
          x: s.x, y: s.y, w: s.w, h: s.h,
          ...(s.radius ? { rectRadius: s.radius } : {}),
          fill: s.fill ? { color: s.fill } : { type: "none" },
          line: s.line ? { color: s.line, width: s.lineW ?? 1 } : { type: "none" },
        });
      } else if (s.type === "tag") {
        slide.addText(s.text, {
          shape: pptx.ShapeType.roundRect, rectRadius: s.h / 2,
          x: s.x, y: s.y, w: s.w, h: s.h, margin: 0, align: "center", valign: "middle",
          fontFace: FACE.sans, fontSize: s.size, bold: true, color: "FFFFFF", fill: { color: "1C2434" }, line: { type: "none" },
        });
      } else if (s.type === "text") {
        slide.addText(s.text, {
          x: s.x, y: s.y, w: s.w, h: s.h, margin: 0,
          fontFace: FACE[s.font], fontSize: s.size, color: s.color, bold: s.bold, italic: s.italic,
          align: s.align ?? "left", valign: s.valign ?? "top", fit: "shrink",
          ...(s.rtl ? { rtlMode: true, lang: "he-IL" } : {}),
        });
      } else {
        const runs: { text: string; options: Record<string, unknown> }[] = [];
        // Colour letters: raised, lowered or in brackets, held left to right (LRE … PDF).
        const letterRun = () => ({
          text: `${s.letterStyle === "paren" ? "\u00a0" : ""}\u202a${s.letters}\u202c`,
          options: { fontFace: FACE.sans, fontSize: s.glossSize * (s.letterStyle === "paren" ? 0.85 : 1), color: "1C2434", bold: true, superscript: s.letterStyle === "sup", subscript: s.letterStyle === "sub" },
        });
        if (s.hebrew !== undefined) {
          runs.push({ text: s.hebrew, options: { fontFace: FACE.hebrew, fontSize: s.hebSize, color: s.color, rtlMode: true, lang: "he-IL", breakLine: s.gloss !== undefined && !(s.letters && s.gloss === undefined) } });
          if (s.letters && s.gloss === undefined) runs.push(letterRun());
        }
        if (s.gloss !== undefined) runs.push({ text: s.gloss, options: { fontFace: FACE.serif, fontSize: s.glossSize, color: s.color } });
        if (s.letters && s.gloss !== undefined) runs.push(letterRun());
        slide.addText(runs as never, {
          shape: pptx.ShapeType.roundRect, rectRadius: 0.06,
          x: s.x, y: s.y, w: s.w, h: s.h, margin: 0, align: "center", valign: "middle",
          fill: s.fill ? { color: s.fill } : { color: "FFFFFF" },
          line: s.line ? { color: s.line, width: s.lineW } : { type: "none" },
        });
        if (s.verse !== undefined)
          slide.addText(String(s.verse), { x: s.x + s.w - 0.22, y: s.y - 0.12, w: 0.22, h: 0.18, margin: 0, fontFace: FACE.sans, fontSize: Math.max(7, s.glossSize * 0.7), color: "64748B", align: "right" });
      }
    });
    if (spec.speakerNotes) slide.addNotes(spec.speakerNotes);
  });
  return uniqueShapeIds((await pptx.write({ outputType: "arraybuffer" })) as ArrayBuffer, output);
};

/**
  Gives every shape in the deck an id and name of its own. The file format
  only asks for ids unique within a slide, and the slides library numbers
  each slide from 1, but some viewers (iOS's preview among them) mix up
  shapes that share an id across slides and draw one slide's boxes on
  another.
*/
export const uniqueShapeIds = async (file: ArrayBuffer | Uint8Array, output: "blob" | "nodebuffer" = "blob") => {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(file);
  await Promise.all(
    Object.keys(zip.files)
      .map((path) => [path, /^ppt\/slides\/slide(\d+)\.xml$/.exec(path)] as const)
      .filter((x): x is readonly [string, RegExpExecArray] => !!x[1])
      .map(async ([path, m]) => {
        const n = Number(m[1]);
        const xml = await zip.file(path)!.async("string");
        zip.file(path, xml.replace(/<p:cNvPr id="(\d+)" name="([^"]*)"/g, (_, id: string, name: string) => `<p:cNvPr id="${n * 1000 + Number(id)}" name="Slide ${n} ${name}"`));
      })
  );
  return zip.generateAsync({ type: output, mimeType: PPTX_MIME, compression: "DEFLATE" }) as Promise<Blob | Buffer>;
};

export const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

const CSS_FONT: Record<Font, string> = {
  hebrew: HEBREW_FONTS.sbl.css,
  serif: "'Times New Roman',Georgia,serif",
  sans: "Arial,Helvetica,sans-serif",
};

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const at = (s: Shape) => `position:absolute;left:${s.x}in;top:${s.y}in;width:${s.w}in;height:${s.h}in;`;

/** A word's colour letters, in the PDF of the slides. */
const letterHtml = (s: WordShape) =>
  s.letters
    ? `<span dir="ltr" style="unicode-bidi:isolate;font:700 ${s.glossSize * (s.letterStyle === "paren" ? 0.85 : 0.7)}pt Arial,sans-serif;color:#1C2434;margin-left:1pt;${s.letterStyle === "sup" ? "vertical-align:super;" : s.letterStyle === "sub" ? "vertical-align:sub;" : ""}">${escHtml(s.letters)}</span>`
    : "";

const shapeHtml = (s: Shape, hebrewCss: string = CSS_FONT.hebrew): string => {
  if (s.type === "box")
    return `<div style="${at(s)}background:${s.fill ? `#${s.fill}` : "transparent"};${s.line ? `border:${s.lineW ?? 1}pt solid #${s.line};` : ""}${s.radius ? `border-radius:${s.radius}in;` : ""}"></div>`;
  if (s.type === "tag")
    return `<div style="${at(s)}background:#1C2434;color:#fff;border-radius:${s.h / 2}in;display:flex;align-items:center;justify-content:center;font:700 ${s.size}pt Arial,sans-serif;white-space:nowrap">${escHtml(s.text)}</div>`;
  if (s.type === "text") {
    const justify = s.valign === "middle" ? "safe center" : s.valign === "bottom" ? "safe flex-end" : "flex-start";
    return `<div${s.rtl ? ' dir="rtl" lang="he"' : ""} style="${at(s)}display:flex;flex-direction:column;justify-content:${justify};overflow:hidden;white-space:pre-line;line-height:1.2;` +
      `font-family:${s.font === "hebrew" ? hebrewCss : CSS_FONT[s.font]};font-size:${s.size}pt;color:#${s.color};${s.bold ? "font-weight:700;" : ""}${s.italic ? "font-style:italic;" : ""}text-align:${s.align ?? (s.rtl ? "right" : "left")}">${escHtml(s.text)}</div>`;
  }
  return `<div style="${at(s)}background:${s.fill ? `#${s.fill}` : "#FFFFFF"};${s.line ? `border:${s.lineW}pt solid #${s.line};` : ""}border-radius:0.06in;color:#${s.color};` +
    `display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.2">` +
    (s.verse !== undefined ? `<span style="position:absolute;right:0.03in;top:-0.13in;font:${Math.max(7, s.glossSize * 0.7)}pt Arial,sans-serif;color:#64748B">${s.verse}</span>` : "") +
    (s.hebrew !== undefined ? `<span dir="rtl" lang="he" style="font-family:${hebrewCss};font-size:${s.hebSize}pt;white-space:nowrap">${escHtml(s.hebrew)}${s.gloss === undefined ? letterHtml(s) : ""}</span>` : "") +
    (s.gloss !== undefined ? `<span style="font-family:${CSS_FONT.serif};font-size:${s.glossSize}pt;white-space:nowrap">${escHtml(s.gloss)}${letterHtml(s)}</span>` : "") +
    `</div>`;
};

/**
  The deck as a printable page, one slide a page at 13.333 × 7.5 in, for
  "Save as PDF": a copy that looks the same in every viewer (the text can't
  be edited as slides, and speaker notes are left out).
*/
export const slidesToHtml = (slides: SlideSpec[], title: string, fontOrigin?: string, hebrewFont: HebrewFont = "sbl"): string => {
  const font = fontOrigin ? hebrewFontFace(hebrewFont, fontOrigin) : "";
  const hebrewCss = HEBREW_FONTS[hebrewFont].css;
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escHtml(title)}</title><style>${font}` +
    `@page{size:${SLIDE_W}in ${SLIDE_H}in;margin:0}*{box-sizing:border-box}html,body{margin:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
    `.slide{position:relative;width:${SLIDE_W}in;height:${SLIDE_H}in;overflow:hidden;break-after:page;background:#fff}.slide:last-child{break-after:auto}` +
    `@media screen{html{background:#E2E8F0}.slide{margin:16px auto;box-shadow:0 4px 16px rgba(15,23,42,.15)}}` +
    `</style></head><body>` +
    slides.map((s) => `<section class="slide">${s.shapes.map((sh) => shapeHtml(sh, hebrewCss)).join("")}</section>`).join("") +
    `</body></html>`
  );
};
