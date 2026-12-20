import { describe, expect, it } from "vitest";
import type { ColorData, LayerDef, StudyMetadata, WordProps } from "@/lib/data";
import { buildStudyView, DEFAULT_STUDY_EXPORT_OPTIONS, noteParagraphs, type StudyExportOptions } from "./study";
import { studyToPrintHtml } from "./print";
import { buildSlides, fitText, slidesToHtml, slidesToPptx } from "./slides";

// Ps 1:1a–1b and 1:2a, one word per gloss; a new line at each `true`.
const words: [string, string, number, boolean][] = [
  ["אַשְׁרֵי־", "Blessed [is]", 1, true], ["הָאִישׁ", "the man", 1, false],
  ["אֲשֶׁר", "who", 1, true], ["לֹא", "not", 1, false], ["הָלַךְ", "does walk", 1, false],
  ["כִּי", "For", 2, true], ["אִם", "but", 2, false], ["בְּתוֹרַת", "in the law of", 2, false],
];
const bible = (): WordProps[] =>
  words.map(([wlcWord, gloss, verse, newLine], i) => ({ wordId: 100 + i, chapter: 1, verse, wlcWord, gloss, newLine, strongNumber: 0, ETCBCgloss: undefined, metadata: {} }) as unknown as WordProps);

const layers: LayerDef[] = [
  { id: 0, name: "Main reading", fill: "#3C50E0", border: "", text: "" },
  { id: 1, name: "Chiastic reading", fill: "#7048E8", border: "", text: "" },
];

const metadata = (): StudyMetadata => ({
  words: {
    100: { stanzaMd: { title: "The two ways" } },
    102: { color: { fill: "#E3E6F7" } },
    104: { color: { border: "#C2185B", text: "#B42318" } },
    105: { stropheDiv: true, stropheMd: { color: { fill: "#EEF4FF", border: "#3C50E0" } } },
  },
  layerWordMaps: { "1": { 102: { stropheDiv: true }, 106: { color: { fill: "#D0EBFF" } } } },
  activeLayerId: 0,
  colorLabels: { "0": { "fill|#E3E6F7": "Places", "sborder|#3C50E0": "The way chosen" }, highlights: { "syntax:fill|#F8BBD0": "Verbs" } },
});

