import type { ExportModel, TextPart } from "./model";
import { zip } from "./zip";

/*
  The export model as a Word document (.docx): a captioned table whose rows
  are stanza and strophe headings and the passage's lines, with notes under
  it. Hebrew is real text in right-to-left paragraphs, in the "Sela Hebrew"
  style (SBL Hebrew, named not embedded: it is free to install from SBL, and
  its licence allows embedding only in non-commercial documents). Change a
  style in Word to restyle every cell that uses it.
*/

const HEBREW_FONT = "SBL Hebrew";
const PAGE_WIDTH = 9360; // twips: US Letter less 1-inch margins

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const run = (text: string, rPr = "") =>
  `<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;

/** A line's text runs, with a raised verse number where a verse begins mid-line. */
const runs = (parts: TextPart[], hebrew: boolean) =>
  parts
    .map((p, i) => {
      const lead = i > 0 ? " " : "";
      const mark = p.verse ? run(lead + p.verse, `${hebrew ? "<w:rtl/>" : ""}<w:vertAlign w:val="superscript"/>`) : "";
      return mark + run((p.verse ? "" : lead) + p.text, hebrew ? "<w:rtl/>" : "");
    })
    .join("");

const para = (style: string, body: string, extra = "") =>
  `<w:p><w:pPr><w:pStyle w:val="${style}"/>${extra}</w:pPr>${body}</w:p>`;

const cell = (width: number, content: string, opts: { span?: number; fill?: string } = {}) =>
  `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${opts.span ? `<w:gridSpan w:val="${opts.span}"/>` : ""}${
    opts.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.fill}"/>` : ""
  }</w:tcPr>${content}</w:tc>`;

const row = (cells: string, header = false) =>
  `<w:tr>${header ? "<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>" : "<w:trPr><w:cantSplit/></w:trPr>"}${cells}</w:tr>`;

export const documentXml = (model: ExportModel): string => {
  const gloss = model.options.gloss;
  const widths = gloss ? [1300, 3900, PAGE_WIDTH - 1300 - 3900] : [1300, PAGE_WIDTH - 1300];
  const cols = widths.length;

  const [label, ...rest] = model.caption.split(". ");
  const caption = para("SelaCaption", run(`${label}.`, "<w:b/>") + run(` ${rest.join(". ")}`));

  const rows: string[] = [];
  rows.push(
    row(
      cell(widths[0], para("SelaRef", run("Ref.", "<w:b/>")), { fill: "F2F2F2" }) +
        cell(widths[1], para("SelaGloss", run("Hebrew", "<w:b/>")), { fill: "F2F2F2" }) +
        (gloss ? cell(widths[2], para("SelaGloss", run("Gloss", "<w:b/>")), { fill: "F2F2F2" }) : ""),
      true
    )
  );
  model.stanzas.forEach((stanza) => {
    if (stanza.heading) rows.push(row(cell(PAGE_WIDTH, para("SelaStanza", run(stanza.heading)), { span: cols, fill: "E8EDF3" })));
    stanza.strophes.forEach((strophe) => {
      if (strophe.heading) rows.push(row(cell(PAGE_WIDTH, para("SelaStrophe", run(strophe.heading)), { span: cols, fill: "F7F7F7" })));
      strophe.lines.forEach((line) => {
        rows.push(
          row(
            cell(widths[0], para("SelaRef", run(line.ref))) +
              cell(widths[1], para("SelaHebrew", runs(line.hebrew, true))) +
              (gloss ? cell(widths[2], para("SelaGloss", runs(line.gloss, false))) : "")
          )
        );
      });
    });
  });

  const border = (side: string) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`;
  const table =
    `<w:tbl><w:tblPr><w:tblW w:w="${PAGE_WIDTH}" w:type="dxa"/><w:tblLayout w:type="fixed"/>` +
    `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(border).join("")}</w:tblBorders>` +
    `<w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${rows.join("")}</w:tbl>`;

  const notes = model.notes.map((n) => para("SelaNote", run(n))).join("");

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<w:body>${caption}${table}${notes}` +
    `<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>` +
    `</w:body></w:document>`
  );
};

const style = (id: string, name: string, pPr: string, rPr: string) =>
  `<w:style w:type="paragraph" w:customStyle="1" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:qFormat/>` +
  `<w:pPr><w:spacing w:before="0" w:after="0"/>${pPr}</w:pPr><w:rPr>${rPr}</w:rPr></w:style>`;

export const stylesXml = (): string =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
  `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="${HEBREW_FONT}"/>` +
  `<w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US" w:bidi="he-IL"/></w:rPr></w:rPrDefault>` +
  `<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
  `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>` +
  style("SelaCaption", "Sela Caption", `<w:spacing w:before="0" w:after="120"/><w:keepNext/>`, `<w:sz w:val="20"/><w:szCs w:val="20"/>`) +
  style("SelaRef", "Sela Reference", "", `<w:sz w:val="18"/><w:szCs w:val="18"/><w:color w:val="444444"/>`) +
  style(
    "SelaHebrew",
    "Sela Hebrew",
    `<w:bidi/>`,
    `<w:rFonts w:ascii="${HEBREW_FONT}" w:hAnsi="${HEBREW_FONT}" w:cs="${HEBREW_FONT}"/><w:rtl/><w:sz w:val="26"/><w:szCs w:val="28"/>`
  ) +
  style("SelaGloss", "Sela Gloss", "", `<w:sz w:val="20"/><w:szCs w:val="20"/>`) +
  style("SelaStanza", "Sela Stanza Heading", `<w:keepNext/>`, `<w:b/><w:sz w:val="20"/><w:szCs w:val="20"/>`) +
  style("SelaStrophe", "Sela Strophe Heading", `<w:keepNext/>`, `<w:i/><w:sz w:val="20"/><w:szCs w:val="20"/>`) +
  style("SelaNote", "Sela Note", `<w:spacing w:before="60" w:after="0"/>`, `<w:sz w:val="18"/><w:szCs w:val="18"/><w:color w:val="555555"/>`) +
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
export const modelToDocx = (model: ExportModel, date = new Date()): Uint8Array =>
  zip(
    [
      { name: "[Content_Types].xml", data: CONTENT_TYPES },
      { name: "_rels/.rels", data: ROOT_RELS },
      { name: "docProps/core.xml", data: coreXml(model.caption, date) },
      { name: "word/document.xml", data: documentXml(model) },
      { name: "word/_rels/document.xml.rels", data: DOC_RELS },
      { name: "word/styles.xml", data: stylesXml() },
    ],
    date
  );

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
