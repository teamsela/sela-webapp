import { asList, columnsOf, hebrewFontName, outlineMarkOf, type WordBorders, indentText, stropheOutline, type Edges, type ExportColor, type ExportModel, type TextPart } from "./model";
import { zip } from "./zip";
import { lettersText, type LetterStyle } from "./letters";

/*
  The export model as a Word document (.docx): a captioned table whose rows
  are stanza and strophe headings and the passage's lines, with notes under
  it. Hebrew is real text in right-to-left paragraphs, in the "Sela Hebrew"
  style (SBL Hebrew, named not embedded: it is free to install from SBL, and
  its licence allows embedding only in non-commercial documents; or Noto
  Serif Hebrew, for Google Docs). The font is also named on each Hebrew run,
  as Google Docs reads fonts from runs rather than styles. Change a style in
  Word to restyle every cell that uses it.
*/
const PAGE_WIDTH = 9360; // twips: US Letter less 1-inch margins

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const run = (text: string, rPr = "") =>
  `<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;

type RunProps = { hebrewFont?: string; latin?: boolean; bold?: boolean; color?: ExportColor; borders?: WordBorders; superscript?: boolean; subscript?: boolean; rtl?: boolean };

/** Run properties, in the order Word's schema requires. */
const rPr = ({ hebrewFont, latin, bold, color, borders = "box", superscript, subscript, rtl }: RunProps) =>
  (hebrewFont ? `<w:rFonts w:ascii="${hebrewFont}" w:hAnsi="${hebrewFont}" w:cs="${hebrewFont}" w:hint="cs"/>` : "") +
  (latin ? `<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>` : "") +
  (bold ? "<w:b/>" : "") +
  (color?.text ? `<w:color w:val="${color.text}"/>` : "") +
  (color?.border && borders === "underline" ? `<w:u w:val="thick" w:color="${color.border}"/>` : "") +
  (color?.border && borders === "box" ? `<w:bdr w:val="single" w:sz="8" w:space="0" w:color="${color.border}"/>` : "") +
  (color?.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${color.fill}"/>` : "") +
  (superscript ? `<w:vertAlign w:val="superscript"/>` : subscript ? `<w:vertAlign w:val="subscript"/>` : "") +
  (rtl ? "<w:rtl/>" : "");

/**
  A line's text runs: a raised verse number where a verse begins mid-line,
  and each coloured word in its own run (highlight, text colour, and a box
  or underline in its border colour). Spaces are separate, plain runs, so
  neighbouring boxes stay apart.
*/
/**
  Colour letters, raised, lowered or in brackets: a left-to-right run, held
  together with an embedding (LRE … PDF) so brackets don't flip in a
  right-to-left cell.
*/
const letterRun = (letters: string[] | undefined, style: LetterStyle) =>
  letters?.length
    ? run(`${style === "paren" ? "\u00a0" : ""}\u202a${lettersText(letters, style)}\u202c`, rPr({ latin: true, superscript: style === "sup", subscript: style === "sub" }))
    : "";

/** An outline as a mark: raised, in the outline's colour, after the word. */
const markRun = (hex: string, mark: string) => run(mark, rPr({ latin: true, color: { text: hex }, superscript: true }));

const runs = (parts: TextPart[], hebrew: boolean, borders: WordBorders, style: LetterStyle, font = "", outline = "") =>
  parts
    .map((p, i) => {
      const space = i > 0 && !p.glue ? run(" ", rPr({ rtl: hebrew })) : "";
      const mark = p.verse ? run(p.verse, rPr({ superscript: true, rtl: hebrew })) : "";
      const indent = p.indent ? run(indentText(p.indent), rPr({ rtl: hebrew })) : "";
      return space + indent + mark + (p.text ? run(p.text, rPr({ hebrewFont: hebrew ? font : undefined, color: p.color, borders, rtl: hebrew })) : "") +
        (borders === "mark" && p.color?.border ? markRun(p.color.border, outline) : "") +
        letterRun(p.letters, style);
    })
    .join("");

const para = (style: string, body: string, extra = "") =>
  `<w:p><w:pPr><w:pStyle w:val="${style}"/>${extra}</w:pPr>${body}</w:p>`;

type Side = "top" | "left" | "bottom" | "right";
type Rule = { sz: number; color: string };
type CellOpts = { span?: number; fill?: string; rules?: Partial<Record<Side, Rule>> };

/** A strophe's outline in its border colour, on the cell's outer edges. */
const outlineRules = (edge: string | undefined, edges: Edges): CellOpts["rules"] =>
  edge ? Object.fromEntries((["top", "left", "bottom", "right"] as const).filter((k) => edges[k]).map((k) => [k, { sz: 12, color: edge }])) : undefined;

