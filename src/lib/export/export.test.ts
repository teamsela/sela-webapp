import { describe, expect, it } from "vitest";
import type { PassageProps, WordProps } from "@/lib/data";
import { bookAbbreviation, formatRange, formatVerses, letterLines } from "./references";
import { DEFAULT_EXPORT_OPTIONS, GLOSS_CREDIT, buildExportModel, keyText, type ExportOptions } from "./model";
import { crc32, zip } from "./zip";
import { documentXml, modelToDocx, stylesXml } from "./docx";
import { modelToHtml, modelToText } from "./clipboard";

const span = (c1: number, v1: number, c2 = c1, v2 = v1) => ({ first: { chapter: c1, verse: v1 }, last: { chapter: c2, verse: v2 } });

describe("references", () => {
  it("abbreviates books in SBL and Sage style", () => {
    expect(bookAbbreviation("psalms", "sbl")).toBe("Ps");
    expect(bookAbbreviation("psalms", "sage")).toBe("Ps.");
    expect(bookAbbreviation("1 samuel", "sage")).toBe("1 Sam.");
    expect(bookAbbreviation("ruth", "sage")).toBe("Ruth");
  });

  it("letters the lines within each verse, and leaves a one-line verse unlettered", () => {
    // v1 on three lines, the third running into v2; v2 ends on the next line; v3 alone.
    const pts = letterLines([span(1, 1), span(1, 1), span(1, 1, 1, 2), span(1, 2), span(1, 3)]);
    const refs = pts.map((p) => formatRange(p.start, p.end, "sbl"));
    expect(refs).toEqual(["1:1a", "1:1b", "1:1c–2a", "1:2b", "1:3"]);
    expect(formatVerses(pts[0].start, pts[1].end, "sbl")).toBe("v. 1a–b");
    expect(formatVerses(pts[2].start, pts[3].end, "sbl")).toBe("vv. 1c–2b");
  });

  it("writes Sage references with full stops and hyphens", () => {
    const pts = letterLines([span(1, 1), span(1, 1, 1, 2), span(1, 2)]);
    expect(formatRange(pts[1].start, pts[1].end, "sage")).toBe("1.1b-2a");
  });

  it("writes ranges across chapters in full", () => {
    expect(formatRange({ chapter: 1, verse: 6, letter: "" }, { chapter: 2, verse: 3, letter: "" }, "sbl")).toBe("1:6–2:3");
  });
});

let id = 0;
const word = (verse: number, wlcWord: string, gloss: string, extra: Partial<WordProps> = {}): WordProps =>
  ({ wordId: ++id, stanzaId: 0, stropheId: 0, lineId: 0, chapter: 1, verse, strongNumber: 0, wlcWord, gloss, ETCBCgloss: undefined, metadata: {}, newLine: false, ...extra }) as WordProps;

const passage = (): PassageProps => ({
  stanzaCount: 2,
  stropheCount: 2,
  stanzaProps: [
    {
      stanzaId: 0,
      metadata: { title: "The two ways" },
      strophes: [
        {
          stropheId: 0,
          metadata: {},
          lines: [
            { lineId: 0, words: [word(1, "אַ֥שְֽׁרֵי", "Blessed"), word(1, "הָאִ֗ישׁ", "the man")] },
            { lineId: 1, words: [word(1, "לֹ֤א", "not"), word(2, "כִּ֤י", "but", { metadata: { glossOverride: "rather" } })] },
            { lineId: 2, words: [word(2, "בְּתוֹרַ֥ת", "in the law")] },
          ],
        },
      ],
    },
    {
      stanzaId: 1,
      metadata: {},
      strophes: [{ stropheId: 1, metadata: {}, lines: [{ lineId: 3, words: [word(3, "וְֽהָיָ֗ה", "And he will be")] }] }],
    },
  ],
} as unknown as PassageProps);