const notes = JSON.stringify({
  main: "",
  layerNotes: { "0": { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Two ways side by side." }] }] } },
  layerStrophes: { "0": [
    { title: "What he refuses", text: { type: "doc", content: [
      { type: "paragraph", content: [{ type: "text", text: "What he refuses" }] },
      { type: "paragraph", content: [{ type: "text", text: "Walk, stand, sit." }] }] }, firstWordId: 100, lastWordId: 104 },
  ] },
});

const view = (opts: Partial<StudyExportOptions> = {}, highlights = new Map<number, ColorData>()) =>
  buildStudyView({
    bibleData: bible(), metadata: metadata(), notes, layers, activeLayerId: 0, highlights,
    book: "psalms", passage: "Ps 1:1–2", vocalization: "full",
    options: { ...DEFAULT_STUDY_EXPORT_OPTIONS, layerIds: [0], ...opts },
  });

describe("study view", () => {
  it("lays out each chosen layer by its own divisions", () => {
    const v = view({ layerIds: [0, 1] });
    expect(v.layers.map((l) => l.name)).toEqual(["Main reading", "Chiastic reading"]);
    expect(v.layers[0].stanzas[0].strophes.map((s) => s.lines.length)).toEqual([2, 1]);
    expect(v.layers[1].stanzas[0].strophes.map((s) => s.lines.length)).toEqual([1, 2]);
  });

  it("does not touch the words the passage on screen uses", () => {
    const data = bible();
    buildStudyView({ bibleData: data, metadata: metadata(), notes, layers, activeLayerId: 0, highlights: new Map(), book: "psalms", passage: "", vocalization: "full",
      options: { ...DEFAULT_STUDY_EXPORT_OPTIONS, layerIds: [1] } });
    expect(data[2].metadata).toEqual({});
  });

  it("carries titles, notes, colours and verse numbers", () => {
    const L = view().layers[0];
    expect(L.stanzas[0].title).toBe("Stanza 1: The two ways");
    const [s1, s2] = L.stanzas[0].strophes;
    expect(s1.title).toBe("Strophe 1: What he refuses");
    expect(s1.note).toEqual(["Walk, stand, sit."]);
    expect(s2).toMatchObject({ title: "Strophe 2", fill: "#EEF4FF", border: "#3C50E0", range: "1:2" });
    const w = s1.lines[1].words;
    expect(w[0].fill).toBe("#E3E6F7");
    expect(w[2]).toMatchObject({ border: "#C2185B", text: "#B42318" });
    expect(s1.lines[0].words[0].verse).toBe(1);
    expect(s2.lines[0].words[0].verse).toBe(2);
    expect(L.note).toEqual(["Two ways side by side."]);
  });

  it("puts Smart Highlights over the layer's colours, as on screen", () => {
    const v = view({}, new Map([[102, { fill: "#F8BBD0", source: "syntax" } as ColorData]]));
    expect(v.layers[0].stanzas[0].strophes[0].lines[1].words[0].fill).toBe("#F8BBD0");
    expect(v.colours).toContainEqual(expect.objectContaining({ scope: "highlights", key: "syntax:fill|#F8BBD0" }));
    expect(v.layers[0].key.map((k) => k.label)).toContain("Verbs");
  });

  it("lists the legend's entries in use, and keys only the named ones", () => {
    const v = view();
    // Colours that always go together are one entry (a named colour names it).
    expect(v.colours.map((c) => `${c.scope}/${c.key}`)).toEqual(["0/fill|#E3E6F7", "0/border|#C2185B", "0/sborder|#3C50E0"]);
    expect(v.colours[1].members.map((m) => m.kind)).toEqual(["border", "text"]);
    expect(v.layers[0].key.map((k) => k.label)).toEqual(["Places", "The way chosen"]);
    expect(view({ colourKey: false }).layers[0].key).toEqual([]);
  });

  it("leaves out what is switched off", () => {
    const L = view({ titles: false, colours: false, stropheNotes: false, layerNotes: false }).layers[0];
    const s1 = L.stanzas[0].strophes[0];
    expect(s1.title).toBe("");
    expect(s1.note).toEqual([]);
    expect(s1.lines[1].words[0].fill).toBeUndefined();
    expect(L.note).toEqual([]);
  });

  it("reads notes with lists as paragraphs", () => {
    expect(noteParagraphs({ type: "doc", content: [{ type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }] }] }] })).toEqual(["• one"]);
    expect(noteParagraphs("plain text")).toEqual(["plain text"]);
  });
});

describe("print page", () => {
  it("is a printable page with the boxes, key, notes and credit", () => {
    const html = studyToPrintHtml(view(), { paper: "a4", sideBySide: false, notesAt: "margin", show: "both", title: "Psalm 1" });
    expect(html).toContain("@page{size:A4 portrait");
    expect(html).toContain('lang="he" dir="rtl">אֲשֶׁר</span>');
    expect(html).toContain("background:#E3E6F7");
    expect(html).toContain("Walk, stand, sit.");
    expect(html).toContain("<b>Key</b>");
    expect(html).toContain("Discovery Bible");
    expect(html).not.toContain("<script");
  });

  it("goes landscape for layers side by side, and escapes text", () => {
    const v = view({ layerIds: [0, 1] });
    v.layers[0].name = "A <b>";
    const html = studyToPrintHtml(v, { paper: "letter", sideBySide: true, notesAt: "margin", show: "hebrew", title: "T" });
    expect(html).toContain("letter landscape");
    expect(html).toContain("A &lt;b&gt;");
    expect(html).not.toContain("Discovery Bible");
  });
});

