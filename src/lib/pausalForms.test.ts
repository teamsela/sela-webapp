import { describe, it, expect } from "vitest";

import { scanAccents } from "@/lib/poeticAccents";
import type { AccentOccurrence } from "@/lib/poeticAccents";
import {
  AccentSpans,
  PAUSAL_WORD_CHOICE,
  PausalToken,
  computePsalmOffsets,
  consonantalSkeleton,
  masoreticVerses,
  parsePausalCatalogue,
  selectPausalTokens,
  tokenStrengths,
} from "@/lib/pausalForms";
import { PAUSAL_FORMS_RAW } from "@/lib/pausalFormsData";

// Build an accent occurrence from the token indices whose marks it claims.
// By default the last claimed token is the head (word it resolves on) and any
// earlier claimed tokens are the lead — with an optional extra `lead` for maqqef
// leaner tokens that carry no mark of their own.
const occ = (claims: number[], head?: number[], lead?: number[]): AccentOccurrence => ({
  lead: lead ?? claims.slice(0, -1),
  head: head ?? claims.slice(-1),
  claims: claims.map((t) => ({ t, i: 0 })),
});

// ════════════════════════════════════════════════════════════════════════════
// parsePausalCatalogue

describe("parsePausalCatalogue", () => {
  it("maps accent names to detector ids and groups multiple records per verse", () => {
    const cat = parsePausalCatalogue(
      ["Ps 1:1 Etnachta", "Ps 1:1 Sof Pasuq", "Ps 1:3 Ole VeYored"].join("\n"),
    );
    expect(cat.get("1:1")).toEqual(new Set(["etnachta", "sof-pasuq"]));
    expect(cat.get("1:3")).toEqual(new Set(["ole-veyored"]));
  });

  it("strips trailing editorial markers (* ? !) before matching", () => {
    const cat = parsePausalCatalogue(
      ["Ps 2:7 Etnachta*", "Ps 3:7 Etnachta?", "Ps 20:4 Etnachta!"].join("\n"),
    );
    expect(cat.get("2:7")).toEqual(new Set(["etnachta"]));
    expect(cat.get("3:7")).toEqual(new Set(["etnachta"]));
    expect(cat.get("20:4")).toEqual(new Set(["etnachta"]));
  });

  it("maps every accent name that occurs in the catalogue", () => {
    const cat = parsePausalCatalogue(
      [
        "Ps 5:12 Pazer",
        "Ps 5:12 Dechi",
        "Ps 119:175 Merkha",
        "Ps 1:1 Revia Mugrash",
        "Ps 1:1 Azla Legarmeh",
        "Ps 1:1 Tsinnor",
        "Ps 1:1 Munach",
        "Ps 1:1 Tarcha",
        "Ps 1:1 Revia",
      ].join("\n"),
    );
    expect(cat.get("5:12")).toEqual(new Set(["pazer", "dechi"]));
    expect(cat.get("119:175")).toEqual(new Set(["merkha"]));
    expect(cat.get("1:1")).toEqual(
      new Set(["revia-mugrash", "azla-legarmeh", "tsinnor", "munach", "tarcha", "revia"]),
    );
  });

  it("skips blank lines and unknown accent names", () => {
    const cat = parsePausalCatalogue(
      ["", "  ", "Ps 1:1 Etnachta", "Ps 1:2 Nonsense", "garbage line", "Ps 1:3 "].join("\n"),
    );
    expect(cat.size).toBe(1);
    expect(cat.get("1:1")).toEqual(new Set(["etnachta"]));
  });
});

// ════════════════════════════════════════════════════════════════════════════
// computePsalmOffsets — fixed, verified per-psalm offsets (PSALM_VERSE_OFFSETS)

