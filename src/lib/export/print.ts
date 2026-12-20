import type { KeyEntry, Shown, StudyView, ViewLayer, ViewStrophe, WordBox } from "./study";
import { GLOSS_CREDIT, SELA_CREDIT } from "./model";
import { lettersText, type LetterStyle } from "./letters";

/*
  The study as a printable page: a complete HTML document with print CSS,
  which the browser prints or saves as a PDF. Word boxes, colours, titles,
  notes and the key look as they do in Sela.
*/

export type PrintOptions = {
  paper: "letter" | "a4";
  /** Two or more layers next to each other on a landscape page, or one after another. */
  sideBySide: boolean;
  notesAt: "margin" | "below";
  show: Shown;
  title: string;
  /** Where the Hebrew web font is served (absolute URL), so the page uses the same Hebrew as Sela. */
  hebrewFontUrl?: string;
  /** How colour letters are set (when the study's colours are shown as letters). */
  letterStyle?: LetterStyle;
  /** Word boxes of one width, with the study's indents (as Sela's uniform boxes). */
  uniform?: boolean;
  /** "Prepared with Sela." in the footer. */
  credit?: boolean;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Colour letters after a word or title: raised, lowered or in brackets, always left to right. */
export const lettersHtml = (letters: string[] | undefined, style: LetterStyle = "sup") =>
  letters?.length ? `<span class="lt ${style}" dir="ltr">${esc(lettersText(letters, style))}</span>` : "";

/** The colours marking an element, for lighting them up in the preview while they are named. */
const marksAttr = (marks: string[] | undefined) => (marks?.length ? ` data-c="${esc(marks.join(" "))}"` : "");

/** The study's labels (A, B′ …): small dark tags. */
export const tagsHtml = (tags: string[] | undefined, cls = "") =>
  tags?.length ? `<span class="tg${cls ? " " + cls : ""}" dir="ltr">${esc(tags.join(" · "))}</span>` : "";

const wordHtml = (w: WordBox, show: Shown, ls: LetterStyle, uniform: boolean) =>
  // An indent: empty boxes before the word, as in Sela.
  `<span class="w u ind" aria-hidden="true"></span>`.repeat(uniform ? w.indent ?? 0 : 0) +
  `<span class="w${uniform ? " u" : ""}" data-w="${w.id}"${marksAttr(w.marks)} style="${w.fill ? `background:${w.fill};` : ""}${w.border ? `border:1.5px solid ${w.border};` : ""}color:${w.text}">` +
  (w.verse !== undefined ? `<sup class="v">${w.verse}</sup>` : "") +
  (show !== "gloss" ? `<span class="h" lang="he" dir="rtl">${esc(w.hebrew)}${show === "hebrew" ? lettersHtml(w.letters, ls) : ""}</span>` : "") +
  // The gloss reads left to right inside the right-to-left line, so its letters follow it.
  (show !== "hebrew" ? `<span class="g" dir="ltr">${esc(w.gloss)}${lettersHtml(w.letters, ls)}</span>` : "") +
  tagsHtml(w.tags, "on") +
  `</span>`;

/** A key entry's sample: a swatch for a background, a ring for an outline, "Aa" for a text colour. */
export const swatchHtml = (k: Pick<KeyEntry, "kind" | "hex">) =>
  k.kind === "text"
    ? `<span class="sw t" style="color:${k.hex}">Aa</span>`
    : k.kind === "border" || k.kind === "sborder"
      ? `<span class="sw" style="border:2px solid ${k.hex}"></span>`
      : `<span class="sw" style="background:${k.hex}"></span>`;

const stropheHtml = (s: ViewStrophe, show: Shown, margin: boolean, ls: LetterStyle, uniform: boolean) => {
  const box =
    `<div class="box" data-sw="${s.lines[0]?.words[0]?.id ?? ""}"${marksAttr(s.marks)} style="${s.fill ? `background:${s.fill};` : ""}${s.border ? `border-color:${s.border};` : ""}">` +
    (s.title || s.letters?.length || s.tags?.length
      ? `<div class="st">${tagsHtml(s.tags)}${s.title ? `${esc(s.title)} <span class="rg">(${esc(s.range)})</span>` : ""}${lettersHtml(s.letters, ls)}</div>`
      : "") +
    s.lines.map((l) => `<div class="ln" data-lw="${l.words[0]?.id ?? ""}"><span class="ref">${esc(l.ref)}${tagsHtml(l.tags)}</span><div class="ws" dir="rtl">${l.words.map((w) => wordHtml(w, show, ls, uniform)).join("")}</div></div>`).join("") +
    `</div>`;
  const note = s.note.length ? `<div class="note">${s.note.map((p) => `<p>${esc(p)}</p>`).join("")}</div>` : "";
  return `<div class="strophe ${margin && note ? "m" : ""}">${box}${note}</div>`;
};

const layerHtml = (L: ViewLayer, o: PrintOptions, margin: boolean) =>
  `<section class="layer" data-layer="${L.id}">` +
  `<h2><span class="lsw" style="background:${L.swatch}"></span>${esc(L.name)}</h2>` +
  L.stanzas.map((z) => `<div class="stanza" data-zw="${z.strophes[0]?.lines[0]?.words[0]?.id ?? ""}">${z.title || z.tags?.length ? `<h3>${tagsHtml(z.tags)}${esc(z.title)}</h3>` : ""}${z.strophes.map((s) => stropheHtml(s, o.show, margin, o.letterStyle ?? "sup", !!o.uniform)).join("")}</div>`).join("") +
  (L.key.length
    ? `<div class="key"><b>Key</b>${L.key.map((k) => `<span class="ke">${k.letter ? `<b class="kl">${esc(k.letter)}</b>` : (k.members ?? [k]).map(swatchHtml).join("")}${esc(k.label)}</span>`).join("")}</div>`
    : "") +
  (L.labelKey?.length
    ? `<div class="key"><b>Labels</b>${L.labelKey.map((k) => `<span class="ke">${tagsHtml([k.text])}${esc(k.note)}</span>`).join("")}</div>`
    : "") +
  (L.note.length ? `<div class="lnote"><b>Layer notes.</b> ${L.note.map(esc).join("<br>")}</div>` : "") +
  `</section>`;

export const studyToPrintHtml = (view: StudyView, o: PrintOptions): string => {
  const landscape = o.sideBySide && view.layers.length > 1;
  const margin = o.notesAt === "margin" && !landscape;
  const [w, h] = o.paper === "a4" ? [8.27, 11.69] : [8.5, 11];
  const [pageW, pageH] = landscape ? [h, w] : [w, h];
  const font = o.hebrewFontUrl
    ? `@font-face{font-family:'Sela SBL Hebrew';src:local('SBL Hebrew'),local('SBLHebrew'),local('SBL BibLit'),url('${o.hebrewFontUrl}') format('truetype');unicode-range:U+0590-05FF,U+FB1D-FB4F;}`
    : "";
  const css = `${font}
@page{size:${o.paper === "a4" ? "A4" : "letter"} ${landscape ? "landscape" : "portrait"};margin:0.6in}
*{box-sizing:border-box}
html,body{margin:0;background:#fff;color:#111827}
body{font-family:'Times New Roman',Georgia,serif;font-size:10pt;line-height:1.35;-webkit-print-color-adjust:exact;print-color-adjust:exact}
header{display:flex;justify-content:space-between;font:8pt/1.2 Helvetica,Arial,sans-serif;color:#64748B;border-bottom:1px solid #E2E8F0;padding-bottom:4pt;margin-bottom:10pt}
.layers{display:flex;${landscape ? "flex-direction:row;gap:18pt;align-items:flex-start" : "flex-direction:column;gap:16pt"}}
.layer{flex:1;min-width:0;display:flex;flex-direction:column;gap:8pt}
h2{font:700 11pt/1.2 Helvetica,Arial,sans-serif;margin:0;display:flex;align-items:center;gap:6pt}
.lsw{display:inline-block;width:8pt;height:8pt;border-radius:2pt}
h3{font-size:10pt;margin:0 0 4pt;break-after:avoid}
.stanza{display:flex;flex-direction:column;gap:6pt}
.strophe{break-inside:avoid;display:flex;flex-direction:column;gap:3pt}
.strophe.m{flex-direction:row;gap:9pt;align-items:flex-start}
.box{flex:1;min-width:0;border:1.5px solid #CBD5E1;border-radius:5pt;padding:5pt 7pt;display:flex;flex-direction:column;gap:3pt}
.st{font-style:italic;font-size:9pt;color:#334155}.rg{font-style:normal;color:#64748B}
.ln{display:flex;gap:5pt;align-items:flex-start}
.ref{width:28pt;flex-shrink:0;font-size:7pt;color:#64748B;padding-top:3pt}
.ws{flex:1;display:flex;flex-wrap:wrap;gap:2.5pt}
.w{display:inline-flex;flex-direction:column;align-items:center;padding:1.5pt 4pt;border:1px solid #CBD5E1;border-radius:3pt;background:#fff;position:relative}
.h{font-family:'Sela SBL Hebrew','SBL Hebrew','Times New Roman',serif;font-size:13pt;line-height:1.2}
.g{font-size:7pt;line-height:1.15}
.v{position:absolute;top:-1pt;right:1pt;font-size:5.5pt;color:#64748B}
.note{font-size:8.5pt;color:#334155}
.strophe.m .note{width:1.7in;flex-shrink:0;border-left:1.5pt solid #E2E8F0;padding-left:6pt}
.note p{margin:0 0 2pt}
.key{display:flex;flex-wrap:wrap;gap:4pt 10pt;font-size:8pt;align-items:center;color:#334155}
.ke{display:inline-flex;align-items:center;gap:3pt}
.sw{display:inline-block;width:10pt;height:7pt;border-radius:1.5pt;border:1px solid #94A3B8}
.sw.t{border:0;width:auto;height:auto;font:700 7pt Helvetica,Arial,sans-serif}
.lt{font:600 0.8em/1 Helvetica,Arial,sans-serif;color:#1C2434;unicode-bidi:isolate;margin-left:1pt}
.lt.sup{vertical-align:super;font-size:0.7em}.lt.sub{vertical-align:sub;font-size:0.7em}
.h .lt{font-size:6pt}
.kl{font:700 8pt Helvetica,Arial,sans-serif;min-width:8pt}
.w.u{width:60pt;justify-content:center}.w.u .g{white-space:normal;text-align:center;overflow-wrap:anywhere}
.w.ind{border-color:transparent;background:transparent}
.tg{display:inline-block;padding:0 3.5pt;border-radius:6pt;background:#1C2434;color:#fff;font:700 6.5pt/9pt Helvetica,Arial,sans-serif;letter-spacing:.02em;white-space:nowrap;margin-inline-end:3pt;vertical-align:1pt;font-style:normal}
.tg.on{position:absolute;top:-4.5pt;left:-4pt;margin:0;z-index:1}
.ref .tg{display:block;width:max-content;margin:2pt 0 0}
body[data-spot] .w:not(.lit),body[data-spot] .note,body[data-spot] .key,body[data-spot] .lnote{opacity:.22;transition:opacity .15s}
body[data-spot=strophe] .w:not(.lit){opacity:1}
body[data-spot=strophe] .box:not(.lit){opacity:.25}
.w.lit{box-shadow:0 0 0 2.5px #FFC300,0 0 0 6px rgba(255,195,0,.35)}
.box.lit{box-shadow:0 0 0 3px #FFC300,0 0 0 8px rgba(255,195,0,.3)}
.lnote{border-top:1px solid #E2E8F0;padding-top:4pt;font-size:9pt}
@media screen{html{background:#F4F6FA radial-gradient(rgba(100,116,139,.16) 1px,transparent 1px) 0 0/16px 16px;min-height:100%}body{width:${pageW}in;min-height:${pageH}in;margin:16px auto;padding:0.6in;background:#fff;border-radius:6px;box-shadow:0 0 0 1px rgba(0,0,0,.05),0 8px 24px -8px rgba(16,24,40,.18)}}
footer{margin-top:14pt;border-top:1px solid #E2E8F0;padding-top:4pt;display:flex;justify-content:space-between;gap:12pt;font:7pt/1.3 Helvetica,Arial,sans-serif;color:#64748B}`;
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(o.title)}</title><style>${css}</style></head><body>` +
    `<header><span>${esc(o.title)}</span><span>${esc(view.passage)}</span></header>` +
    `<div class="layers">${view.layers.map((L) => layerHtml(L, o, margin)).join("")}</div>` +
    `<footer><span>${o.show !== "hebrew" ? esc(GLOSS_CREDIT) : ""}</span><span>${o.credit ? SELA_CREDIT : ""}</span></footer>` +
    `</body></html>`
  );
};

/** Opens the browser's print dialog for the page (where "Save as PDF" makes the PDF). */
export const printHtml = (html: string): Promise<void> =>
  new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(frame);
    const done = () => {
      setTimeout(() => frame.remove(), 1000);
      resolve();
    };
    frame.onload = async () => {
      const win = frame.contentWindow;
      if (!win) return done();
      try {
        await (win.document as Document & { fonts?: FontFaceSet }).fonts?.ready;
      } catch {
        // print with whatever has loaded
      }
      win.focus();
      win.print();
      done();
    };
    frame.srcdoc = html;
  });