const build = (options: Partial<ExportOptions> = {}) =>
  buildExportModel({
    passage: passage(),
    book: "psalms",
    layerName: "Main",
    stropheTitle: (sid) => (sid === 0 ? "The righteous" : ""),
    options: { ...DEFAULT_EXPORT_OPTIONS, ...options },
  });

describe("export model", () => {
  it("lays out stanzas, strophes and lines with references", () => {
    const m = build();
    expect(m.caption).toBe("Table 1. The structure of Ps 1:1–3 (Main)");
    expect(m.stanzas[0].heading).toBe("Stanza 1: The two ways (vv. 1a–2b)");
    expect(m.stanzas[0].strophes[0].heading).toBe("Strophe 1: The righteous (vv. 1a–2b)");
    expect(m.stanzas[1].heading).toBe("Stanza 2 (v. 3)");
    expect(m.stanzas[0].strophes[0].lines.map((l) => l.ref)).toEqual(["1:1a", "1:1b–2a", "1:2b"]);
  });

  it("marks where a verse begins mid-line, and uses the user's gloss edits", () => {
    const line = build().stanzas[0].strophes[0].lines[1];
    expect(line.crossesVerse).toBe(true);
    expect(line.hebrew).toEqual([{ text: "לא" }, { text: "כי", verse: "2" }]);
    expect(line.gloss).toEqual([{ text: "not" }, { text: "rather", verse: "2" }]);
  });

  it("keeps vowel points only when asked, and never cantillation", () => {
    const pointed = build({ pointed: true }).stanzas[0].strophes[0].lines[0].hebrew[0].text;
    expect(pointed).toContain("ַ"); // patah
    expect(pointed).not.toContain("֥"); // merkha
    expect(build().stanzas[0].strophes[0].lines[0].hebrew[0].text).toBe("אשרי האיש");
  });

  it("credits the Discovery Bible glosses, and drops them when the column is off", () => {
    expect(build().notes).toContain(GLOSS_CREDIT);
    const bare = build({ gloss: false });
    expect(bare.notes).not.toContain(GLOSS_CREDIT);
    expect(bare.stanzas[0].strophes[0].lines[0].gloss).toEqual([]);
  });

  it("follows the Sage style and the title options", () => {
    const m = build({ style: "sage", stropheTitles: false, untitledStanzas: "none" });
    expect(m.passageRef).toBe("Ps. 1.1-3");
    expect(m.stanzas[0].strophes[0].heading).toBe("");
    expect(m.stanzas[1].heading).toBe("");
    expect(m.stanzas[0].strophes[0].lines[1].ref).toBe("1.1b-2a");
  });
});

/** Reads the stored entries back out of a ZIP. */
const unzip = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = new Map<string, Uint8Array>();
  let at = 0;
  while (view.getUint32(at, true) === 0x04034b50) {
    const crc = view.getUint32(at + 14, true);
    const size = view.getUint32(at + 18, true);
    const nameLen = view.getUint16(at + 26, true);
    const extraLen = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 30, at + 30 + nameLen));
    const data = bytes.subarray(at + 30 + nameLen + extraLen, at + 30 + nameLen + extraLen + size);
    expect(crc32(data)).toBe(crc);
    out.set(name, data);
    at += 30 + nameLen + extraLen + size;
  }
  return out;
};