describe("computePsalmOffsets", () => {
  const offsetOf = (chapter: number) =>
    computePsalmOffsets([{ chapter, verse: 1 }]).get(chapter) ?? 0;

  it("keeps the superscription offset for psalms whose title is a Masoretic verse", () => {
    expect(offsetOf(3)).toBe(1);
    expect(offsetOf(4)).toBe(1);
    expect(offsetOf(51)).toBe(2);
    expect(offsetOf(60)).toBe(2);
  });

  it("Ps 78 has no offset (its title is part of verse 1 in both numberings)", () => {
    expect(offsetOf(78)).toBe(0);
    expect(computePsalmOffsets([{ chapter: 78, verse: 57 }]).has(78)).toBe(false);
  });

  it("psalms the accent-based guess got wrong have their true offsets", () => {
    for (const chapter of [8, 13, 20, 34, 38, 39, 41, 46, 49, 53, 61, 64, 65, 69, 85, 89]) {
      expect(offsetOf(chapter), `Ps ${chapter}`).toBe(1);
    }
    expect(offsetOf(52)).toBe(2);
  });

  it("psalms without a numbered title have no offset", () => {
    for (const chapter of [1, 2, 23, 119, 150]) {
      expect(offsetOf(chapter), `Ps ${chapter}`).toBe(0);
    }
  });

  it("only returns chapters present in the tokens", () => {
    const offsets = computePsalmOffsets([{ chapter: 3, verse: 1 }, { chapter: 1, verse: 1 }]);
    expect([...offsets]).toEqual([[3, 1]]);
  });

  it("matches the Masoretic − English verse counts of every psalm", () => {
    // Verse counts: Masoretic (WLC) and English as stored in heb_bible.
    const counts: Record<number, [number, number]> = {
      3: [9, 8], 8: [10, 9], 13: [6, 6], 51: [21, 19], 52: [11, 9], 78: [72, 72], 89: [53, 52], 119: [176, 176],
    };
    for (const [chapter, [hebrew, english]] of Object.entries(counts)) {
      // Ps 13 is the one psalm whose counts agree although it shifts: its last
      // Masoretic verse is split over English 13:5–6 (see PSALM_VERSE_EXCEPTIONS).
      const expected = Number(chapter) === 13 ? 1 : hebrew - english;
      expect(offsetOf(Number(chapter)), `Ps ${chapter}`).toBe(expected);
    }
  });
});

// ════════════════════════════════════════════════════════════════════════════
// selectPausalTokens — claim-based matching (spec §5)

