import { describe, expect, it } from "vitest";

import {
  analyzePgnAffixes,
  buildPgnHebrewSegments,
  buildPgnTransliterationSegments,
  getPgnLetterHighlights,
  PGN_AFFIX_CHIPS,
  pgnAffixFillOn,
} from "./pgnAffixes";
import { transliterateHebrew } from "./transliterate";

const NIQQUD = /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g;

/** Render a word as "plain[letters:code]plain", consonants only, all codes on. */
const mark = (hebrew: string, morphology: string, lemma?: string) => {
  const matches = analyzePgnAffixes(hebrew, morphology, lemma);
  const highlights = getPgnLetterHighlights(matches, new Set(matches.map((m) => m.code)));
  return buildPgnHebrewSegments(hebrew, highlights)
    .map(({ text, highlight }) => {
      const plain = text.replace(NIQQUD, "");
      return highlight ? `[${plain}:${highlight.code}${highlight.kind === "unmarked" ? "~" : ""}]` : plain;
    })
    .join("");
};

describe("PGN affix letters", () => {
  it.each([
    // Psalm 23
    ["רֹ֝עִ֗י", "V-Qal-Prtcpl-msc | 1cs", "רע[י:1cs]"],
    ["אֶחְסָֽר׃", "V-Qal-Imperf-1cs", "[א:1cs]חסר׃"],
    ["יַרְבִּיצֵ֑נִי", "V-Hifil-Imperf-3ms | 1cs", "[י:3ms]רביצ[ני:1cs]"],
    ["שְׁמֽוֹ׃", "N-msc | 3ms", "שמ[ו:3ms]׃"],
    ["עִמָּדִ֑י", "Prep | 1cs", "עמד[י:1cs]"],
    ["וּ֝מִשְׁעַנְתֶּ֗ךָ", "Conj-w | N-fsc | 2ms", "ומשענת[ך:2ms]"],
    ["הֵ֣מָּה", "Pro-3mp", "[המה:3mp]"],
    ["יִ֭רְדְּפוּנִי", "V-Qal-Imperf-3mp | 1cs", "[י:3mp]רדפ[ו:3mp][ני:1cs]"],
    // Defective ־ֻ (no ו written): the letter with the "u" carries the ending
    ["יְנַֽחֲמֻֽנִי׃", "V-Piel-Imperf-3mp | 1cs", "[י:3mp]נח[מ:3mp][ני:1cs]׃"],
    ["לְפָנַ֨י׀", "Prep-l | N-mpc | 1cs", "לפנ[י:1cs]׀"],
    ["דִּשַּׁ֖נְתָּ", "V-Piel-Perf-2ms", "דשנ[ת:2ms]"],
    ["וְשַׁבְתִּ֥י", "V-Qal-ConjPerf-1cs", "ושב[תי:1cs]"],
    // Prefixes and the ו of consecutive forms
    ["וַיֹּאמֶר", "V-Qal-ConsecImperf-3ms", "ו[י:3ms]אמר"],
    ["וָאֶשְׁמַ֣ע", "V-Qal-ConsecImperf-1cs", "ו[א:1cs]שמע"],
    ["הֲנֵלֵ֞ךְ", "V-Qal-Imperf-1cp", "ה[נ:1cp]לך"],
    ["וְתִֽהְיֶ֕ינָה", "V-Qal-ConjImperf-3fp", "ו[ת:3fp]היי[נה:3fp]"],
    ["תָּשׁ֣וּרִי׀", "V-Qal-Imperf-2fs", "[ת:2fs]שור[י:2fs]׀"],
    ["וִֽיקַבְּלוּן֙", "V-Piel-ConjImperf-3mp", "ו[י:3mp]קבל[ון:3mp]"],
    ["יִכְלָיֽוּן׃ס", "V-Qal-Imperf-3mp | Pn", "[י:3mp]כלי[ון:3mp]׃ס"],
    ["יְשַׁבְּחֽוּנְךָ׃", "V-Piel-Imperf-3mp | 2ms, Pn", "[י:3mp]שבח[ונ:3mp][ך:2ms]׃"],
    // Perfect
    ["שָׁמְר֣וּ", "V-Qal-Perf-3cp", "שמר[ו:3cp]"],
    ["נִסְתָּֽרָה׃", "V-Nifal-Perf-3fs", "נסתר[ה:3fs]׃"],
    ["בָּגַ֣דְתָּה", "V-Qal-Perf-2ms", "בגד[תה:2ms]"],
    ["שְׂנֵאתֶ֣ם", "V-Qal-Perf-2mp", "שנא[תם:2mp]"],
    ["הִרְשָֽׁעְנוּ׃", "V-Hifil-Perf-1cp", "הרשע[נו:1cp]׃"],
    ["אֲהַבְתָּ֑נוּ", "V-Qal-Perf-2ms | 1cp", "אהב[ת:2ms][נו:1cp]"],
    ["הִשִּׁיא֛וּךָ", "V-Hifil-Perf-3cp | 2ms", "השיא[ו:3cp][ך:2ms]"],
    // Unmarked forms without a lemma: the two stem letters with the vowel pattern
    ["אָמַר", "V-Qal-Perf-3ms", "[אמ:3ms~]ר"],
    ["בָּנָה", "V-Qal-Perf-3ms", "[בנ:3ms~]ה"],
    ["דִּבֶּר", "V-Piel-Perf-3ms", "[דב:3ms~]ר"],
    ["יְלָדֶ֑ךָ", "V-Qal-Perf-3ms | 2ms", "י[לד:3ms~][ך:2ms]"],
    ["שְׁמַע", "V-Qal-Imp-ms", "[שמ:2ms~]ע"],
    // Full vowels win over shewa: Song 1:4, Isa 40:2
    ["מָשְׁכֵ֖נִי", "V-Qal-Imp-ms | 1cs", "[משכ:2ms~][ני:1cs]"],
    ["נִרְצָ֖ה", "V-Nifal-Perf-3ms", "[נרצ:3ms~]ה"],
    // Imperatives
    ["שִׁמְעוּ", "V-Qal-Imp-mp", "שמע[ו:2mp]"],
    // Suffixes on plural nouns and prepositions
    ["אֵלָיו", "Prep | 3ms", "אל[יו:3ms]"],
    ["בָּנָ֥יו", "N-mpc | 3ms", "בנ[יו:3ms]"],
    ["עָלֶיהָ", "Prep | 3fs", "על[יה:3fs]"],
    ["לָהֶם", "Prep-l | 3mp", "ל[הם:3mp]"],
    ["בְּפִיהֶ֖ם", "Prep-b | N-msc | 3mp", "בפי[הם:3mp]"],
    ["מִפְּנֵיהֶ֔ם", "Prep-m | N-mpc | 3mp", "מפנ[יהם:3mp]"],
    ["אֱלֹהֶֽיךָ׃", "N-mpc | 2ms", "אלה[יך:2ms]׃"],
    ["לַאֲבֹתֵ֖ינוּ", "Prep-l | N-mpc | 1cp", "לאבת[ינו:1cp]"],
    ["וּכְפִתְחֵיהֶֽן׃", "Conj-w, Prep-k | N-mpc | 3fp", "וכפתח[יהן:3fp]׃"],
    ["לָֽךְ׃", "Prep | 2fs", "ל[ך:2fs]׃"],
    // Poetic ־מוֹ: Ps 2:3-5
    ["מֽוֹסְרוֹתֵ֑ימוֹ", "N-fpc | 3mp", "מוסרות[ימו:3mp]"],
    ["אֵלֵ֣ימוֹ", "Prep | 3mp", "אל[ימו:3mp]"],
    ["לָֽמוֹ׃", "Prep | 3mp", "ל[מו:3mp]׃"],
    ["יְבַהֲלֵֽמוֹ׃", "V-Piel-Imperf-3ms | 3mp", "[י:3ms]בהל[מו:3mp]׃"],
    // More passage checks: Gen 1:28, Deut 6:7, Ruth 1:16, Ps 51:5
    ["וְכִבְשֻׁ֑הָ", "Conj-w | V-Qal-Imp-mp | 3fs", "וכב[ש:2mp][ה:3fs]"],
    ["וְשִׁנַּנְתָּ֣ם", "V-Piel-ConjPerf-2ms | 3mp", "ושננ[ת:2ms][ם:3mp]"],
    ["מֵאַחֲרָ֑יִךְ", "Prep-m | 2fs", "מאחר[יך:2fs]"],
    ["יֶֽחֱמַ֥תְנִי", "V-Piel-Perf-3fs | 1cs", "יחמ[ת:3fs][ני:1cs]"],
    // Energic nun
    ["אֲבִיאֶ֔נּוּ", "V-Hifil-Imperf-1cs | 3mse", "[א:1cs]ביא[נו:3ms]"],
    ["מִמֶּ֥נָּה", "Prep | 3fs", "ממ[נה:3fs]"],
    ["עוֹדֶ֣נּוּ", "Adv | 3ms", "עוד[נו:3ms]"],
    ["הִנְנִי֙", "Interjection | 1cs", "הנ[ני:1cs]"],
    // Independent pronouns, after any prefix
    ["וְאָנֹכִ֖י", "Conj-w | Pro-1cs", "ו[אנכי:1cs]"],
    ["הַה֗וּא", "Art | Pro-3ms", "ה[הוא:3ms]"],
  ])("%s (%s)", (hebrew, morphology, expected) => {
    expect(mark(hebrew, morphology)).toBe(expected);
  });

  it.each([
    ["מִזְמוֹר", "N-ms"],
    ["הַמִּדְבָּ֔רָה", "Art | N-ms | 3fs"], // directional ה tagged 3fs
    ["לְמָ֑עְלָה", "Prep-l | Adv | 3fs"],
    ["לֹא", "Adv-NegPrt"],
    ["הַזֶּה", "Art | Pro-ms"],
    ["", "V-Qal-Perf-3ms"],
  ])("leaves %s (%s) unhighlighted", (hebrew, morphology) => {
    expect(analyzePgnAffixes(hebrew, morphology)).toEqual([]);
  });

  it("finds subject and object separately, so either can be shown alone", () => {
    const matches = analyzePgnAffixes("יַרְבִּיצֵ֑נִי", "V-Hifil-Imperf-3ms | 1cs");
    expect(matches.map(({ code, kind }) => [code, kind])).toEqual([
      ["3ms", "subject"],
      ["1cs", "suffix"],
    ]);
    const onlyObject = getPgnLetterHighlights(matches, new Set(["1cs"]));
    expect([...onlyObject.keys()]).toEqual([5, 6]); // נִי of י־ר־ב־י־צ־נ־י
  });

  it("keeps every letter's vowels and accents with it, in any vocalization", () => {
    const matches = analyzePgnAffixes("שְׁמֽוֹ׃", "N-msc | 3ms");
    const highlights = getPgnLetterHighlights(matches, new Set(["3ms"]));
    expect(buildPgnHebrewSegments("שְׁמֽוֹ׃", highlights)).toEqual([
      { text: "שְׁמֽ" },
      { text: "וֹ", highlight: { code: "3ms", kind: "suffix" } },
      { text: "׃" },
    ]);
    // Consonants-only display has the same letters.
    expect(buildPgnHebrewSegments("שמו׃", highlights).map((s) => s.text)).toEqual(["שמ", "ו", "׃"]);
  });

  it("highlights the matching transliteration characters", () => {
    const word = "יַרְבִּיצֵ֑נִי";
    const matches = analyzePgnAffixes(word, "V-Hifil-Imperf-3ms | 1cs");
    const highlights = getPgnLetterHighlights(matches, new Set(["3ms", "1cs"]));
    const segments = buildPgnTransliterationSegments(transliterateHebrew(word), word, highlights);
    expect(segments.map(({ text, highlight }) => (highlight ? `[${text}:${highlight.code}]` : text)).join(""))
      .toBe("[ya:3ms]r.bi.tse.[ni:1cs]");
  });

  it("joins a syllable dot inside one affix", () => {
    const matches = analyzePgnAffixes("הֵ֣מָּה", "Pro-3mp");
    const highlights = getPgnLetterHighlights(matches, new Set(["3mp"]));
    const segments = buildPgnTransliterationSegments(transliterateHebrew("הֵ֣מָּה"), "הֵ֣מָּה", highlights);
    expect(segments).toEqual([{ text: "he.mah", highlight: { code: "3mp", kind: "pronoun" } }]);
  });

  it("does not highlight a transliteration it cannot reproduce", () => {
    const matches = analyzePgnAffixes("שְׁמֽוֹ׃", "N-msc | 3ms");
    const highlights = getPgnLetterHighlights(matches, new Set(["3ms"]));
    expect(buildPgnTransliterationSegments("a.do.nai", "שְׁמֽוֹ׃", highlights)).toEqual([{ text: "a.do.nai" }]);
  });
});