describe("slides", () => {
  it("sizes headings to fit their box instead of letting them overflow", () => {
    // short: full size
    expect(fitText("Strophe 1", 8.9, 0.65, 28, 14, 0.58)).toEqual({ text: "Strophe 1", size: 28 });
    // long: smaller, and its lines fit the box's height
    const long = "Strophe 1: title long long long long long long (4 of 4)";
    const fit = fitText(long, 8.9, 0.65, 28, 14, 0.58);
    expect(fit.text).toBe(long);
    expect(fit.size).toBeLessThan(28);
    const lines = Math.ceil((long.length * fit.size * 0.58) / 72 / (8.9 * 0.9));
    expect((lines * fit.size * 1.2) / 72).toBeLessThanOrEqual(0.65);
    // far too long: cut short at the smallest size
    const cut = fitText("x ".repeat(400), 8.9, 0.65, 28, 14, 0.58);
    expect(cut.size).toBe(14);
    expect(cut.text.endsWith("…")).toBe(true);
  });

  it("keeps a long strophe title on the slide", () => {
    const v = view();
    v.layers[0].stanzas[0].strophes[0].title = "What he refuses, and the long road of the wicked who walk, stand and sit";
    const slides = buildSlides(v, { per: "strophe", notes: "speaker", show: "both", title: "Psalm 1" });
    const head = slides[1].shapes[0];
    expect(head.type === "text" && head.size).toBeLessThan(28);
  });

  it("makes a title slide, a slide per strophe and a notes slide", () => {
    const slides = buildSlides(view(), { per: "strophe", notes: "speaker", show: "both", title: "Psalm 1" });
    expect(slides.map((s) => s.label)).toEqual(["Title", "Strophe 1: What he refuses", "Strophe 2", "Main reading: notes"]);
    expect(slides[1].speakerNotes).toBe("Walk, stand, sit.");
    const words = slides[1].shapes.filter((s) => s.type === "word");
    expect(words).toHaveLength(5);
    // right to left: the line's first word is furthest right
    const line2 = words.slice(2);
    expect(line2[0].x).toBeGreaterThan(line2[1].x);
    // everything stays on the slide
    slides.forEach((s) => s.shapes.forEach((sh) => {
      expect(sh.x).toBeGreaterThanOrEqual(0);
      expect(sh.x + sh.w).toBeLessThanOrEqual(13.34);
      expect(sh.y + sh.h).toBeLessThanOrEqual(7.5);
    }));
  });

  it("puts notes on the slide when asked, and one slide per stanza", () => {
    const onSlide = buildSlides(view(), { per: "strophe", notes: "slide", show: "both", title: "P" })[1];
    expect(onSlide.speakerNotes).toBe("");
    expect(onSlide.shapes.some((s) => s.type === "text" && s.text === "Walk, stand, sit.")).toBe(true);
    const stanza = buildSlides(view(), { per: "stanza", notes: "speaker", show: "both", title: "P" });
    expect(stanza.map((s) => s.label)).toEqual(["Title", "Stanza 1: The two ways", "Main reading: notes"]);
    expect(stanza[1].shapes.some((s) => s.type === "text" && s.text === "Main reading · 1:1a–2")).toBe(true);
  });

  it("carries a long strophe on over several slides at a readable size, its boxes around its words", () => {
    const v = view();
    const s = v.layers[0].stanzas[0].strophes[0];
    s.lines = Array.from({ length: 12 }, () => s.lines[1]);
    const slides = buildSlides(v, { per: "strophe", notes: "speaker", show: "both", title: "P" });
    const parts = slides.filter((x) => x.label.startsWith("Strophe 1"));
    expect(parts.length).toBeGreaterThan(1);
    expect(parts[0].label).toBe(`Strophe 1: What he refuses (1 of ${parts.length})`);
    expect(parts[0].speakerNotes).toBe("Walk, stand, sit.");
    expect(parts[1].speakerNotes).toBe("");
    expect(parts.reduce((n, p) => n + p.shapes.filter((x) => x.type === "word").length, 0)).toBe(12 * 3);
    parts.forEach((p) => {
      expect(p.scale).toBeGreaterThanOrEqual(0.69);
      const box = p.shapes.find((x) => x.type === "box")!;
      p.shapes.filter((x) => x.type === "word").forEach((w) => {
        expect(w.y).toBeGreaterThanOrEqual(box.y);
        expect(w.y + w.h).toBeLessThanOrEqual(box.y + box.h);
      });
      expect(Math.max(...p.shapes.map((sh) => sh.y + sh.h))).toBeLessThanOrEqual(7.5 - 0.6 + 0.01);
    });
  });

  it("puts as many strophes on a stanza slide as fit, then goes on", () => {
    const v = view();
    const z = v.layers[0].stanzas[0];
    z.strophes = [z.strophes[0], { ...z.strophes[0], title: "Strophe 3" }, { ...z.strophes[0], title: "Strophe 4" }, z.strophes[1]];
    const slides = buildSlides(v, { per: "stanza", notes: "speaker", show: "both", title: "P" }).filter((x) => x.label.startsWith("Stanza"));
    expect(slides.length).toBeGreaterThan(1);
    slides.forEach((p) => expect(p.scale).toBeGreaterThanOrEqual(0.69));
  });

  it("writes a PowerPoint file with speaker notes", async () => {
    const slides = buildSlides(view(), { per: "strophe", notes: "speaker", show: "both", title: "Psalm 1" });
    const buf = (await slidesToPptx(slides, "Psalm 1", "nodebuffer")) as Buffer;
    const JSZip = (await import("jszip")).default;
    const zip = await JSZip.loadAsync(buf);
    const names = Object.keys(zip.files);
    expect(names.filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))).toHaveLength(4);
    expect(names.some((n) => /notesSlide/.test(n))).toBe(true);
    const slide2 = await zip.file("ppt/slides/slide2.xml")!.async("string");
    expect(slide2).toContain("אֲשֶׁר");
    expect(slide2).toContain('rtl="1"');
    // every shape's id is unique across the deck, not only within its slide
    const ids: string[] = [];
    for (const n of names.filter((x) => /^ppt\/slides\/slide\d+\.xml$/.test(x)))
      ids.push(...[...(await zip.file(n)!.async("string")).matchAll(/<p:cNvPr id="(\d+)"/g)].map((m) => m[1]));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("prints one slide a page for a PDF, positioned as in the deck", () => {
    const slides = buildSlides(view(), { per: "strophe", notes: "speaker", show: "both", title: "Psalm 1" });
    const html = slidesToHtml(slides, "Psalm 1 <x>");
    expect(html).toContain("@page{size:13.333in 7.5in;margin:0}");
    expect(html.match(/<section class="slide">/g)).toHaveLength(slides.length);
    expect(html).toContain('dir="rtl" lang="he"');
    expect(html).toContain("Psalm 1 &lt;x&gt;");
    expect(html).not.toContain("Walk, stand, sit."); // speaker notes stay out
  });
});

