import type { KeyEntry, LabelKeyEntry, Shown, StudyView, ViewLayer, ViewStrophe, WordBox } from "./study";
import { lettersText, type LetterStyle } from "./letters";
import { SELA_CREDIT } from "./model";

/*
  A figure for a paper or book: the study laid out as one picture, as a
  vector SVG (for Illustrator, Inkscape, Affinity or the publisher) and, in
  the export window, a PNG at print resolution or a PDF. Unlike the table it
  keeps the study's look: word boxes (of one width, with the study's indents,
  when asked), strophe boxes, colours (or letters, or greys), the study's
  labels, and a key. Labels can also stand in a margin, indented by their
  letter (A, B, C … C′, B′, A′), as an outline of the passage's structure.

  Everything is placed here, in points, so the SVG, the PNG and the PDF are
  the same picture; widths of text come from `measure` (the browser's own
  measurements in the export window, an estimate elsewhere).
*/

export type FigureFont = "hebrew" | "serif" | "sans";
/** The width of some text in points. */
export type Measure = (text: string, font: FigureFont, size: number, style?: { bold?: boolean; italic?: boolean }) => number;

export type FigureOptions = {
  /** The figure's width in points (a journal column is about 252, a page about 468). */
  width: number;
  show: Shown;
  /** The Hebrew's size in points (the gloss is a little over half of it). */
  size: number;
  /** Line references (1:1a) before the lines. */
  refs: boolean;
  /** A box around each strophe (else a rule between them). */
  boxes: boolean;
  /** Stanza and strophe titles. */
  titles: boolean;
  /** Word boxes of one width, with the study's indents (as Sela's uniform boxes). */
  uniform: boolean;
  /** Colours as shades of grey (for printing in black and white). */
  grey: boolean;
  /** The study's labels of lines and strophes in a margin, indented by their letter. */
  outline: boolean;
  /** Several layers side by side (else one under another). */
  sideBySide: boolean;
  letterStyle: LetterStyle;
  /** "Figure 1. The structure of Ps 1." under the figure; empty for none. */
  caption: string;
  credit: boolean;
  measure?: Measure;
};

/** `data`: attributes for the export window (colours for the spotlight, ids for labelling); left out of the files. */
type Data = Record<string, string | number>;
export type FigureItem =
  | { t: "rect"; x: number; y: number; w: number; h: number; fill?: string; stroke?: string; sw?: number; r?: number; data?: Data }
  | { t: "line"; x1: number; y1: number; x2: number; y2: number; stroke: string; sw: number }
  | { t: "text"; x: number; y: number; text: string; font: FigureFont; size: number; color: string; anchor?: "start" | "middle" | "end"; rtl?: boolean; bold?: boolean; italic?: boolean; data?: Data }
  | { t: "tag"; x: number; y: number; w: number; h: number; text: string; size: number; fill: string }
  /** A group (a word, a line): its items, with data for the export window. */
  | { t: "group"; items: FigureItem[]; data: Data };

export type Figure = { width: number; height: number; items: FigureItem[] };