const cell = (width: number, content: string, opts: CellOpts = {}) => {
  const sides = (["top", "left", "bottom", "right"] as const).filter((k) => opts.rules?.[k]);
  const borders = sides.length
    ? `<w:tcBorders>${sides.map((k) => `<w:${k} w:val="single" w:sz="${opts.rules![k]!.sz}" w:space="0" w:color="${opts.rules![k]!.color}"/>`).join("")}</w:tcBorders>`
    : "";
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${opts.span ? `<w:gridSpan w:val="${opts.span}"/>` : ""}${borders}${
    opts.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.fill}"/>` : ""
  }</w:tcPr>${content}</w:tc>`;
};

const row = (cells: string, header = false) =>
  `<w:tr>${header ? "<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>" : "<w:trPr><w:cantSplit/></w:trPr>"}${cells}</w:tr>`;

/** The key under a table: each named colour as a letter or a sample of the colour, then its name. */
const keyXml = (model: ExportModel) => {
  if (!model.key.length) return "";
  const sample = (k: ExportModel["key"][number]): string => {
    if (!model.asLetters && k.members && k.members.length > 1) return k.members.map((m) => sample({ ...k, ...m, members: undefined })).join("");
    const hex = k.hex.replace("#", "").toUpperCase();
    if (model.asLetters) return run(k.letter, rPr({ latin: true, bold: true }));
    if (k.kind === "text") return run("Aa", rPr({ bold: true, color: { text: hex } }));
    // A word outline shown as an underline: an underlined sample.
    if (k.kind === "border" && model.options.wordBorders === "underline") return run("abc", rPr({ latin: true, color: { border: hex }, borders: "underline" }));
    if (k.kind === "border" && model.options.wordBorders === "mark") return run("abc", rPr({ latin: true })) + markRun(hex, outlineMarkOf(model.options));
    // A short run of spaces, shaded or boxed in the colour.
    return run("\u00a0\u00a0\u00a0\u00a0", rPr({ color: k.kind === "border" || k.kind === "sborder" ? { border: hex } : { fill: hex } }));
  };
  const body = model.key.map((k, i) => (i ? run("; ") : "") + sample(k) + run(` ${k.label}`)).join("");
  return para("SelaNote", run("Key: ") + body + run("."));
};

/** The tables, one after another (one per layer), then the notes under the last. */
export const documentXml = (input: ExportModel | ExportModel[]): string => {
  const models = asList(input);
  const body = models.map((m, i) => tableXml(m, i > 0)).join("") + models[models.length - 1].notes.map((n) => para("SelaNote", run(n))).join("");
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<w:body>${body}` +
    `<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>` +
    `</w:body></w:document>`
  );
};

const tableXml = (model: ExportModel, later: boolean): string => {
  const { hebrew, gloss } = columnsOf(model.options);
  const widths = hebrew && gloss ? [1300, 3900, PAGE_WIDTH - 1300 - 3900] : [1300, PAGE_WIDTH - 1300];
  const cols = widths.length;

  // A plain table for the publisher to restyle: plain caption, black text, horizontal rules only.
  const caption = para("SelaCaption", run(model.caption), later ? '<w:spacing w:before="480"/>' : "");
  const borders = model.options.wordBorders;
  const ls = model.options.letterStyle;
  const BLACK = "000000";
  // Journal: a rule under the header row and a thin rule above each stanza after the first.
  const head: CellOpts = { rules: { bottom: { sz: 6, color: BLACK } } };

  const rows: string[] = [];
  rows.push(
    row(
      cell(widths[0], para("SelaRef", run("Ref.", rPr({ bold: true }))), head) +
        (hebrew ? cell(widths[1], para("SelaGloss", run("Hebrew", rPr({ bold: true }))), head) : "") +
        (gloss ? cell(widths[cols - 1], para("SelaGloss", run("Gloss", rPr({ bold: true }))), head) : ""),
      true
    )
  );
  model.stanzas.forEach((stanza, zi) => {
    if (stanza.heading) {
      const opts: CellOpts = zi > 0 ? { rules: { top: { sz: 4, color: BLACK } } } : {};
      rows.push(row(cell(PAGE_WIDTH, para("SelaStanza", run(stanza.heading)), { span: cols, ...opts })));
    }
    stanza.strophes.forEach((strophe) => {
      const { fill, border: edge } = strophe.color ?? {};
      const outline = stropheOutline(strophe);
      if (strophe.heading)
        rows.push(
          row(cell(PAGE_WIDTH, para("SelaStrophe", run(strophe.heading) + letterRun(strophe.letters, ls)), { span: cols, fill, rules: outlineRules(edge, outline(-1, 0, 1)) }))
        );
      strophe.lines.forEach((line, li) => {
        const at = (c: number): CellOpts => ({ fill, rules: outlineRules(edge, outline(li, c, cols)) });
        rows.push(
          row(
            cell(widths[0], para("SelaRef", run(line.ref) + (!strophe.heading && li === 0 ? letterRun(strophe.letters, ls) : "")), at(0)) +
              (hebrew ? cell(widths[1], para("SelaHebrew", runs(line.hebrew, true, borders, ls, hebrewFontName(model.options), outlineMarkOf(model.options))), at(1)) : "") +
              (gloss ? cell(widths[cols - 1], para("SelaGloss", runs(line.gloss, false, borders, ls, "", outlineMarkOf(model.options))), at(cols - 1)) : "")
          )
        );
      });
      // The strophe's note, in a row of its own under its lines.
      if (strophe.note?.length)
        rows.push(
          row(cell(PAGE_WIDTH, strophe.note.map((p) => para("SelaNote", run(p))).join(""), { span: cols, fill, rules: outlineRules(edge, outline(strophe.lines.length, 0, 1)) }))
        );
    });
  });

  const tableBorders = `<w:top w:val="single" w:sz="8" w:space="0" w:color="${BLACK}"/><w:bottom w:val="single" w:sz="8" w:space="0" w:color="${BLACK}"/>`;
  const table =
    `<w:tbl><w:tblPr><w:tblW w:w="${PAGE_WIDTH}" w:type="dxa"/><w:tblLayout w:type="fixed"/>` +
    `<w:tblBorders>${tableBorders}</w:tblBorders>` +
    `<w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${rows.join("")}</w:tbl>`;

  const layerNote = model.layerNote.length
    ? para("SelaNote", run("Notes. ", rPr({ bold: true })) + model.layerNote.map((p, i) => (i ? run(" ") : "") + run(p)).join(""))
    : "";
  return caption + table + keyXml(model) + layerNote;
};