describe("selectPausalTokens", () => {
  it("selects only words whose resolved accent is catalogued for the offset-corrected verse", () => {
    const cat = parsePausalCatalogue(
      ["Ps 5:2 Revia", "Ps 5:3 Pazer", "Ps 5:12 Etnachta"].join("\n"),
    );
    const tokens: PausalToken[] = [
      { chapter: 5, verse: 1 }, // ✓ revia matches 5:2 at offset 1
      { chapter: 5, verse: 2 }, // ✓ pazer matches 5:3 at offset 1
      { chapter: 5, verse: 2 }, // ✗ merkha not catalogued for 5:3
      { chapter: 5, verse: 11 }, // ✓ etnachta matches 5:12 at offset 1
      { chapter: 5, verse: 20 }, // ✗ no catalogue entry for 5:21
    ];
    const spans: AccentSpans = {
      revia: [occ([0])],
      pazer: [occ([1])],
      merkha: [occ([2])],
      etnachta: [occ([3]), occ([4])],
    };
    const { indices, offsets } = selectPausalTokens(tokens, spans, cat);
    expect(offsets.get(5)).toBe(1);
    expect(indices).toEqual([0, 1, 3]);
  });

  it("fills both words of a cross-word compound but not a maqqef leaner", () => {
    // Ps 1:3 Ole VeYored over `עַל־פַּלְגֵי מָיִם`: the Ole is on פַּלְגֵי (token 1),
    // the Yored/Merkha on מָיִם (token 2); עַל־ (token 0) is a maqqef leaner.
    const cat = parsePausalCatalogue("Ps 1:3 Ole VeYored");
    const tokens: PausalToken[] = [
      { chapter: 1, verse: 3 }, // עַל־  (leaner, no mark)
      { chapter: 1, verse: 3 }, // פַּלְגֵי (Ole)
      { chapter: 1, verse: 3 }, // מָיִם  (Merkha)
    ];
    const spans: AccentSpans = {
      "ole-veyored": [occ([1, 2], [2], [0, 1])], // claims tokens 1 & 2; lead includes leaner 0
    };
    expect(selectPausalTokens(tokens, spans, cat).indices).toEqual([1, 2]);
  });

  it("matches a word that carries any one of several catalogued accents", () => {
    const cat = parsePausalCatalogue(["Ps 1:1 Etnachta", "Ps 1:1 Sof Pasuq"].join("\n"));
    const tokens: PausalToken[] = [
      { chapter: 1, verse: 1 }, // ✓ via sof-pasuq
      { chapter: 1, verse: 1 }, // ✗ munach not catalogued
    ];
    const spans: AccentSpans = { "sof-pasuq": [occ([0])], munach: [occ([1])] };
    expect(selectPausalTokens(tokens, spans, cat).indices).toEqual([0]);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// Real verses (pointed text as stored in heb_bible, English verse numbering),
// scanned with the real accent detector.

// Tokens for one app verse from its space-separated pointed words.
const verseTokens = (chapter: number, verse: number, text: string): PausalToken[] =>
  text.split(" ").map((wlcWord) => ({ chapter, verse, wlcWord }));

// The pointed words selectPausalTokens marks, run over the real scanner.
const markedWords = (tokens: PausalToken[], catalogue: string, offsets: Map<number, number>) => {
  const scan = scanAccents(tokens.map((token) => ({ ...token, hebrew: token.wlcWord ?? "" })));
  const { indices } = selectPausalTokens(tokens, scan.spans, parsePausalCatalogue(catalogue), offsets);
  return indices.map((index) => tokens[index].wlcWord);
};

// Psalm 3, English verse 1 = superscription (Masoretic 3:1) + Masoretic 3:2.
const PS_3_1 = verseTokens(
  3,
  1,
  "מִזְמ֥וֹר לְדָוִ֑ד בְּ֝בָרְח֗וֹ מִפְּנֵ֤י׀ אַבְשָׁל֬וֹם בְּנֽוֹ׃ יְ֭הוָה מָֽה־ רַבּ֣וּ צָרָ֑י רַ֝בִּ֗ים קָמִ֥ים עָלָֽי׃",
);
// Psalm 4, English verse 2 = Masoretic 4:3. Munach on כְבוֹדִ֣י and תֶּאֱהָב֣וּן.
const PS_4_2 = verseTokens(
  4,
  2,
  "בְּנֵ֥י אִ֡ישׁ עַד־ מֶ֬ה כְבוֹדִ֣י לִ֭כְלִמָּה תֶּאֱהָב֣וּן רִ֑יק תְּבַקְשׁ֖וּ כָזָ֣ב סֶֽלָה׃",
);
// Psalm 2:4 (unshifted).
const PS_2_4 = verseTokens(2, 4, "יוֹשֵׁ֣ב בַּשָּׁמַ֣יִם יִשְׂחָ֑ק אֲ֝דֹנָ֗י יִלְעַג־ לָֽמוֹ׃");

describe("masoreticVerses — superscription split (bug: superscription words marked)", () => {
  it("assigns the words up to the first sof pasuq of English v1 to Masoretic v1", () => {
    const verses = masoreticVerses(PS_3_1, new Map([[3, 1]]));
    expect(verses.slice(0, 6)).toEqual([1, 1, 1, 1, 1, 1]); // מִזְמ֥וֹר … בְּנֽוֹ׃
    expect(verses.slice(6)).toEqual([2, 2, 2, 2, 2, 2, 2]); // יְ֭הוָה … עָלָֽי׃
  });

  it("splits a two-verse superscription (offset 2) at the first two sof pasuqs", () => {
    const tokens = verseTokens(51, 1, "א ב׃ ג ד׃ ה ו׃").concat(verseTokens(51, 2, "ז׃"));
    expect(masoreticVerses(tokens, new Map([[51, 2]]))).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });

  it("falls back to verse + offset when English v1 has no internal sof pasuq or no text", () => {
    const noSplit = verseTokens(5, 1, "א ב ג׃");
    expect(masoreticVerses(noSplit, new Map([[5, 1]]))).toEqual([2, 2, 2]);
    const noText: PausalToken[] = [{ chapter: 5, verse: 1 }, { chapter: 5, verse: 1 }];
    expect(masoreticVerses(noText, new Map([[5, 1]]))).toEqual([2, 2]);
  });

  it("Ps 13: English 13:5 and 13:6 are both Masoretic 13:6 (split verse)", () => {
    const tokens: PausalToken[] = [5, 6].map((verse) => ({ chapter: 13, verse }));
    expect(masoreticVerses(tokens, computePsalmOffsets(tokens))).toEqual([6, 6]);
  });

  it("leaves unshifted chapters and other verses untouched", () => {
    expect(masoreticVerses(PS_2_4, new Map())).toEqual(PS_2_4.map(() => 4));
    expect(masoreticVerses(PS_4_2, new Map([[4, 1]]))).toEqual(PS_4_2.map(() => 3));
  });
});

describe("selectPausalTokens on real verses", () => {
  it("Ps 3:1 — marks צָרָ֑י and עָלָֽי׃ but not the superscription's לְדָוִ֑ד / בְּנֽוֹ׃", () => {
    const marked = markedWords(PS_3_1, "Ps 3:2 Etnachta\nPs 3:2 Sof Pasuq", new Map([[3, 1]]));
    expect(marked).toEqual(["צָרָ֑י", "עָלָֽי׃"]);
  });

  it("Ps 3:1 — superscription words still match entries for Masoretic 3:1", () => {
    const marked = markedWords(PS_3_1, "Ps 3:1 Etnachta", new Map([[3, 1]]));
    expect(marked).toEqual(["לְדָוִ֑ד"]);
  });

  it("Ps 4:2 (Masoretic 4:3 Munach?) — marks only תֶּאֱהָב֣וּן, not כְבוֹדִ֣י", () => {
    expect(markedWords(PS_4_2, "Ps 4:3 Munach?", new Map([[4, 1]]))).toEqual(["תֶּאֱהָב֣וּן"]);
  });

  it("Ps 2:4 — still marks only יִשְׂחָ֑ק (Etnachta)", () => {
    expect(markedWords(PS_2_4, "Ps 2:4 Etnachta", new Map())).toEqual(["יִשְׂחָ֑ק"]);
  });

  it("keeps every candidate when the chosen word is absent (text variant)", () => {
    const variant = PS_4_2.map((token) =>
      token.wlcWord === "תֶּאֱהָב֣וּן" ? { ...token, wlcWord: "תֹּאהֲב֣וּ" } : token,
    );
    expect(markedWords(variant, "Ps 4:3 Munach?", new Map([[4, 1]]))).toEqual([
      "כְבוֹדִ֣י",
      "תֹּאהֲב֣וּ",
    ]);
  });

  it("Ps 47:9 (Masoretic 47:10 Revia) — marks נֶאֱסָ֗פוּ only; אֶ֗רֶץ has contextual vowels", () => {
    const tokens = verseTokens(
      47,
      9,
      "נְדִ֘יבֵ֤י עַמִּ֨ים׀ נֶאֱסָ֗פוּ עַם֮ אֱלֹהֵ֪י אַבְרָ֫הָ֥ם כִּ֣י לֵֽ֭אלֹהִים מָֽגִנֵּי־ אֶ֗רֶץ מְאֹ֣ד נַעֲלָֽה׃",
    );
    expect(markedWords(tokens, "Ps 47:10 Revia", new Map([[47, 1]]))).toEqual(["נֶאֱסָ֗פוּ"]);
  });

  it("Ps 79:3 Revia — marks יְֽרוּשָׁלִָ֗ם (qamets under lamed), not כַּמַּ֗יִם", () => {
    const tokens = verseTokens(79, 3, "שָׁפְכ֬וּ דָמָ֨ם׀ כַּמַּ֗יִם סְֽבִ֘יב֤וֹת יְֽרוּשָׁלִָ֗ם וְאֵ֣ין קוֹבֵֽר׃");
    expect(markedWords(tokens, "Ps 79:3 Revia", new Map())).toEqual(["יְֽרוּשָׁלִָ֗ם"]);
  });

  it("Ps 78:57 with the shipped offsets (none for Ps 78) — marks וַיִּסֹּ֣גוּ", () => {
    const tokens = verseTokens(78, 57, "וַיִּסֹּ֣גוּ וַֽ֭יִּבְגְּדוּ כַּאֲבוֹתָ֑ם נֶ֝הְפְּכ֗וּ כְּקֶ֣שֶׁת רְמִיָּֽה׃");
    const scan = scanAccents(tokens.map((token) => ({ ...token, hebrew: token.wlcWord ?? "" })));
    const { indices } = selectPausalTokens(tokens, scan.spans, parsePausalCatalogue(PAUSAL_FORMS_RAW));
    expect(indices.map((index) => tokens[index].wlcWord)).toEqual(["וַיִּסֹּ֣גוּ"]);
  });

  // Shipped catalogue + shipped offsets, real scanner.
  const shipped = (tokens: PausalToken[]) => {
    const scan = scanAccents(tokens.map((token) => ({ ...token, hebrew: token.wlcWord ?? "" })));
    const { indices } = selectPausalTokens(tokens, scan.spans, parsePausalCatalogue(PAUSAL_FORMS_RAW));
    return indices.map((index) => tokens[index].wlcWord);
  };

  it("Ps 3:8 (Masoretic 3:9 Munach, absorbed into Tarcha Munach) — marks בִרְכָתֶ֣ךָ", () => {
    const tokens = verseTokens(3, 8, "לַיהוָ֥ה הַיְשׁוּעָ֑ה עַֽל־ עַמְּךָ֖ בִרְכָתֶ֣ךָ סֶּֽלָה׃");
    expect(shipped(tokens)).toEqual(["בִרְכָתֶ֣ךָ"]);
  });

  it("Ps 52:3 (Masoretic 52:5 Munach?) — marks רָּ֣ע, not צֶ֣דֶק or אָהַ֣בְתָּ", () => {
    const tokens = verseTokens(52, 3, "אָהַ֣בְתָּ רָּ֣ע מִטּ֑וֹב שֶׁ֓קֶר׀ מִדַּבֵּ֖ר צֶ֣דֶק סֶֽלָה׃");
    expect(shipped(tokens).filter((word) => word !== "סֶֽלָה׃" && word !== "מִטּ֑וֹב")).toEqual(["רָּ֣ע"]);
  });

  it("Ps 119:43 Munach! (absorbed) — marks לְמִשְׁפָּטֶ֣ךָ, not מִפִּ֣י or אֱמֶ֣ת", () => {
    const tokens = verseTokens(
      119,
      43,
      "וְֽאַל־ תַּצֵּ֬ל מִפִּ֣י דְבַר־ אֱמֶ֣ת עַד־ מְאֹ֑ד כִּ֖י לְמִשְׁפָּטֶ֣ךָ יִחָֽלְתִּי׃",
    );
    expect(shipped(tokens).filter((word) => word !== "מְאֹ֑ד" && word !== "יִחָֽלְתִּי׃")).toEqual([
      "לְמִשְׁפָּטֶ֣ךָ",
    ]);
  });

  it("absorbed marks are only a fallback: Ps 4:2 does not pick up כָזָ֣ב (Tarcha Munach)", () => {
    expect(shipped(PS_4_2)).not.toContain("כָזָ֣ב");
  });

  it("Ps 8:1 with the shipped offsets (+1) — marks only הַשָּׁמָֽיִם׃ (Masoretic 8:2 Sof Pasuq)", () => {
    const tokens = verseTokens(
      8,
      1,
      "לַמְנַצֵּ֥חַ עַֽל־ הַגִּתִּ֗ית מִזְמ֥וֹר לְדָוִֽד׃ יְהוָ֤ה אֲדֹנֵ֗ינוּ מָֽה־ אַדִּ֣יר שִׁ֭מְךָ בְּכָל־ הָאָ֑רֶץ אֲשֶׁ֥ר תְּנָ֥ה ה֝וֹדְךָ֗ עַל־ הַשָּׁמָֽיִם׃",
    );
    const scan = scanAccents(tokens.map((token) => ({ ...token, hebrew: token.wlcWord ?? "" })));
    const { indices } = selectPausalTokens(tokens, scan.spans, parsePausalCatalogue(PAUSAL_FORMS_RAW));
    expect(indices.map((index) => tokens[index].wlcWord)).toEqual(["הַשָּׁמָֽיִם׃"]);
  });

  it("Ps 78:57 Munach — marks וַיִּסֹּ֣גוּ, not the construct כְּקֶ֣שֶׁת", () => {
    const tokens = verseTokens(78, 57, "וַיִּסֹּ֣גוּ וַֽ֭יִּבְגְּדוּ כַּאֲבוֹתָ֑ם נֶ֝הְפְּכ֗וּ כְּקֶ֣שֶׁת רְמִיָּֽה׃");
    expect(markedWords(tokens, "Ps 78:57 Munach", new Map())).toEqual(["וַיִּסֹּ֣גוּ"]);
  });
});

describe("disjunctive rule — ties broken by the strongest accent on the word", () => {
  const tokens: PausalToken[] = [
    { chapter: 1, verse: 1, wlcWord: "א" },
    { chapter: 1, verse: 1, wlcWord: "ב" },
    { chapter: 1, verse: 1, wlcWord: "ג" },
  ];
  const none = new Map<number, number>();

  it("tokenStrengths: strongest level per token, conjunctive-only = 5", () => {
    const spans: AccentSpans = { munach: [occ([0]), occ([1])], dechi: [occ([1])], etnachta: [occ([2])] };
    const strengths = tokenStrengths(spans);
    expect(strengths.get(0)).toBe(5);
    expect(strengths.get(1)).toBe(3);
    expect(strengths.get(2)).toBe(2);
  });

  it("drops a conjunctive-only candidate when another candidate carries a disjunctive", () => {
    // Munach is listed and occurs on tokens 0 and 1; token 1 also carries a Dechi.
    const spans: AccentSpans = { munach: [occ([0]), occ([1])], dechi: [occ([1])] };
    const { indices } = selectPausalTokens(tokens, spans, parsePausalCatalogue("Ps 1:1 Munach"), none);
    expect(indices).toEqual([1]);
  });

  it("among disjunctive candidates keeps the strongest level", () => {
    // Revia listed on tokens 0 and 2; token 2 also carries an Etnachta (Level 2).
    const spans: AccentSpans = { revia: [occ([0]), occ([2])], etnachta: [occ([2])] };
    const { indices } = selectPausalTokens(tokens, spans, parsePausalCatalogue("Ps 1:1 Revia"), none);
    expect(indices).toEqual([2]);
  });

  it("keeps every candidate when they are equally strong", () => {
    const spans: AccentSpans = { revia: [occ([0]), occ([2])] };
    const { indices } = selectPausalTokens(tokens, spans, parsePausalCatalogue("Ps 1:1 Revia"), none);
    expect(indices).toEqual([0, 2]);
  });

  it("disjunctive rule wins over the vowel table when they conflict", () => {
    // PAUSAL_WORD_CHOICE names תאהבון for 4:3 Munach; here the OTHER candidate
    // also carries a Dechi, so the disjunctive rule keeps it and the table is moot.
    const ps4: PausalToken[] = [
      { chapter: 4, verse: 3, wlcWord: "כְבוֹדִ֣י" },
      { chapter: 4, verse: 3, wlcWord: "תֶּאֱהָב֣וּן" },
    ];
    const spans: AccentSpans = { munach: [occ([0]), occ([1])], dechi: [occ([0])] };
    const { indices } = selectPausalTokens(ps4, spans, parsePausalCatalogue("Ps 4:3 Munach?"), none);
    expect(indices).toEqual([0]);
  });
});

describe("consonantalSkeleton", () => {
  it("keeps letters only (final forms included)", () => {
    expect(consonantalSkeleton("תֶּאֱהָב֣וּן")).toBe("תאהבון");
    expect(consonantalSkeleton("עַד־")).toBe("עד");
    expect(consonantalSkeleton("מִפְּנֵ֤י׀")).toBe("מפני");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// Integration — the real shipped catalogue embedded in @/lib/pausalFormsData

describe("PAUSAL_FORMS_RAW (shipped catalogue)", () => {
  const cat = parsePausalCatalogue(PAUSAL_FORMS_RAW);

  it("parses every non-empty line into a mapped accent id", () => {
    const nonEmptyLines = PAUSAL_FORMS_RAW.split("\n").filter((line) => line.trim().length > 0).length;
    const totalRecords = Array.from(cat.values()).reduce((sum, set) => sum + set.size, 0);
    // Multiple accents on one verse collapse into a Set, so records ≤ lines; the
    // real catalogue has no same-accent duplicates per verse, so they are equal.
    expect(nonEmptyLines).toBe(1244);
    expect(totalRecords).toBe(1244);
  });

  it("spot-checks known verses", () => {
    expect(cat.get("1:1")).toEqual(new Set(["etnachta", "sof-pasuq"]));
    expect(cat.get("1:3")).toEqual(new Set(["ole-veyored"]));
    expect(cat.get("5:12")?.has("pazer")).toBe(true);
    expect(cat.get("119:175")?.has("merkha")).toBe(true);
  });

  it("every PAUSAL_WORD_CHOICE key names a catalogued verse + accent", () => {
    for (const key of Object.keys(PAUSAL_WORD_CHOICE)) {
      const [chapter, verse, id] = key.split(":");
      expect(cat.get(`${chapter}:${verse}`)?.has(id), key).toBe(true);
    }
  });
});