// Hebrew points and accents take no width of their own.
const MARKS = /[\u0591-\u05AF\u05B0-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g;
/** An estimate, when the real fonts can't be measured. */
export const estimate: Measure = (text, font, size, style) => {
  const n = font === "hebrew" ? text.replace(MARKS, "").length : text.length;
  const per = font === "hebrew" ? 0.55 : font === "sans" ? (style?.bold ? 0.6 : 0.53) : style?.italic ? 0.44 : style?.bold ? 0.5 : 0.46;
  return n * size * per;
};

const INK = "#1C2434";
const MUTED = "#64748B";
const RULE = "#CBD5E1";

/** A colour as a grey of the same lightness. */
export const greyOf = (hex: string) => {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  if (Number.isNaN(n)) return hex;
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  return `#${l.toString(16).padStart(2, "0").repeat(3).toUpperCase()}`;
};

/** How far a label stands in from the margin: A 0, B 1, C 2 … (primes and numbers don't count); words 0. */
export const outlineDepth = (label: string) => {
  const m = /^([A-Z])(?![A-Za-z])/.exec(label.trim());
  return m ? m[1].charCodeAt(0) - 65 : 0;
};

export const buildFigure = (view: StudyView, o: FigureOptions): Figure => {
  const measure = o.measure ?? estimate;
  const heb = o.size, gl = Math.round(o.size * 0.55 * 2) / 2, small = Math.max(6, o.size * 0.42);
  const col = (hex: string | undefined) => (hex && o.grey ? greyOf(hex) : hex);
  const showHeb = o.show !== "gloss", showGl = o.show !== "hebrew";
  const padX = heb * 0.3, padY = heb * 0.18, gap = heb * 0.25, rowGap = heb * 0.35;
  const boxH = (showHeb ? heb * 1.3 : 0) + (showGl ? gl * 1.3 : 0) + padY * 2;
  const tagSize = Math.max(6.5, small * 1.05);
  const tagOf = (tags: string[], x: number, y: number, fill = INK) => {
    const text = tags.join(" · ");
    const w = measure(text, "sans", tagSize, { bold: true }) + tagSize * 0.9;
    return { t: "tag", x, y, w, h: tagSize * 1.45, text, size: tagSize, fill } as const;
  };
  const tagW = (tags: string[] | undefined) => (tags?.length ? measure(tags.join(" · "), "sans", tagSize, { bold: true }) + tagSize * 0.9 : 0);
  const lettersOf = (w: { letters?: string[] }) => (w.letters?.length ? lettersText(w.letters, o.letterStyle) : "");
  const letterSize = o.letterStyle === "paren" ? gl * 0.85 : gl * 0.7;

  const natural = (w: WordBox) => {
    const lt = lettersOf(w);
    const ltW = lt ? measure(lt, "sans", letterSize, { bold: true }) + 1 : 0;
    const hw = showHeb ? measure(w.hebrew, "hebrew", heb) + (showGl ? 0 : ltW) : 0;
    const gw = showGl ? measure(w.gloss, "serif", gl) + ltW : 0;
    return Math.max(hw, gw, heb) + padX * 2;
  };

  /** One layer in a column `width` wide at x; returns its items and height. */
  const layerItems = (L: ViewLayer, x0: number, width: number, top: number, named: boolean) => {
    const items: FigureItem[] = [];
    let y = top;
    const uw = o.uniform ? Math.max(0, ...L.stanzas.flatMap((z) => z.strophes.flatMap((s) => s.lines.flatMap((l) => l.words.map(natural))))) : 0;
    // The outline margin: as wide as its deepest, widest label.
    const marginTags = o.outline
      ? L.stanzas.flatMap((z) => z.strophes.flatMap((s) => [s.tags, ...s.lines.map((l) => l.tags)])).filter((t): t is string[] => !!t?.length)
      : [];
    const step = tagSize * 1.1;
    const marginW = marginTags.length ? Math.max(...marginTags.map((t) => outlineDepth(t[0]) * step + tagW(t))) + gap * 2 : 0;
    const refW = o.refs ? Math.max(...L.stanzas.flatMap((z) => z.strophes.flatMap((s) => s.lines.map((l) => measure(l.ref, "sans", small)))), 0) + gap * 1.5 : 0;

    if (named) {
      items.push({ t: "text", x: x0, y: y + gl * 1.2, text: L.name, font: "sans", size: gl * 1.2, color: INK, bold: true });
      y += gl * 1.2 + rowGap * 1.5;
    }

    const strophe = (s: ViewStrophe, sx: number, sw: number) => {
      const pad = o.boxes ? heb * 0.4 : 0;
      const start = y;
      const inner: FigureItem[] = [];
      let cy = y + pad;
      const ownTags = o.outline ? undefined : s.tags;
      const titleText = o.titles ? s.title : "";
      const lt = s.letters?.length ? lettersText(s.letters, "paren") : "";
      if (titleText || ownTags?.length || lt) {
        let tx = sx + pad;
        if (ownTags?.length) {
          const t = tagOf(ownTags, tx, cy, "#3C50E0");
          inner.push(t);
          tx += t.w + gap;
        }
        const text = [titleText, lt].filter(Boolean).join(" ");
        if (text) inner.push({ t: "text", x: tx, y: cy + gl * 1.0, text, font: "serif", size: gl, color: "#334155", italic: true });
        cy += Math.max(gl * 1.3, tagSize * 1.45) + rowGap * 0.6;
      }
      if (o.outline && s.tags?.length) items.push(tagOf(s.tags, x0 + outlineDepth(s.tags[0]) * step, start + pad, "#3C50E0"));
      const left = sx + pad + refW, right = sx + sw - pad;
      s.lines.forEach((ln) => {
        const lineItems: FigureItem[] = [];
        const ly = cy;
        if (o.refs) lineItems.push({ t: "text", x: sx + pad, y: ly + boxH / 2 + small * 0.35, text: ln.ref, font: "sans", size: small, color: MUTED });
        if (ln.tags?.length) {
          if (o.outline) items.push(tagOf(ln.tags, x0 + outlineDepth(ln.tags[0]) * step, ly + boxH / 2 - tagSize * 0.72));
          else lineItems.push(tagOf(ln.tags, sx + pad + (o.refs ? measure(ln.ref, "sans", small) + 2 : 0), ly + boxH / 2 + small * 0.6, MUTED));
        }
        // Right to left from the right edge (left to right for a gloss alone), wrapping as needed.
        const rtl = showHeb;
        let at = rtl ? right : left;
        ln.words.forEach((w) => {
          const ww = uw || natural(w);
          if (uw && w.indent) at += (rtl ? -1 : 1) * (ww + gap) * w.indent;
          const overflow = rtl ? at - ww < left : at + ww > right;
          if (overflow && at !== (rtl ? right : left)) {
            at = rtl ? right - gap * 2 : left + gap * 2;
            cy += boxH + gap;
          }
          const bx = rtl ? at - ww : at;
          lineItems.push(wordItems(w, bx, cy, ww));
          at += (rtl ? -1 : 1) * (ww + gap);
        });
        cy += boxH + rowGap;
        inner.push({ t: "group", items: lineItems, data: { lw: ln.words[0]?.id ?? "" } });
      });
      cy += pad - rowGap;
      const h = cy - start;
      const fill = col(s.fill), border = col(s.border);
      if (o.boxes) items.push({ t: "rect", x: sx, y: start, w: sw, h, r: heb * 0.3, fill: fill ?? "#FFFFFF", stroke: border ?? RULE, sw: border ? 1.5 : 0.75, data: { sw: s.lines[0]?.words[0]?.id ?? "", ...(s.marks?.length ? { c: s.marks.join(" ") } : {}) } });
      else if (fill) items.push({ t: "rect", x: sx, y: start, w: sw, h, fill, data: { sw: s.lines[0]?.words[0]?.id ?? "", ...(s.marks?.length ? { c: s.marks.join(" ") } : {}) } });
      items.push(...inner);
      y = cy;
    };

    const wordItems = (w: WordBox, bx: number, by: number, ww: number): FigureItem => {
      const g: FigureItem[] = [];
      const fill = col(w.fill), border = col(w.border);
      g.push({ t: "rect", x: bx, y: by, w: ww, h: boxH, r: heb * 0.12, fill: fill ?? "#FFFFFF", stroke: border ?? RULE, sw: border ? 1.25 : 0.5 });
      const cx = bx + ww / 2;
      const color = o.grey ? (w.text.toUpperCase() === "#000000" ? INK : greyOf(w.text) > "#888888" ? "#555555" : greyOf(w.text)) : w.text;
      const lt = lettersOf(w);
      const ltText = (x: number, base: number, size: number): FigureItem => ({
        t: "text", x, y: base - (o.letterStyle === "sup" ? size * 0.55 : o.letterStyle === "sub" ? -size * 0.25 : 0), text: lt, font: "sans", size: letterSize, color: INK, bold: true,
      });
      let ty = by + padY;
      if (showHeb) {
        ty += heb * 1.02;
        g.push({ t: "text", x: cx, y: ty, text: w.hebrew, font: "hebrew", size: heb, color, anchor: "middle", rtl: true });
        if (lt && !showGl) g.push(ltText(cx - measure(w.hebrew, "hebrew", heb) / 2 - 1 - measure(lt, "sans", letterSize, { bold: true }), ty, heb));
        ty += heb * 0.28;
      }
      if (showGl) {
        ty += gl * 1.05;
        const gw = measure(w.gloss, "serif", gl);
        const ltW = lt ? measure(lt, "sans", letterSize, { bold: true }) + 1 : 0;
        g.push({ t: "text", x: cx - ltW / 2, y: ty, text: w.gloss, font: "serif", size: gl, color, anchor: "middle" });
        if (lt) g.push(ltText(cx - ltW / 2 + gw / 2 + 1, ty, gl));
      }
      if (w.verse !== undefined) g.push({ t: "text", x: bx + ww - 1.5, y: by + small * 0.85, text: String(w.verse), font: "sans", size: small * 0.8, color: MUTED, anchor: "end" });
      // A label ending at this word: on the box's top corner where the word ends (left, right to left).
      if (w.tags?.length) g.push(tagOf(w.tags, showHeb ? bx - tagSize * 0.4 : bx + ww - tagW(w.tags) + tagSize * 0.4, by - tagSize * 0.75));
      return { t: "group", items: g, data: { w: w.id, ...(w.marks?.length ? { c: w.marks.join(" ") } : {}) } };
    };

    const bodyX = x0 + marginW, bodyW = width - marginW;
    L.stanzas.forEach((z, zi) => {
      if (zi > 0 && !o.boxes) {
        items.push({ t: "line", x1: bodyX, y1: y - rowGap * 0.5, x2: bodyX + bodyW, y2: y - rowGap * 0.5, stroke: INK, sw: 0.75 });
        y += rowGap * 0.5;
      }
      const title = o.titles ? z.title : "";
      if (title || z.tags?.length) {
        let tx = bodyX;
        if (z.tags?.length) {
          const t = tagOf(z.tags, tx, y + gl * 0.15, "#3C50E0");
          items.push(t);
          tx += t.w + gap;
        }
        if (title) items.push({ t: "text", x: tx, y: y + gl * 1.1, text: title, font: "serif", size: gl * 1.1, color: INK, bold: true });
        y += gl * 1.4 + rowGap * 0.6;
      }
      z.strophes.forEach((s, si) => {
        if (si > 0 && !o.boxes) items.push({ t: "line", x1: bodyX, y1: y - rowGap * 0.45, x2: bodyX + bodyW, y2: y - rowGap * 0.45, stroke: RULE, sw: 0.5 });
        strophe(s, bodyX, bodyW);
        y += o.boxes ? rowGap : rowGap * 0.4;
      });
    });
    return { items: [{ t: "group", items, data: { layer: L.id } } as FigureItem], height: y - top };
  };

  /** The key: each named colour (a sample or its letter) and name, then the labels with a note; wrapped to the width. */
  const keyItems = (key: KeyEntry[], labels: LabelKeyEntry[], top: number) => {
    const items: FigureItem[] = [];
    const size = Math.max(7, gl * 0.9), h = size * 1.6;
    let x = 0, y = top;
    const place = (w: number) => {
      if (x > 0 && x + w > o.width) {
        x = 0;
        y += h;
      }
      const at = x;
      x += w + size * 1.2;
      return at;
    };
    key.forEach((k) => {
      const nameW = measure(k.label, "serif", size);
      const members = k.members ?? [k];
      const sampleW = k.letter ? measure(k.letter, "sans", size, { bold: true }) + 3 : members.length * (size * 1.5 + 2);
      const at = place(sampleW + nameW + 2);
      if (k.letter) items.push({ t: "text", x: at, y: y + size, text: k.letter, font: "sans", size, color: INK, bold: true });
      else
        members.forEach((m, i) => {
          const mx = at + i * (size * 1.5 + 2);
          const c = col(m.hex)!;
          if (m.kind === "text") items.push({ t: "text", x: mx, y: y + size, text: "Aa", font: "sans", size: size * 0.9, color: c, bold: true });
          else items.push({ t: "rect", x: mx, y: y + size * 0.2, w: size * 1.5, h: size * 0.9, r: 1, ...(m.kind === "border" || m.kind === "sborder" ? { fill: "#FFFFFF", stroke: c, sw: 1.5 } : { fill: c, stroke: "#94A3B8", sw: 0.5 }) });
        });
      items.push({ t: "text", x: at + sampleW + 2, y: y + size, text: k.label, font: "serif", size, color: "#334155" });
    });
    labels.forEach((l) => {
      const w = tagW([l.text]);
      const at = place(w + 3 + measure(l.note, "serif", size));
      items.push(tagOf([l.text], at, y + size * 0.05));
      items.push({ t: "text", x: at + w + 3, y: y + size, text: l.note, font: "serif", size, color: "#334155" });
    });
    return { items, height: key.length || labels.length ? y + h - top : 0 };
  };

  const items: FigureItem[] = [];
  let height = 0;
  const layers = view.layers;
  const named = layers.length > 1;
  if (o.sideBySide && layers.length > 1) {
    const colGap = heb * 1.2;
    const w = (o.width - colGap * (layers.length - 1)) / layers.length;
    layers.forEach((L, i) => {
      const laid = layerItems(L, i * (w + colGap), w, 0, named);
      items.push(...laid.items);
      height = Math.max(height, laid.height);
    });
  } else {
    layers.forEach((L, i) => {
      const laid = layerItems(L, 0, o.width, height + (i ? heb : 0), named);
      items.push(...laid.items);
      height += laid.height + (i ? heb : 0);
    });
  }
  // One key for the figure: each entry once.
  const seen = new Set<string>();
  const key = layers.flatMap((L) => L.key).filter((k) => !seen.has(k.key) && seen.add(k.key));
  const seenL = new Set<string>();
  const labelKey = layers.flatMap((L) => L.labelKey ?? []).filter((k) => !seenL.has(k.text) && seenL.add(k.text));
  const k = keyItems(key, labelKey, height + heb * 0.4);
  items.push(...k.items);
  height += k.height ? k.height + heb * 0.4 : 0;
  const capSize = Math.max(8, gl);
  if (o.caption.trim()) {
    // "Figure 1." in bold, then the rest, wrapped to the width.
    const m = /^(Fig(?:ure|\.)\s*[\w.]+\.?)\s*(.*)$/i.exec(o.caption.trim());
    const lead = m ? m[1] : "";
    const rest = m ? m[2] : o.caption.trim();
    const lines: string[] = [];
    let cur = "";
    const leadW = lead ? measure(lead + " ", "serif", capSize, { bold: true }) : 0;
    rest.split(/\s+/).forEach((word) => {
      const next = cur ? `${cur} ${word}` : word;
      if (measure(next, "serif", capSize) + (lines.length ? 0 : leadW) > o.width && cur) {
        lines.push(cur);
        cur = word;
      } else cur = next;
    });
    if (cur) lines.push(cur);
    height += capSize * 0.8;
    lines.forEach((line, i) => {
      height += capSize * 1.3;
      if (i === 0 && lead) items.push({ t: "text", x: 0, y: height, text: lead, font: "serif", size: capSize, color: INK, bold: true });
      items.push({ t: "text", x: i === 0 ? leadW : 0, y: height, text: line, font: "serif", size: capSize, color: INK });
    });
  }
  if (o.credit) {
    height += small * 1.8;
    items.push({ t: "text", x: o.width, y: height, text: SELA_CREDIT, font: "sans", size: small * 0.9, color: "#94A3B8", anchor: "end" });
  }
  const margin = Math.max(4, heb * 0.4);
  return { width: o.width + margin * 2, height: height + margin * 2, items: [{ t: "group", items, data: {} } as FigureItem].map((g) => shift(g, margin)) };
};

const shift = (item: FigureItem, d: number): FigureItem => {
  switch (item.t) {
    case "group":
      return { ...item, items: item.items.map((i) => shift(i, d)) };
    case "line":
      return { ...item, x1: item.x1 + d, x2: item.x2 + d, y1: item.y1 + d, y2: item.y2 + d };
    default:
      return { ...item, x: item.x + d, y: item.y + d };
  }
};

/* ---------- SVG ---------- */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v: number) => String(Math.round(v * 100) / 100);
const FAMILY: Record<FigureFont, string> = {
  // The font installed (for editing in Illustrator or Inkscape), then the copy carried in the file.
  hebrew: "'SBL Hebrew','Sela SBL Hebrew','Times New Roman',serif",
  serif: "'Times New Roman',Times,Georgia,serif",
  sans: "Arial,Helvetica,sans-serif",
};