describe("Unmarked forms outline the root", () => {
  it.each([
    ["בָּרָ֥א", "V-Qal-Perf-3ms", "בָּרָא", "[ברא:3ms~]"],
    ["וְהָיָ֣ה", "V-Qal-ConjPerf-3ms", "הָיָה", "ו[היה:3ms~]"],
    ["דִּבֶּ֛ר", "V-Piel-Perf-3ms", "דָבַר", "[דבר:3ms~]"],
    ["יְלָדֶ֑ךָ", "V-Qal-Perf-3ms | 2ms", "יָלַד", "[ילד:3ms~][ך:2ms]"],
    // Weak roots show only the letters they keep
    ["בָּ֥א", "V-Qal-Perf-3ms", "בּוֹא", "[בא:3ms~]"],
    ["לֵ֤ךְ", "V-Qal-Imp-ms", "הָלַךְ", "[לך:2ms~]"],
    ["תֵּן־", "V-Qal-Imp-ms", "נָתַן", "[תן:2ms~]־"],
    ["הַט־", "V-Hifil-Imp-ms", "נָטָה", "ה[ט:2ms~]־"],
    // Stem letters are not root letters
    ["הִסְגִּ֣יר", "V-Hifil-Perf-3ms", "סָגַר", "ה[סגיר:3ms~]"],
    ["הֽוֹלִיכָ֔ם", "V-Hifil-Perf-3ms | 3mp", "הָלַךְ", "הו[ליכ:3ms~][ם:3mp]"],
    ["הֱבִיאַ֨נִי", "V-Hifil-Perf-3ms | 1cs", "בּוֹא", "ה[ביא:3ms~][ני:1cs]"],
    ["נִרְאָה", "V-Nifal-Perf-3ms", "רָאָה", "נ[ראה:3ms~]"],
    ["נוֹדַ֥ע", "V-Nifal-Perf-3ms", "יָדַע", "נו[דע:3ms~]"],
    ["הִשָּׁ֧מֶר", "V-Nifal-Imp-ms", "שָׁמַר", "ה[שמר:2ms~]"],
    ["וְהִתְפַּלֵּ֤ל", "Conj-w | V-Hitpael-Imp-ms", "פָּלַל", "והת[פלל:2ms~]"],
    ["הִשְׁתַּחֲוָה", "V-Hitpael-Perf-3ms", "שָׁחָה", "ה[שתחוה:3ms~]"],
  ])("%s (%s, root %s)", (hebrew, morphology, lemma, expected) => {
    expect(mark(hebrew, morphology, lemma)).toBe(expected);
  });

  it("falls back to the vowel-bearing letters without a lemma", () => {
    expect(mark("מָשְׁכֵ֖נִי", "V-Qal-Imp-ms | 1cs")).toBe("[משכ:2ms~][ני:1cs]");
    expect(mark("מָשְׁכֵ֖נִי", "V-Qal-Imp-ms | 1cs", "לְ")).toBe("[משכ:2ms~][ני:1cs]");
  });
});

