import { stropheOutline, type ExportColor, type ExportModel, type TextPart } from "./model";

/*
  The export model for the clipboard: an HTML table that Word, Google Docs
  and Pages paste as a real table (Hebrew cells right to left), and plain
  text, tab separated, for anywhere else.
*/

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Inline CSS for a coloured word: Word turns a span's border into a text border when pasting. */
export const wordCss = (c: ExportColor | undefined, borders: "box" | "underline"): string =>
  c
    ? [
        c.fill ? `background:#${c.fill}` : "",
        c.text ? `color:#${c.text}` : "",
        c.border && borders === "box" ? `border:1px solid #${c.border};padding:0 1px` : "",
        c.border && borders === "underline" ? `text-decoration:underline;text-decoration-color:#${c.border};text-decoration-thickness:2px` : "",
      ]
        .filter(Boolean)
        .join(";")
    : "";

const htmlParts = (parts: TextPart[], borders: "box" | "underline") =>
  parts
    .map((p, i) => {
      const css = wordCss(p.color, borders);
      const text = css ? `<span style="${css}">${esc(p.text)}</span>` : esc(p.text);
      return `${i > 0 && !p.glue ? " " : ""}${p.verse ? `<sup>${esc(p.verse)}</sup>` : ""}${text}`;
    })
    .join("");

const textParts = (parts: TextPart[]) =>
  parts.map((p, i) => `${i > 0 && !p.glue ? " " : ""}${p.verse ? `[${p.verse}] ` : ""}${p.text}`).join("");

const CELL = "border:1px solid #999;padding:3pt 5pt;vertical-align:top;";
const HEBREW = `font-family:'SBL Hebrew','Times New Roman',serif;font-size:13pt;text-align:right;`;

/** The model as an HTML fragment: a caption, the table and the notes. */
export const modelToHtml = (model: ExportModel): string => {
  const gloss = model.options.gloss;
  const cols = gloss ? 3 : 2;
  const borders = model.options.wordBorders;
  const [label, ...rest] = model.caption.split(". ");
  const rows: string[] = [
    `<tr><th style="${CELL}background:#F2F2F2;text-align:left;">Ref.</th><th style="${CELL}background:#F2F2F2;text-align:left;">Hebrew</th>${
      gloss ? `<th style="${CELL}background:#F2F2F2;text-align:left;">Gloss</th>` : ""
    }</tr>`,
  ];
  model.stanzas.forEach((stanza) => {
    if (stanza.heading)
      rows.push(`<tr><td colspan="${cols}" style="${CELL}background:#E8EDF3;font-weight:bold;">${esc(stanza.heading)}</td></tr>`);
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
      if (strophe.heading)
        rows.push(`<tr><td colspan="${cols}" style="${CELL}background:#F7F7F7;font-style:italic;${box(-1, 0, 1)}">${esc(strophe.heading)}</td></tr>`);
      strophe.lines.forEach((line, li) => {
        rows.push(
          `<tr><td style="${CELL}font-size:9pt;white-space:nowrap;${box(li, 0, cols)}">${esc(line.ref)}</td>` +
            `<td dir="rtl" lang="he" style="${CELL}${HEBREW}${box(li, 1, cols)}">${htmlParts(line.hebrew, borders)}</td>` +
            (gloss ? `<td style="${CELL}font-size:10pt;${box(li, 2, cols)}">${htmlParts(line.gloss, borders)}</td>` : "") +
            `</tr>`
        );
      });
    });
  });
  return (
    `<p style="font-size:10pt;"><b>${esc(label)}.</b> ${esc(rest.join(". "))}</p>` +
    `<table style="border-collapse:collapse;font-family:'Times New Roman',serif;">${rows.join("")}</table>` +
    model.notes.map((n) => `<p style="font-size:9pt;color:#555;">${esc(n)}</p>`).join("")
  );
};

/** The model as plain text: one row per line, columns separated by tabs. */
export const modelToText = (model: ExportModel): string => {
  const out: string[] = [model.caption, ""];
  model.stanzas.forEach((stanza) => {
    if (stanza.heading) out.push(stanza.heading);
    stanza.strophes.forEach((strophe) => {
      if (strophe.heading) out.push(strophe.heading);
      strophe.lines.forEach((line) => {
        const cells = [line.ref, textParts(line.hebrew)];
        if (model.options.gloss) cells.push(textParts(line.gloss));
        out.push(cells.join("\t"));
      });
    });
  });
  out.push("", ...model.notes);
  return out.join("\n");
};

/** Puts the table on the clipboard as HTML (for word processors) and text. */
export const copyModel = async (model: ExportModel): Promise<void> => {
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
