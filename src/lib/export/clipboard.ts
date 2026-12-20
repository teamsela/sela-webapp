import { asList, columnsOf, hebrewFontName, outlineMarkOf, type WordBorders, indentText, keyText, stropheOutline, type ExportColor, type ExportModel, type TextPart } from "./model";
import { lettersText, type LetterStyle } from "./letters";

/*
  The export model for the clipboard: an HTML table that Word, Google Docs
  and Pages paste as a real table (Hebrew cells right to left), and plain
  text, tab separated, for anywhere else.
*/

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Inline CSS for a coloured word: Word turns a span's border into a text border when pasting. */
export const wordCss = (c: ExportColor | undefined, borders: WordBorders): string =>
  c
    ? [
        c.fill ? `background:#${c.fill}` : "",
        c.text ? `color:#${c.text}` : "",
        c.border && borders === "box" ? `border:1px solid #${c.border};padding:0 1px` : "",
        // Longhands (and Safari's prefixed ones): the shorthand isn't read the same everywhere.
        c.border && borders === "underline"
          ? `text-decoration-line:underline;-webkit-text-decoration-line:underline;text-decoration-color:#${c.border};-webkit-text-decoration-color:#${c.border};text-decoration-thickness:2px;text-underline-offset:2px`
          : "",
      ]
        .filter(Boolean)
        .join(";")
    : "";

/**
  A word's colour letters: raised, lowered or in brackets, kept left to right
  (and apart from the Hebrew around them) in a right-to-left cell.
*/
export const lettersHtml = (letters: string[] | undefined, style: LetterStyle) => {
  if (!letters?.length) return "";
  const t = esc(lettersText(letters, style));
  const body = style === "sup" ? `<sup>${t}</sup>` : style === "sub" ? `<sub>${t}</sub>` : t;
  return `<span dir="ltr" style="unicode-bidi:isolate;${style === "paren" ? "font-size:0.8em;" : ""}">${style === "paren" ? "\u00a0" : ""}${body}</span>`;
};

/** An outline as a mark: raised, in the outline's colour, after the word. */
const markHtml = (hex: string, mark: string) => `<sup style="color:#${hex};font-family:Arial,Helvetica,sans-serif;font-size:0.7em">${esc(mark)}</sup>`;

const htmlParts = (parts: TextPart[], borders: WordBorders, style: LetterStyle, mark = "") =>
  parts
    .map((p, i) => {
      const css = wordCss(p.color, borders);
      // data-c: the colours marking the word, so the preview can light them up while they are named.
      const c = p.marks?.length ? ` data-c="${esc(p.marks.join(" "))}"` : "";
      const text = css || c ? `<span${c}${css ? ` style="${css}"` : ""}>${esc(p.text)}</span>` : esc(p.text);
      return `${i > 0 && !p.glue ? " " : ""}${indentText(p.indent)}${p.verse ? `<sup>${esc(p.verse)}</sup>` : ""}${text}${borders === "mark" && p.color?.border ? markHtml(p.color.border, mark) : ""}${lettersHtml(p.letters, style)}`;
    })
    .join("");

const textParts = (parts: TextPart[]) =>
  parts.map((p, i) => `${i > 0 && !p.glue ? " " : ""}${indentText(p.indent)}${p.verse ? `[${p.verse}] ` : ""}${p.text}${p.letters?.length ? `(${p.letters.join(",")})` : ""}`).join("");

/** A Hebrew cell: the chosen font (as installed, then Sela's copy in the preview). */
const hebrewCss = (o: ExportModel["options"]) => {
  const f = hebrewFontName(o);
  return `font-family:'${f}','Sela ${f}','Times New Roman',serif;font-size:13pt;text-align:right;`;
};

/** A key entry's sample: a shaded box, an outlined box (or, for words, an underline when outlines are underlines), or "Aa" in the text colour. */
const swatchHtml = (k: { kind: ExportModel["key"][number]["kind"]; hex: string }, borders: WordBorders, mark: string) => {
  const box = "display:inline-block;width:1.6em;height:0.85em;vertical-align:-0.1em;margin-right:4px;";
  return k.kind === "text"
    ? `<b style="color:${k.hex};margin-right:4px">Aa</b>`
    : k.kind === "border" && borders === "underline"
      ? `<span style="${wordCss({ border: k.hex.replace("#", "") }, "underline")};margin-right:4px">abc</span>`
      : k.kind === "border" && borders === "mark"
        ? `<span style="margin-right:4px">abc${markHtml(k.hex.replace("#", ""), mark)}</span>`
      : k.kind === "border" || k.kind === "sborder"
      ? `<span style="${box}border:${k.kind === "sborder" ? 2 : 1}px solid ${k.hex}">&nbsp;</span>`
      : `<span style="${box}background:${k.hex};border:1px solid #94A3B8">&nbsp;</span>`;
};

/** The key under a table: the named colours, by letter or by a sample of the colour. */
const keyHtml = (model: ExportModel) =>
  model.key.length
    ? `<p style="font-size:9pt;">Key: ${model.key
        .map((k) => `<span style="white-space:nowrap">${model.asLetters ? `<b>${esc(k.letter)}</b> ` : (k.members ?? [k]).map((m) => swatchHtml(m, model.options.wordBorders, outlineMarkOf(model.options))).join("")}${esc(k.label)}</span>`)
        .join("; ")}</p>`
    : "";