describe("zip", () => {
  it("computes the standard CRC-32", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("writes entries that read back intact, with an end record", () => {
    const bytes = zip([{ name: "a.txt", data: "hello" }, { name: "dir/ב.xml", data: "<x/>" }]);
    const files = unzip(bytes);
    expect(new TextDecoder().decode(files.get("a.txt")!)).toBe("hello");
    expect(new TextDecoder().decode(files.get("dir/ב.xml")!)).toBe("<x/>");
    const end = new DataView(bytes.buffer).getUint32(bytes.length - 22, true);
    expect(end).toBe(0x06054b50);
  });
});

describe("docx", () => {
  it("is a package with the Word parts", () => {
    const files = unzip(modelToDocx(build()));
    expect([...files.keys()]).toEqual(
      expect.arrayContaining(["[Content_Types].xml", "_rels/.rels", "word/document.xml", "word/styles.xml", "word/_rels/document.xml.rels"])
    );
  });

  it("writes a right-to-left Hebrew table with headings across it and raised verse numbers", () => {
    const xml = documentXml(build());
    expect(xml).toContain('<w:pStyle w:val="SelaHebrew"/>');
    expect(xml).toContain("<w:rtl/>");
    expect(xml).toContain('<w:gridSpan w:val="3"/>');
    expect(xml).toContain('<w:vertAlign w:val="superscript"/>');
    expect(xml).toContain("<w:tblHeader/>");
    expect(xml).toContain("Discovery Bible");
    expect(xml.match(/<w:gridCol /g)).toHaveLength(3);
    expect(documentXml(build({ gloss: false })).match(/<w:gridCol /g)).toHaveLength(2);
  });

  it("escapes text", () => {
    const m = buildExportModel({
      passage: passage(), book: "psalms", stropheTitle: () => "A & <B>", options: DEFAULT_EXPORT_OPTIONS,
    });
    expect(documentXml(m)).toContain("A &amp; &lt;B&gt;");
  });
});

describe("clipboard", () => {
  it("copies an HTML table with right-to-left Hebrew cells and the credit", () => {
    const html = modelToHtml(build());
    expect(html).toContain('<td dir="rtl" lang="he"');
    expect(html).toContain("<sup>2</sup>כי");
    expect(html).toContain('colspan="3"');
    expect(html).toContain("Discovery Bible");
  });

  it("copies plain text with one row per line", () => {
    const text = modelToText(build());
    expect(text).toContain("1:1b–2a\tלא [2] כי\tnot [2] rather");
  });
});

describe("colours", () => {
  const coloured = () => {
    const p = passage();
    const s = p.stanzaProps[0].strophes[0];
    s.metadata = { color: { fill: "#FFEAEA", border: "#E0001B" } };
    const [w1, w2] = s.lines[0].words;
    w1.metadata = { color: { fill: "#c5cae9", border: "#303F9F", text: "#1A237E" } };
    w2.metadata = { color: { fill: "#FFFFFF", border: "#D9D9D9" } }; // white fill, resting grey: no colour
    return p;
  };
  const make = (options: Partial<ExportOptions>, wordColor?: (id: number) => any) =>
    buildExportModel({ passage: coloured(), book: "psalms", stropheTitle: () => "", wordColor, options: { ...DEFAULT_EXPORT_OPTIONS, ...options } });

  it("leaves colours out by default", () => {
    const m = make({});
    expect(m.stanzas[0].strophes[0].color).toBeUndefined();
    expect(m.stanzas[0].strophes[0].lines[0].hebrew).toEqual([{ text: "אשרי האיש" }]);
  });

  it("carries strophe colours only, when asked", () => {
    const m = make({ colours: "strophes" });
    expect(m.stanzas[0].strophes[0].color).toEqual({ fill: "FFEAEA", border: "E0001B" });
    expect(m.stanzas[0].strophes[0].lines[0].hebrew[0].color).toBeUndefined();
    expect(m.stanzas[1].strophes[0].color).toBeUndefined();
  });

  it("gives each coloured word its own run, in Hebrew and gloss, and skips default colours", () => {
    const line = make({ colours: "all" }).stanzas[0].strophes[0].lines[0];
    const c = { fill: "C5CAE9", border: "303F9F", text: "1A237E" };
    // The three colours always go together: one legend entry.
    const ids = ["0/fill|#C5CAE9"];
    expect(line.hebrew).toEqual([{ text: "אשרי", color: c, marks: ids }, { text: "האיש" }]);
    expect(line.gloss).toEqual([{ text: "Blessed", color: c, marks: ids }, { text: "the man" }]);
  });

  it("prefers the colours the passage shows (highlights) over the word's own", () => {
    const line = make({ colours: "all" }, () => ({ fill: "#000" })).stanzas[0].strophes[0].lines[0];
    expect(line.hebrew.every((p) => p.color?.fill === "000000")).toBe(true);
  });

  it("writes word boxes or underlines, highlights and text colour in the Word file", () => {
    const box = documentXml(make({ colours: "all" }));
    expect(box).toContain('<w:color w:val="1A237E"/><w:bdr w:val="single" w:sz="8" w:space="0" w:color="303F9F"/><w:shd w:val="clear" w:color="auto" w:fill="C5CAE9"/><w:rtl/>');
    const under = documentXml(make({ colours: "all", wordBorders: "underline" }));
    expect(under).toContain('<w:u w:val="thick" w:color="303F9F"/>');
    expect(under).not.toContain("<w:bdr ");
  });

  it("for Google Docs, marks outlined words with a raised mark in the outline's colour, keeping their text colour", () => {
    const m = (extra: Partial<ExportOptions>) => buildExportModel({ passage: coloured(), book: "psalms", stropheTitle: () => "", options: { ...DEFAULT_EXPORT_OPTIONS, colours: "all", app: "gdocs", ...extra } });
    const dot = m({});
    expect(dot.options.wordBorders).toBe("mark");
    expect(dot.stanzas[0].strophes[0].lines[0].hebrew[0].color).toEqual({ fill: "C5CAE9", border: "303F9F", text: "1A237E" });
    const xml = documentXml(dot);
    expect(xml).toContain('<w:color w:val="1A237E"/>');
    expect(xml).not.toContain("<w:u ");
    expect(xml).toContain('<w:color w:val="303F9F"/><w:vertAlign w:val="superscript"/></w:rPr><w:t xml:space="preserve">\u25CF</w:t>');
    const html = modelToHtml(dot);
    expect(html).toContain("color:#1A237E");
    expect(html).toContain('<sup style="color:#303F9F;font-family:Arial,Helvetica,sans-serif;font-size:0.7em">\u25CF</sup>');
    expect(modelToHtml(m({ outlineMark: "asterisk" }))).toContain('font-size:0.7em">*</sup>');
    // Marks can be chosen for Word too.
    expect(documentXml(buildExportModel({ passage: coloured(), book: "psalms", stropheTitle: () => "", options: { ...DEFAULT_EXPORT_OPTIONS, colours: "all", wordBorders: "mark" } }))).toContain("\u25CF");
  });

  it("underlines outlined words in the copied table, and its key shows an underline too", () => {
    const labels = { "0": { "border|#303F9F": "Outlined", "fill|#C5CAE9": "Shaded" } };
    const m = (wordBorders: "box" | "underline") =>
      buildExportModel({ passage: coloured(), book: "psalms", stropheTitle: () => "", labels, keySettings: { apart: ["0/fill|#C5CAE9", "0/border|#303F9F", "0/text|#1A237E"] }, options: { ...DEFAULT_EXPORT_OPTIONS, colours: "all", wordBorders } });
    const box = modelToHtml(m("box"));
    expect(box).toContain("border:1px solid #303F9F");
    const under = modelToHtml(m("underline"));
    expect(under).toContain("text-decoration-line:underline");
    expect(under).toContain("-webkit-text-decoration-color:#303F9F");
    expect(under).not.toContain("border:1px solid #303F9F");
    expect(under).toMatch(/text-decoration-color:#303F9F[^"]*;margin-right:4px">abc<\/span>Outlined/);
  });

  it("shades and outlines a coloured strophe's rows in the Word file", () => {
    const xml = documentXml(make({ colours: "strophes" }));
    expect(xml).toContain('<w:top w:val="single" w:sz="12" w:space="0" w:color="E0001B"/>');
    expect(xml).toContain('<w:shd w:val="clear" w:color="auto" w:fill="FFEAEA"/>');
  });

  it("copies coloured words as styled spans", () => {
    const html = modelToHtml(make({ colours: "all" }));
    expect(html).toContain('<span data-c="0/fill|#C5CAE9" style="background:#C5CAE9;color:#1A237E;border:1px solid #303F9F;padding:0 1px">אשרי</span> האיש');
    expect(html).toContain("border-top:2px solid #E0001B;");
  });

  it("keeps maqaf-joined words together when they are separate runs", () => {
    const p = passage();
    const words = p.stanzaProps[0].strophes[0].lines[0].words;
    words[0].wlcWord = "עַל־";
    words[1].metadata = { color: { fill: "#C5CAE9" } };
    const m = buildExportModel({ passage: p, book: "psalms", stropheTitle: () => "", options: { ...DEFAULT_EXPORT_OPTIONS, colours: "all" } });
    const parts = m.stanzas[0].strophes[0].lines[0].hebrew;
    expect(parts[1]).toMatchObject({ glue: true });
    expect(modelToText(m)).toContain("על־האיש");
  });
});

describe("plain table", () => {
  it("is black text, no shading, rules only at the top, under the header and at the bottom", () => {
    const m = build();
    const xml = documentXml(m);
    expect(xml).not.toContain("<w:shd ");
    expect(xml).not.toContain("<w:insideV");
    expect(xml).toContain('<w:tblBorders><w:top w:val="single" w:sz="8" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="8" w:space="0" w:color="000000"/></w:tblBorders>');
    expect(xml).toContain('<w:bottom w:val="single" w:sz="6" w:space="0" w:color="000000"/>');
    expect(xml).not.toContain("<w:b/></w:rPr><w:t xml:space=\"preserve\">Table 1.");
    expect(stylesXml()).not.toContain("<w:color ");
    expect(m.notes).not.toContain("Prepared with Sela.");
    expect(m.checks.some((c) => c.text.startsWith("Plain table"))).toBe(true);
  });

  it("adds the Sela line only when asked", () => {
    expect(build({ credit: true }).notes).toContain("Prepared with Sela.");
  });

  it("copies the same plain table", () => {
    expect(modelToHtml(build())).not.toContain("background:");
  });
});

describe("choosing strophes", () => {
  it("leaves out strophes by number, keeping the others' numbers and narrowing the reference", () => {
    const m = buildExportModel({
      passage: passage(), book: "psalms", stropheTitle: () => "", exclude: [1],
      options: { ...DEFAULT_EXPORT_OPTIONS },
    });
    expect(m.stanzas).toHaveLength(1);
    expect(m.stanzas[0].heading).toBe("Stanza 2 (v. 3)");
    expect(m.stanzas[0].strophes[0].heading).toMatch(/^Strophe 2/);
    expect(m.caption).toContain("Ps 1:3");
    expect(m.caption).not.toContain("1:1");
  });
});

describe("colours as letters", () => {
  const coloured = () => {
    const p = passage();
    const s = p.stanzaProps[0].strophes[0];
    s.metadata = { color: { fill: "#FFEAEA" } };
    const [w1, w2] = s.lines[0].words;
    w1.metadata = { color: { fill: "#C5CAE9", text: "#1A237E" } };
    w2.metadata = { color: { fill: "#C5CAE9" } };
    return p;
  };
  const make = (options: Partial<ExportOptions> = {}) =>
    buildExportModel({
      passage: coloured(), book: "psalms", stropheTitle: () => "", labels: { "0": { "fill|#C5CAE9": "Places" } },
      options: { ...DEFAULT_EXPORT_OPTIONS, colours: "all", marks: "letters", ...options },
    });

  it("gives each colour a letter, in the order met, with no colours left", () => {
    const m = make();
    const strophe = m.stanzas[0].strophes[0];
    expect(strophe.color).toBeUndefined();
    expect(strophe.letters).toEqual(["a"]);
    expect(strophe.lines[0].hebrew.map(({ marks: _m, ...p }) => p)).toEqual([{ text: "אשרי", letters: ["b", "c"] }, { text: "האיש", letters: ["b"] }]);
    expect(m.lettered.map((k) => [k.letter, k.label])).toEqual([["a", "strophe background colour"], ["b", "Places"], ["c", "text colour"]]);
    // Only named colours go in the key.
    expect(m.key.map((k) => [k.letter, k.label])).toEqual([["b", "Places"]]);
    expect(keyText(m)).toBe("Key: b Places.");
    expect(modelToHtml(m)).toContain("Key: <span style=\"white-space:nowrap\"><b>b</b> Places</span>");
    expect(m.checks.some((c) => /2 letters have no name, so they stay out of the key/.test(c.text))).toBe(true);
  });

  it("leaves the key out when no colour has a name", () => {
    const m = buildExportModel({
      passage: coloured(), book: "psalms", stropheTitle: () => "",
      options: { ...DEFAULT_EXPORT_OPTIONS, colours: "all", marks: "letters" },
    });
    expect(m.key).toEqual([]);
    expect(keyText(m)).toBe("");
    expect(modelToHtml(m)).not.toContain("Key:");
  });

  it("raises, lowers or brackets the letters in Word and on the clipboard", () => {
    expect(documentXml(make())).toMatch(/<w:vertAlign w:val="superscript"\/><\/w:rPr><w:t xml:space="preserve">\u202ab,c\u202c/);
    expect(documentXml(make({ letterStyle: "sub" }))).toContain('<w:vertAlign w:val="subscript"/>');
    expect(documentXml(make({ letterStyle: "paren" }))).toContain("\u202a(b,c)\u202c");
    const html = modelToHtml(make());
    expect(html).toContain('<span dir="ltr" style="unicode-bidi:isolate;"><sup>b,c</sup></span>');
    expect(html).not.toContain("background:#C5CAE9");
    expect(modelToText(make())).toContain("אשרי(b,c) האיש(b)");
  });

  it("letters only the strophes when words are left out", () => {
    const m = make({ colours: "strophes" });
    expect(m.stanzas[0].strophes[0].letters).toEqual(["a"]);
    expect(m.stanzas[0].strophes[0].lines[0].hebrew[0].letters).toBeUndefined();
  });
});

describe("a key in colour", () => {
  const coloured = () => {
    const p = passage();
    p.stanzaProps[0].strophes[0].metadata = { color: { border: "#E0001B" } };
    p.stanzaProps[0].strophes[0].lines[0].words[0].metadata = { color: { fill: "#C5CAE9" } };
    return p;
  };
  const labels = { "0": { "fill|#C5CAE9": "Places", "sborder|#E0001B": "The way refused" } };
  const make = (options: Partial<ExportOptions> = {}) =>
    buildExportModel({ passage: coloured(), book: "psalms", stropheTitle: () => "", labels, highlights: new Map(), options: { ...DEFAULT_EXPORT_OPTIONS, colours: "all", ...options } });

  it("names the colours under the table, with a sample of each", () => {
    const m = make();
    expect(m.stanzas[0].strophes[0].lines[0].hebrew[0].color).toEqual({ fill: "C5CAE9" });
    expect(keyText(m)).toBe("Key: The way refused (strophe outline); Places (background).");
    const html = modelToHtml(m);
    expect(html).toContain("border:2px solid #E0001B\">&nbsp;</span>The way refused");
    expect(html).toContain("background:#C5CAE9;border:1px solid #94A3B8\">&nbsp;</span>Places");
    const xml = documentXml(m);
    expect(xml).toContain('<w:t xml:space="preserve">Key: </w:t>');
    expect(xml).toContain('<w:shd w:val="clear" w:color="auto" w:fill="C5CAE9"/></w:rPr><w:t xml:space="preserve">\u00a0\u00a0\u00a0\u00a0</w:t></w:r><w:r><w:t xml:space="preserve"> Places</w:t>');
  });

  it("leaves the key out when nothing is named", () => {
    const none = buildExportModel({ passage: coloured(), book: "psalms", stropheTitle: () => "", options: { ...DEFAULT_EXPORT_OPTIONS, colours: "all" } });
    expect(keyText(none)).toBe("");
    expect(none.checks.some((c) => /2 colours have no name, so they stay out of the key/.test(c.text))).toBe(true);
  });
});

describe("several tables", () => {
  it("numbers the tables and puts the notes once, after the last", () => {
    const a = buildExportModel({ passage: passage(), book: "psalms", layerName: "Main", stropheTitle: () => "", number: 1, options: DEFAULT_EXPORT_OPTIONS });
    const b = buildExportModel({ passage: passage(), book: "psalms", layerName: "Chiastic", stropheTitle: () => "", number: 2, options: DEFAULT_EXPORT_OPTIONS });
    const html = modelToHtml([a, b]);
    expect(html.indexOf("Table 1. The structure of Ps 1:1–3 (Main)")).toBeLessThan(html.indexOf("Table 2. The structure of Ps 1:1–3 (Chiastic)"));
    expect(html.match(/<table/g)).toHaveLength(2);
    expect(html.match(/Westminster Leningrad Codex/g)).toHaveLength(1);
    expect(html.lastIndexOf("</table>")).toBeLessThan(html.indexOf("Westminster"));
    const xml = documentXml([a, b]);
    expect(xml.match(/<w:tbl>/g)).toHaveLength(2);
    expect(xml.match(/Westminster/g)).toHaveLength(1);
    expect(modelToText([a, b])).toMatch(/Table 1[\s\S]*Table 2[\s\S]*Westminster/);
  });
});

describe("notes, columns, indents and attribution", () => {
  const notes = { strophe: (id: number) => (id === 0 ? ["Walk, stand, sit."] : []), layer: ["Two ways side by side."] };
  const make = (options: Partial<ExportOptions>, p = passage()) =>
    buildExportModel({ passage: p, book: "psalms", stropheTitle: () => "", notes, options: { ...DEFAULT_EXPORT_OPTIONS, ...options } });

  it("puts a strophe's note in a row under it, and the layer's note under the table", () => {
    const m = make({ stropheNotes: true, layerNotes: true });
    expect(m.stanzas[0].strophes[0].note).toEqual(["Walk, stand, sit."]);
    expect(m.stanzas[1].strophes[0].note).toBeUndefined();
    const html = modelToHtml(m);
    expect(html).toContain('<td colspan="3" style="padding:3pt 5pt;vertical-align:top;font-size:9pt;">Walk, stand, sit.</td>');
    expect(html).toContain("<i>Notes.</i> Two ways side by side.");
    expect(documentXml(m)).toContain('<w:t xml:space="preserve">Walk, stand, sit.</w:t>');
    expect(modelToText(m)).toContain("Notes. Two ways side by side.");
    // off by default
    expect(modelToHtml(make({}))).not.toContain("Walk, stand");
  });

  it("can leave out the Hebrew or the gloss column", () => {
    const glossOnly = modelToHtml(make({ hebrew: false }));
    expect(glossOnly).not.toContain(">Hebrew</th>");
    expect(glossOnly).toContain(">Gloss</th>");
    const hebrewOnly = documentXml(make({ gloss: false }));
    expect(hebrewOnly).not.toContain(">Gloss<");
    expect(hebrewOnly).toContain('<w:gridCol w:w="1300"/><w:gridCol w:w="8060"/>');
  });

  it("indents words as Sela's uniform boxes do, with em spaces", () => {
    const p = passage();
    p.stanzaProps[0].strophes[0].lines[1].words[0].metadata = { indent: 2 };
    const m = make({ indents: true }, p);
    expect(m.stanzas[0].strophes[0].lines[1].hebrew[0]).toMatchObject({ indent: 2 });
    expect(modelToText(m)).toContain("1:1b–2a\t\u2003\u2003\u2003\u2003לא");
    expect(modelToHtml(make({}, p))).not.toContain("\u2003");
  });

  it("attributes Sela only when asked, in a professional line", () => {
    expect(make({ credit: true }).notes).toContain("Prepared with Sela.");
    expect(make({}).notes.join(" ")).not.toContain("Sela.");
  });

  it("tags coloured words and strophes with their colours, for the preview's spotlight", () => {
    const p = passage();
    p.stanzaProps[0].strophes[0].metadata = { color: { fill: "#FFEAEA" } };
    p.stanzaProps[0].strophes[0].lines[0].words[0].metadata = { color: { fill: "#C5CAE9" } };
    const m = make({ colours: "all" }, p);
    expect(m.stanzas[0].strophes[0].marks).toEqual(["0/sfill|#FFEAEA"]);
    expect(m.stanzas[0].strophes[0].lines[0].hebrew[0].marks).toEqual(["0/fill|#C5CAE9"]);
    const html = modelToHtml(m);
    expect(html).toContain('<span data-c="0/fill|#C5CAE9" style="background:#C5CAE9">');
    expect(html).toContain('<tr data-c="0/sfill|#FFEAEA">');
    // own colours off: only highlights
    const hl = buildExportModel({ passage: p, book: "psalms", stropheTitle: () => "", ownColours: false, highlights: new Map([[p.stanzaProps[0].strophes[0].lines[0].words[1].wordId, { fill: "#F8BBD0", source: "syntax" as const }]]), options: { ...DEFAULT_EXPORT_OPTIONS, colours: "all" } });
    expect(hl.stanzas[0].strophes[0].color).toBeUndefined();
    expect(hl.lettered.map((e) => e.key)).toEqual(["syntax:fill|#F8BBD0"]);
  });
});

describe("figure PNG resolution", () => {
  it("adds a pHYs chunk after the header", async () => {
    const { withDpi } = await import("./figureFiles");
    const png = new Uint8Array(33 + 12);
    const out = withDpi(png, 600);
    expect(String.fromCharCode(...out.slice(37, 41))).toBe("pHYs");
    expect(new DataView(out.buffer).getUint32(41)).toBe(23622);
    expect(out.length).toBe(png.length + 21);
  });
});

describe("the table's Hebrew font", () => {
  it("names SBL Hebrew by default and Noto Serif Hebrew for Google Docs, in the style and on each Hebrew run", async () => {
    const { modelToHtml } = await import("./clipboard");
    const m = (font?: "sbl" | "noto") => buildExportModel({ passage: passage(), book: "psalms", stropheTitle: () => "", options: { ...DEFAULT_EXPORT_OPTIONS, ...(font === "noto" ? { app: "gdocs" as const } : {}) } });
    expect(documentXml(m())).toContain('<w:rFonts w:ascii="SBL Hebrew" w:hAnsi="SBL Hebrew" w:cs="SBL Hebrew" w:hint="cs"/>');
    expect(documentXml(m("noto"))).toContain('w:cs="Noto Serif Hebrew" w:hint="cs"');
    expect(stylesXml("Noto Serif Hebrew")).toContain('w:cs="Noto Serif Hebrew"');
    expect(modelToHtml(m("noto"))).toContain("font-family:'Noto Serif Hebrew'");
  });
});

describe("figure pictures", () => {
  it("sizes the SVG in pixels before drawing it, and copies at up to 600 dpi", async () => {
    const { atPixelSize, copyDpi } = await import("./figureFiles");
    expect(atPixelSize('<svg xmlns="http://www.w3.org/2000/svg" width="252pt" height="100pt" viewBox="0 0 252 100"><rect/></svg>', 2100, 833)).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" width="2100" height="833" viewBox="0 0 252 100"><rect/></svg>'
    );
    expect(copyDpi(252, 300)).toBe(600);
    const big = copyDpi(476, 1200);
    expect(big).toBeLessThan(600);
    expect((476 / 72) * big * (1200 / 72) * big).toBeLessThanOrEqual(24e6);
  });
});