describe("colours as letters", () => {
  it("replaces colours with letters and keys the named colours", () => {
    const v = view({ marks: "letters" });
    const L = v.layers[0];
    const [s1, s2] = L.stanzas[0].strophes;
    const ws = s1.lines.flatMap((l) => l.words);
    expect(ws.every((w) => !w.fill && !w.border)).toBe(true);
    expect(ws.find((w) => w.id === 102)!.letters).toEqual(["a"]);
    // A border and text colour that always go together: one entry, one letter.
    expect(ws.find((w) => w.id === 104)!.letters).toEqual(["b"]);
    expect(s2.letters).toEqual(["c"]);
    expect(s2.fill).toBeUndefined();
    // The key: named entries only; every entry still has its letter.
    expect(L.key.map((k) => `${k.letter} ${k.label}`)).toEqual(["a Places", "c The way chosen"]);
    expect(Object.values(v.letters).sort()).toEqual(["a", "b", "c"]);
  });

  it("sets the letters in the print page and on the slides", () => {
    const v = view({ marks: "letters" });
    const html = studyToPrintHtml(v, { paper: "letter", sideBySide: false, notesAt: "margin", show: "both", title: "T", letterStyle: "sub" });
    expect(html).toContain('<span class="lt sub" dir="ltr">b</span>');
    expect(html).toContain('<b class="kl">a</b>Places');
    const slides = buildSlides(v, { per: "strophe", notes: "speaker", show: "both", title: "T", letterStyle: "paren" });
    const word = slides[1].shapes.find((s) => s.type === "word" && s.letters);
    expect(word && word.type === "word" && word.letters).toBe("(a)");
    expect(slides[2].shapes.some((s) => s.type === "text" && s.text === "(c)")).toBe(true);
  });
});

describe("choosing strophes", () => {
  it("leaves out strophes by number and keeps the others' numbers", () => {
    const v = view({ exclude: { "0": [1] } });
    const strophes = v.layers[0].stanzas.flatMap((z) => z.strophes);
    expect(strophes.map((s) => [s.no, s.title])).toEqual([[2, "Strophe 2"]]);
  });
});

describe("uniform boxes, attribution and the spotlight", () => {
  it("draws uniform boxes with the study's indents, and tags colours for the spotlight", () => {
    const md = metadata();
    md.words[102] = { ...md.words[102], indent: 1 };
    const v = buildStudyView({ bibleData: bible(), metadata: md, notes, layers, activeLayerId: 0, highlights: new Map(), book: "psalms", passage: "", vocalization: "full",
      options: { ...DEFAULT_STUDY_EXPORT_OPTIONS, layerIds: [0], uniform: true } });
    const w = v.layers[0].stanzas[0].strophes[0].lines[1].words[0];
    expect(w).toMatchObject({ indent: 1, marks: ["0/fill|#E3E6F7"] });
    const html = studyToPrintHtml(v, { paper: "letter", sideBySide: false, notesAt: "margin", show: "both", title: "T", uniform: true, credit: true });
    expect(html).toContain('<span class="w u ind" aria-hidden="true"></span><span class="w u" data-w="102" data-c="0/fill|#E3E6F7"');
    expect(html).toContain("Prepared with Sela.");
    expect(studyToPrintHtml(v, { paper: "letter", sideBySide: false, notesAt: "margin", show: "both", title: "T" })).not.toContain("Prepared with Sela");
    const slides = buildSlides(v, { per: "strophe", notes: "speaker", show: "both", title: "T", uniform: true, credit: true });
    const words = slides[1].shapes.filter((s) => s.type === "word");
    expect(new Set(words.map((s) => s.w.toFixed(4))).size).toBe(1);
    expect(words.some((s) => s.type === "word" && s.marks?.includes("0/fill|#E3E6F7"))).toBe(true);
    expect(slides[0].shapes.some((s) => s.type === "text" && s.text === "Prepared with Sela.")).toBe(true);
  });
});

