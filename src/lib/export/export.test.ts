import { describe, expect, it } from "vitest";
import type { PassageProps, WordProps } from "@/lib/data";
import { bookAbbreviation, formatRange, formatVerses, letterLines } from "./references";
import { DEFAULT_EXPORT_OPTIONS, GLOSS_CREDIT, buildExportModel, type ExportOptions } from "./model";
import { crc32, zip } from "./zip";
import { documentXml, modelToDocx } from "./docx";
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