type StyleProps = { keepNext?: boolean; bidi?: boolean; before?: number; after?: number; rPr: string };

/** A paragraph style; properties in the order Word's schema requires. */
const style = (id: string, name: string, { keepNext, bidi, before = 0, after = 0, rPr }: StyleProps) =>
  `<w:style w:type="paragraph" w:customStyle="1" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:qFormat/>` +
  `<w:pPr>${keepNext ? "<w:keepNext/>" : ""}${bidi ? "<w:bidi/>" : ""}<w:spacing w:before="${before}" w:after="${after}"/></w:pPr><w:rPr>${rPr}</w:rPr></w:style>`;

const size = (half: number, cs = half) => `<w:sz w:val="${half}"/><w:szCs w:val="${cs}"/>`;

/** The document's styles; all text black. */
export const stylesXml = (HEBREW_FONT = "SBL Hebrew"): string =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
  `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="${HEBREW_FONT}"/>` +
  `${size(22)}<w:lang w:val="en-US" w:bidi="he-IL"/></w:rPr></w:rPrDefault>` +
  `<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
  `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>` +
  style("SelaCaption", "Sela Caption", { keepNext: true, after: 120, rPr: size(20) }) +
  style("SelaRef", "Sela Reference", { rPr: size(18) }) +
  style("SelaHebrew", "Sela Hebrew", {
    bidi: true,
    rPr: `<w:rFonts w:ascii="${HEBREW_FONT}" w:hAnsi="${HEBREW_FONT}" w:cs="${HEBREW_FONT}"/>${size(26, 28)}<w:rtl/>`,
  }) +
  style("SelaGloss", "Sela Gloss", { rPr: size(20) }) +
  style("SelaStanza", "Sela Stanza Heading", { keepNext: true, rPr: `<w:b/>${size(20)}` }) +
  style("SelaStrophe", "Sela Strophe Heading", { keepNext: true, rPr: `<w:i/>${size(20)}` }) +
  style("SelaNote", "Sela Note", { before: 60, rPr: size(18) }) +
  `</w:styles>`;

const CONTENT_TYPES =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
  `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
  `<Default Extension="xml" ContentType="application/xml"/>` +
  `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
  `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` +
  `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
  `</Types>`;

const ROOT_RELS =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
  `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
  `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>` +
  `</Relationships>`;

const DOC_RELS =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
  `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
  `</Relationships>`;

const coreXml = (title: string, date: Date) =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
  `<dc:title>${esc(title)}</dc:title><dc:creator>Sela</dc:creator>` +
  `<dcterms:created xsi:type="dcterms:W3CDTF">${date.toISOString().replace(/\.\d+Z$/, "Z")}</dcterms:created>` +
  `</cp:coreProperties>`;

/** The model as a .docx file's bytes. */
export const modelToDocx = (input: ExportModel | ExportModel[], date = new Date()): Uint8Array =>
  zip(
    [
      { name: "[Content_Types].xml", data: CONTENT_TYPES },
      { name: "_rels/.rels", data: ROOT_RELS },
      { name: "docProps/core.xml", data: coreXml(asList(input)[0].caption, date) },
      { name: "word/document.xml", data: documentXml(input) },
      { name: "word/_rels/document.xml.rels", data: DOC_RELS },
      { name: "word/styles.xml", data: stylesXml(hebrewFontName(asList(input)[0]?.options ?? {})) },
    ],
    date
  );

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