describe("the slides' Hebrew font", () => {
  it("names SBL Hebrew by default, or Noto Serif Hebrew for Google Slides", async () => {
    const slides = buildSlides(view(), { per: "strophe", notes: "speaker", show: "both", title: "T" });
    const read = async (font?: "sbl" | "noto") => {
      const buf = (await slidesToPptx(slides, "T", "nodebuffer", font)) as Buffer;
      const JSZip = (await import("jszip")).default;
      const zip = await JSZip.loadAsync(buf);
      return zip.file("ppt/slides/slide2.xml")!.async("string");
    };
    expect(await read()).toContain('typeface="SBL Hebrew"');
    const noto = await read("noto");
    expect(noto).toContain('typeface="Noto Serif Hebrew"');
    expect(noto).not.toContain('typeface="SBL Hebrew"');
    const html = slidesToHtml(slides, "T", "https://sela.test", "noto");
    expect(html).toContain("url('https://sela.test/fonts/NotoSerifHebrew-Regular.woff2') format('woff2')");
    expect(html).toContain("font-family:'Sela Noto Serif Hebrew','Noto Serif Hebrew'");
  });
});

describe("labels in the exports", () => {
  const labelled = (): StudyMetadata => ({
    ...metadata(),
    labels: { "0": [
      { id: "a", text: "A", note: "The man", on: "words", words: [100, 101] },
      { id: "b", text: "B", on: "line", words: [102] },
      { id: "c", text: "C′", note: "The law", on: "strophe", words: [105] },
      { id: "d", text: "Inclusio", on: "stanza", words: [100] },
    ] },
  });
  const v = (opts: Partial<StudyExportOptions> = {}) =>
    buildStudyView({
      bibleData: bible(), metadata: labelled(), notes, layers, activeLayerId: 0, highlights: new Map(),
      book: "psalms", passage: "Ps 1:1–2", vocalization: "full", options: { ...DEFAULT_STUDY_EXPORT_OPTIONS, layerIds: [0], ...opts },
    });

  it("puts them on the run's last word, the line, the strophe and the stanza, with a key of those with a note", () => {
    const L = v().layers[0];
    const [s1, s2] = L.stanzas[0].strophes;
    expect(s1.lines[0].words.map((w) => w.tags ?? null)).toEqual([null, ["A"]]);
    expect(s1.lines[1].tags).toEqual(["B"]);
    expect(s2.tags).toEqual(["C′"]);
    expect(L.stanzas[0].tags).toEqual(["Inclusio"]);
    expect(L.labelKey).toEqual([{ text: "A", note: "The man" }, { text: "C′", note: "The law" }]);
    expect(v({ labels: false }).layers[0].labelKey).toBeUndefined();
  });

  it("draws them in print and on slides (and in the .pptx)", async () => {
    const html = studyToPrintHtml(v(), { paper: "letter", sideBySide: false, notesAt: "margin", show: "both", title: "Psalm 1" });
    expect(html).toContain('<span class="tg on" dir="ltr">A</span>');
    expect(html).toContain("<b>Labels</b>");
    expect(html).toMatch(/<h3><span class="tg" dir="ltr">Inclusio<\/span>Stanza 1: The two ways/);
    const slides = buildSlides(v(), { per: "strophe", notes: "speaker", show: "both", title: "Psalm 1" });
    const tags = slides.flatMap((s) => s.shapes).filter((s) => s.type === "tag").map((s) => (s as { text: string }).text);
    expect(tags).toEqual(expect.arrayContaining(["A", "B", "C′", "Inclusio"]));
    expect(slidesToHtml(slides, "Psalm 1")).toContain(">C′</div>");
    const { default: JSZip } = await import("jszip");
    const zip = await JSZip.loadAsync((await slidesToPptx(slides, "Psalm 1", "nodebuffer")) as Buffer);
    const xml = (await Promise.all(Object.keys(zip.files).filter((p) => /slides\/slide\d+\.xml$/.test(p)).map((p) => zip.file(p)!.async("string")))).join("");
    expect(xml).toContain("<a:t>Inclusio</a:t>");
  });
});