/** The tables as an HTML fragment: each with its caption and key, then the notes (also the dialog's preview). */
export const modelToHtml = (input: ExportModel | ExportModel[]): string => {
  const models = asList(input);
  if (!models.length) return "";
  return models.map((m, i) => tableHtml(m, i > 0)).join("") + models[models.length - 1].notes.map((n) => `<p style="font-size:9pt;">${esc(n)}</p>`).join("");
};

const tableHtml = (model: ExportModel, later: boolean): string => {
  const { hebrew, gloss } = columnsOf(model.options);
  const cols = 1 + (hebrew ? 1 : 0) + (gloss ? 1 : 0);
  const borders = model.options.wordBorders;
  const ls = model.options.letterStyle;
  // Black text, no shading, rules under the header and above later stanzas, top and bottom of the table.
  const CELL = "padding:3pt 5pt;vertical-align:top;";
  const HEAD = "border-bottom:1px solid #000;text-align:left;";
  const rows: string[] = [
    `<tr><th style="${CELL}${HEAD}">Ref.</th>${hebrew ? `<th style="${CELL}${HEAD}">Hebrew</th>` : ""}${gloss ? `<th style="${CELL}${HEAD}">Gloss</th>` : ""}</tr>`,
  ];
  model.stanzas.forEach((stanza, zi) => {
    if (stanza.heading) {
      const band = zi > 0 ? "border-top:1px solid #000;" : "";
      rows.push(`<tr><td colspan="${cols}" style="${CELL}${band}font-weight:bold;">${esc(stanza.heading)}</td></tr>`);
    }
    stanza.strophes.forEach((strophe) => {
      const { fill, border } = strophe.color ?? {};
      const outline = stropheOutline(strophe);
      const box = (r: number, c: number, n: number) => {
        const e = outline(r, c, n);
        return (
          (fill ? `background:#${fill};` : "") +
          (border
            ? (["top", "left", "bottom", "right"] as const).filter((k) => e[k]).map((k) => `border-${k}:2px solid #${border};`).join("")
            : "")
        );
      };
      const sc = strophe.marks?.length ? ` data-c="${esc(strophe.marks.join(" "))}"` : "";
      if (strophe.heading)
        rows.push(`<tr${sc}><td colspan="${cols}" style="${CELL}font-style:italic;${box(-1, 0, 1)}">${esc(strophe.heading)}${lettersHtml(strophe.letters, ls)}</td></tr>`);
      strophe.lines.forEach((line, li) => {
        rows.push(
          // Without a heading row, a strophe's letters go by its first line's reference.
          `<tr${sc}><td style="${CELL}font-size:9pt;white-space:nowrap;${box(li, 0, cols)}">${esc(line.ref)}${!strophe.heading && li === 0 ? lettersHtml(strophe.letters, ls) : ""}</td>` +
            (hebrew ? `<td dir="rtl" lang="he" style="${CELL}${hebrewCss(model.options)}${box(li, 1, cols)}">${htmlParts(line.hebrew, borders, ls, outlineMarkOf(model.options))}</td>` : "") +
            (gloss ? `<td style="${CELL}font-size:10pt;${box(li, cols - 1, cols)}">${htmlParts(line.gloss, borders, ls, outlineMarkOf(model.options))}</td>` : "") +
            `</tr>`
        );
      });
      // The strophe's note, in a row of its own under its lines.
      if (strophe.note?.length)
        rows.push(`<tr${sc}><td colspan="${cols}" style="${CELL}font-size:9pt;${box(strophe.lines.length, 0, 1)}">${strophe.note.map(esc).join("<br>")}</td></tr>`);
    });
  });
  const table = "border-collapse:collapse;border-top:1.5px solid #000;border-bottom:1.5px solid #000;";
  return (
    `<p style="font-size:10pt;${later ? "margin-top:24pt;" : ""}">${esc(model.caption)}</p>` +
    `<table style="${table}width:100%;font-family:'Times New Roman',serif;">${rows.join("")}</table>` +
    keyHtml(model) +
    (model.layerNote.length ? `<p style="font-size:9pt;"><i>Notes.</i> ${model.layerNote.map(esc).join("<br>")}</p>` : "")
  );
};

/** The tables as plain text: one row per line, columns separated by tabs. */
export const modelToText = (input: ExportModel | ExportModel[]): string => {
  const models = asList(input);
  if (!models.length) return "";
  return [...models.map(tableText), ...models[models.length - 1].notes].join("\n");
};

const tableText = (model: ExportModel): string => {
  const out: string[] = [model.caption, ""];
  model.stanzas.forEach((stanza) => {
    if (stanza.heading) out.push(stanza.heading);
    stanza.strophes.forEach((strophe) => {
      if (strophe.heading || strophe.letters?.length) out.push(`${strophe.heading}${strophe.letters?.length ? ` (${strophe.letters.join(",")})` : ""}`.trim());
      const { hebrew, gloss } = columnsOf(model.options);
      strophe.lines.forEach((line) => {
        const cells = [line.ref];
        if (hebrew) cells.push(textParts(line.hebrew));
        if (gloss) cells.push(textParts(line.gloss));
        out.push(cells.join("\t"));
      });
      if (strophe.note?.length) out.push(...strophe.note);
    });
  });
  const key = keyText(model);
  if (key) out.push(key);
  if (model.layerNote.length) out.push(`Notes. ${model.layerNote.join(" ")}`);
  out.push("");
  return out.join("\n");
};

/** Puts the table on the clipboard as HTML (for word processors) and text. */
export const copyModel = async (model: ExportModel | ExportModel[]): Promise<void> => {
  const html = modelToHtml(model);
  const text = modelToText(model);
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      }),
    ]);
    return;
  }
  await navigator.clipboard.writeText(text);
};