/**
  The figure as an SVG file. `fontFace`: an @font-face to carry inside it
  (the Hebrew font, so the picture looks the same anywhere it is opened as a
  picture); `data`: keep the export window's attributes.
*/
export const figureToSvg = (
  fig: Figure,
  { fontFace = "", data = false, title = "", hebrewFont = "sbl" }: { fontFace?: string; data?: boolean; title?: string; hebrewFont?: "sbl" | "noto" } = {}
): string => {
  const family = { ...FAMILY, ...(hebrewFont === "noto" ? { hebrew: "'Noto Serif Hebrew','Sela Noto Serif Hebrew','Times New Roman',serif" } : {}) };
  const attrs = (d: Data | undefined) => (data && d ? Object.entries(d).map(([k, v]) => ` data-${k}="${esc(String(v))}"`).join("") : "");
  const draw = (it: FigureItem): string => {
    switch (it.t) {
      case "group": {
        const inner = it.items.map(draw).join("");
        const a = attrs(it.data);
        return a ? `<g${a}>${inner}</g>` : inner;
      }
      case "rect":
        return `<rect x="${n(it.x)}" y="${n(it.y)}" width="${n(it.w)}" height="${n(it.h)}"${it.r ? ` rx="${n(it.r)}"` : ""} fill="${it.fill ?? "none"}"${it.stroke ? ` stroke="${it.stroke}" stroke-width="${n(it.sw ?? 1)}"` : ""}${attrs(it.data)}/>`;
      case "line":
        return `<line x1="${n(it.x1)}" y1="${n(it.y1)}" x2="${n(it.x2)}" y2="${n(it.y2)}" stroke="${it.stroke}" stroke-width="${n(it.sw)}"/>`;
      case "tag":
        return `<rect x="${n(it.x)}" y="${n(it.y)}" width="${n(it.w)}" height="${n(it.h)}" rx="${n(it.h / 2)}" fill="${it.fill}"/>` +
          `<text x="${n(it.x + it.w / 2)}" y="${n(it.y + it.h * 0.72)}" font-family="${family.sans}" font-size="${n(it.size)}" font-weight="700" fill="#FFFFFF" text-anchor="middle">${esc(it.text)}</text>`;
      case "text":
        return `<text x="${n(it.x)}" y="${n(it.y)}" font-family="${family[it.font]}" font-size="${n(it.size)}" fill="${it.color}"` +
          `${it.anchor && it.anchor !== "start" ? ` text-anchor="${it.anchor}"` : ""}${it.rtl ? ' direction="rtl" xml:lang="he"' : ""}${it.bold ? ' font-weight="700"' : ""}${it.italic ? ' font-style="italic"' : ""}${attrs(it.data)}>${esc(it.text)}</text>`;
    }
  };
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(fig.width)}pt" height="${n(fig.height)}pt" viewBox="0 0 ${n(fig.width)} ${n(fig.height)}">` +
    (title ? `<title>${esc(title)}</title>` : "") +
    (fontFace ? `<style>${fontFace}</style>` : "") +
    `<rect width="100%" height="100%" fill="#FFFFFF"/>` +
    fig.items.map(draw).join("") +
    `</svg>`
  );
};

/** The figure as a page to print or save as PDF, at its real size. */
export const figureToPrintHtml = (svg: string, fig: Figure, title: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:${n(fig.width)}pt ${n(fig.height)}pt;margin:0}html,body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}svg{display:block}</style></head><body>${svg}</body></html>`;

/** Journal widths, in points. */
export const FIGURE_WIDTHS = { column: 252, page: 468, wide: 648 } as const;