describe("figure", () => {
  const fig = async (opts: Partial<import("./figure").FigureOptions> = {}, vopts: Partial<StudyExportOptions> = {}, meta?: StudyMetadata) => {
    const { buildFigure } = await import("./figure");
    const v = buildStudyView({
      bibleData: bible(), metadata: meta ?? metadata(), notes, layers, activeLayerId: 0, highlights: new Map(),
      book: "psalms", passage: "Ps 1:1–2", vocalization: "full", options: { ...DEFAULT_STUDY_EXPORT_OPTIONS, layerIds: [0], ...vopts },
    });
    return buildFigure(v, { width: 468, show: "both", size: 14, refs: true, boxes: true, titles: true, uniform: false, grey: false, outline: false, sideBySide: false, letterStyle: "sup", caption: "Figure 1. The structure of Ps 1:1–2.", credit: false, ...opts });
  };
  type It = import("./figure").FigureItem;
  const flat = (items: It[]): It[] => items.flatMap((i) => (i.t === "group" ? flat(i.items) : [i]));
  const words = (items: It[]): It[] => items.flatMap((i) => (i.t === "group" ? (i.data.w !== undefined ? [i] : words(i.items)) : []));
  const boxOf = (g: It) => (g.t === "group" ? (g.items[0] as Extract<It, { t: "rect" }>) : null)!;

  it("lays out every word right to left in the width, with the study's colours, and a caption", async () => {
    const f = await fig();
    const ws = words(f.items);
    expect(ws).toHaveLength(8);
    const all = flat(f.items);
    expect(Math.max(...all.filter((i): i is Extract<It, { t: "rect" }> => i.t === "rect").map((r) => r.x + r.w))).toBeLessThanOrEqual(f.width);
    // In a line, each word to the left of the one before.
    const [a, b] = ws.map(boxOf);
    expect(b.x).toBeLessThan(a.x);
    expect(ws.map(boxOf).some((r) => r.fill === "#E3E6F7")).toBe(true);
    expect(all.some((i) => i.t === "text" && i.text === "Figure 1." && i.bold)).toBe(true);
  });

  it("makes boxes one width with indents, greys colours, and can set the labels in an indented margin", async () => {
    const meta = { ...metadata(), labels: { "0": [{ id: "a", text: "A", on: "line" as const, words: [100] }, { id: "b", text: "B", on: "line" as const, words: [102] }, { id: "c", text: "A′", note: "Torah", on: "line" as const, words: [105] }] } };
    meta.words[103] = { ...(meta.words[103] ?? {}), indent: 2 };
    const f = await fig({ uniform: true, grey: true, outline: true }, { uniform: true }, meta);
    const ws = words(f.items).map(boxOf);
    expect(new Set(ws.map((r) => Math.round(r.w))).size).toBe(1);
    expect(ws.some((r) => r.fill === "#E3E6F7")).toBe(false);
    const tags = flat(f.items).filter((i): i is Extract<It, { t: "tag" }> => i.t === "tag");
    const x = (t: string) => tags.find((g) => g.text === t)!.x;
    expect(x("B")).toBeGreaterThan(x("A"));
    expect(x("A′")).toBe(x("A"));
    expect(tags.filter((g) => g.text === "A′")).toHaveLength(2); // in the margin and in the key
  });

  it("puts layers side by side, and writes an SVG with the Hebrew and the figure's size", async () => {
    const { figureToSvg } = await import("./figure");
    const f = await fig({ sideBySide: true }, { layerIds: [0, 1] });
    const layerGroups = (f.items[0] as Extract<It, { t: "group" }>).items.filter((i) => i.t === "group" && i.data.layer !== undefined);
    expect(layerGroups).toHaveLength(2);
    const svg = figureToSvg(f, { data: false });
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="[\d.]+pt"/);
    expect(svg).toContain('direction="rtl"');
    expect(svg).toContain("Main reading");
    expect(svg).not.toContain("data-w");
    expect(figureToSvg(f, { data: true })).toContain('data-w="100"');
  });
});