describe("PGN affix chips", () => {
  it("uses the Person, Gender, Number hues one palette step darker, plus 3cp", () => {
    expect(PGN_AFFIX_CHIPS.map(({ code, palette }) => [code, palette.fill])).toEqual([
      ["3ms", "#64B5F6"],
      ["3mp", "#F06292"],
      ["2ms", "#1A237E"],
      ["2mp", "#C2185B"],
      ["1cs", "#FFEB3B"],
      ["1cp", "#E8BB06"],
      ["2fs", "#7B1FA2"],
      ["2fp", "#455A64"],
      ["3fs", "#BA68C8"],
      ["3fp", "#90A4AE"],
      ["3cp", "#E91E63"],
    ]);
  });
});

describe("pgnAffixFillOn", () => {
  it("keeps the letter colour on a white box or a different hue", () => {
    expect(pgnAffixFillOn("#F06292", "#000000", undefined)).toEqual({ fill: "#F06292", text: "#000000" });
    expect(pgnAffixFillOn("#F06292", "#000000", "#D7EBFD")).toEqual({ fill: "#F06292", text: "#000000" });
    expect(pgnAffixFillOn("#F06292", "#000000", "#FCE0EA")).toEqual({ fill: "#F06292", text: "#000000" });
  });

  it("moves a letter two shades darker than a same-hue box it would melt into", () => {
    // 3mp suffix on a 2mp verb box
    expect(pgnAffixFillOn("#F06292", "#000000", "#F06292")).toEqual({ fill: "#C2185B", text: "#FFFFFF" });
    // 3fs suffix on a 2fs verb box
    expect(pgnAffixFillOn("#BA68C8", "#000000", "#BA68C8")).toEqual({ fill: "#7B1FA2", text: "#FFFFFF" });
    // 3fp suffix on a 2fp verb box
    expect(pgnAffixFillOn("#90A4AE", "#000000", "#90A4AE")).toEqual({ fill: "#455A64", text: "#FFFFFF" });
  });
});

