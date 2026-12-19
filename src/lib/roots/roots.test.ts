import { describe, expect, it } from "vitest";

const nfc = (s: string | undefined) => s?.normalize("NFC");

import { isCompoundWord, lookupRoot } from "./index";
import { PassageProps, WordProps } from "../data";
import { disambiguateGroupLabels, extractIdenticalWordsFromPassage, groupLabel, groupOccurrences, wordGroupKey, wordsInSameGroups } from "../utils";

const root = (strong: number, book = "psalms", chapter = 1, verse = 1, nth = 0) =>
  lookupRoot(book, chapter, verse, strong, nth);
const rootId = (strong: number, book?: string, chapter?: number, verse?: number) => root(strong, book, chapter, verse).root?.id;

describe("lookupRoot", () => {
  it("groups a verb with its nouns (Ps 1:1 מוֹשָׁב 'seat' / יָשַׁב 'sit')", () => {
    expect(rootId(4186)).toBeDefined();
    expect(rootId(4186)).toBe(rootId(3427));
  });

  it("groups צַדִּיק, צֶדֶק, צָדֵק and צְדָקָה under צדק", () => {
    const ids = [6662, 6663, 6664, 6666].map((s) => rootId(s));
    expect(new Set(ids).size).toBe(1);
  });

  it("resolves homonyms per occurrence: ענה 'answer' vs ענה 'sing' (Exod 15:21)", () => {
    const answer = root(6030, "psalms", 3, 4).root;
    const sing = root(6030, "exodus", 15, 21).root;
    expect(answer?.gloss).toBe("answer");
    expect(sing?.gloss).toBe("sing");
    expect(answer?.id).not.toBe(sing?.id);
  });

  it("separates words with shared letters but unrelated meaning (עֵת 'time' vs עָנָה 'answer')", () => {
    expect(rootId(6256)).not.toBe(rootId(6030));
  });

  it("keeps meaning-linked borderline pairs together (אָדָם / אֲדָמָה) and splits others (שָׁנָה year / change)", () => {
    expect(rootId(120)).toBe(rootId(127));
    expect(rootId(8141)).not.toBe(rootId(8138));
  });

  it("joins Aramaic cognates with Hebrew roots (Aramaic תּוּב with שׁוּב 'return')", () => {
    expect(rootId(8421)).toBe(rootId(7725));
  });

  it("applies the SDBH review (docs/sdbh-root-link-review.md): Aramaic twins, other spellings, by-forms", () => {
    expect(rootId(2493)).toBe(rootId(2472)); // Aramaic חֵלֶם with חֲלוֹם 'dream'
    expect(rootId(5957)).toBe(rootId(5769)); // Aramaic עָלַם with עוֹלָם 'forever'
    expect(rootId(6959)).toBe(rootId(3553)); // קוֹבַע, another spelling of כּוֹבַע 'helmet'
    expect(rootId(8671)).toBe(rootId(8672)); // תְּשִׁיעִי 'ninth' with תֵּשַׁע 'nine', like every other ordinal
    expect(rootId(2247)).toBe(rootId(2244)); // חבה / חבא 'hide' (א / ה)
    expect(rootId(5763)).toBe(rootId(5768)); // עוּל 'suckle' / עוֹלֵל 'child' (doubling)
    expect(root(8671).member?.label).toBe("ninth"); // a word keeps its own label in its new family
    expect(root(3267).member?.label).toBe("insolent"); // יָעַז in the עזז family, not the lexicon's "a barbarous"
  });

  it("joins Aramaic words to the same Hebrew word, each keeping its own label", () => {
    expect(rootId(6755)).toBe(rootId(6754)); // צְלֵם / צֶלֶם 'image'
    expect(rootId(3809)).toBe(rootId(3808)); // לָא / לֹא 'not'
    expect(rootId(1965)).toBe(rootId(1964)); // הֵיכַל / הֵיכָל 'palace, temple'
    expect(rootId(8133)).toBe(rootId(8132)); // שְׁנָא / שָׁנָא 'change'
    expect(rootId(1247)).toBe(rootId(1248)); // Aramaic בַּר / Hebrew בַּר 'son' (still apart from בֵּן)
    expect(rootId(1247)).not.toBe(rootId(1121));
    expect(rootId(7113)).toBe(rootId(7112)); // קְצַץ / קָצַץ 'cut off'
    // a twin is labelled by its own meaning, not the family's: not "male goat", "mother", "slaughter"
    expect(root(8177).member?.label).toBe("hair");
    expect(root(524).member?.label).toBe("nation");
    expect(root(2877).member?.label).toBe("guard");
    expect(root(2423).member?.label).toBe("beast"); // an earlier twin, חֵיוָא in the חיה 'live' family
  });

  it("keeps look-alikes apart when their meanings are not related", () => {
    expect(rootId(1480)).not.toBe(rootId(1610)); // גּוּפָה 'corpse' / גַּף 'alone'
    expect(rootId(802)).not.toBe(rootId(376)); // אִשָּׁה 'woman' / אִישׁ 'man': wordplay, not one root
    expect(rootId(5637)).not.toBe(rootId(5493)); // סָרַר 'be stubborn' / סוּר 'turn aside'
    expect(rootId(1121)).not.toBe(rootId(1129)); // בֵּן 'son' / בָּנָה 'build'
    expect(rootId(5368)).not.toBe(rootId(5367)); // Aramaic נְקַשׁ 'knock' / Hebrew נָקַשׁ 'lay a snare'
  });

  it("treats peoples, months and titles used as names as names, like Edomite and Nisan", () => {
    for (const s of [2983, 4125, 5984, 1569, 3569, 7017, 945, 6547]) {
      // Jebusite, Moabite, Ammonite, Gileadite, Cushite, Kenite, Bul, Pharaoh
      expect(root(s).root).toBeUndefined();
      expect(root(s).isName).toBe(true);
    }
    expect(root(7249).isName).toBeUndefined(); // רַב־סָרִיס 'chief officer' is a title, still a word
    expect(root(762).isName).toBeUndefined(); // אֲרָמִית 'in Aramaic' is a word
    expect(root(1416).root).toBeDefined(); // גְּדוּד 'troop' keeps its family without גָּד 'fortune'
  });

  it("marks proper names, which get no root", () => {
    expect(root(5838).root).toBeUndefined(); // Azariah is not grouped with עזר 'help'
    expect(root(3478).root).toBeUndefined(); // Israel
    expect(root(3389).root).toBeUndefined(); // Jerusalem is not grouped with שָׁלוֹם
    expect(root(5838).isName).toBe(true);
    expect(root(1339).isName).toBe(true); // Bathsheba
    expect(root(3068).isName).toBeUndefined(); // God's name is a group of its own
    expect(root(430).isName).toBeUndefined();
  });

  it("does not treat a word as a name because its Strong's number also covers a name", () => {
    expect(root(7218).isName).toBeUndefined(); // רֹאשׁ 'head' (Rosh, Ezek 38:2, is a name)
    expect(root(7218).root).toBeDefined();
    expect(root(7218, "ezekiel", 38, 2).isName).toBe(true);
    expect(root(6965).isName).toBeUndefined(); // קוּם 'arise'
    // Jer 51:1 לֵב קָמָי: Sela's text tags קָמָי 'those who rise up' as a verb, so it joins קוּם
    expect(root(6965, "jeremiah", 51, 1).isName).toBeUndefined();
    expect(rootId(6965, "jeremiah", 51, 1)).toBe(rootId(6965));
    // גָּדוֹל 'great' and הִגְדַּלְתָּ 'you increased' repeat a root in Isaiah 9:2-3 (Haggedolim, Neh 11:14, is a name)
    expect(root(1419, "isaiah", 9, 2).isName).toBeUndefined();
    expect(rootId(1419, "isaiah", 9, 2)).toBeDefined();
    expect(rootId(1419, "isaiah", 9, 2)).toBe(rootId(1431, "isaiah", 9, 3));
    expect(root(1419, "nehemiah", 11, 14).isName).toBe(true);
    // כְּנַעַן 'merchant' and כְּנַעֲנִי 'trader' are one word family; Canaan and Canaanite are names
    const merchant = root(3667, "zephaniah", 1, 11);
    expect(merchant.isName).toBeUndefined();
    expect(merchant.root?.id).toBe(root(3669, "proverbs", 31, 24).root?.id);
    expect(root(3667, "genesis", 9, 18).isName).toBe(true);
    expect(root(3669, "genesis", 12, 6).isName).toBe(true);
  });

  it("decides names by how Sela's text tags each occurrence", () => {
    // names the text reads as words join their family: Mara 'bitter' (Ruth 1:20 'call me Mara, for
    // Shaddai has dealt very bitterly with me'), Abaddon 'destruction' (Job 26:6)
    expect(root(4755, "ruth", 1, 20).isName).toBeUndefined();
    expect(rootId(4755, "ruth", 1, 20)).toBe(rootId(4843, "ruth", 1, 20));
    expect(rootId(11, "job", 26, 6)).toBe(rootId(6));
    expect(root(11, "job", 26, 6).member?.label).toBe("destruction");
    // a name in two words from different roots: each part joins its own family and counts once
    expect(isCompoundWord(4036)).toBe(false);
    expect(rootId(4036, "jeremiah", 20, 3)).toBe(rootId(4032, "jeremiah", 20, 10)); // מָגוֹר 'terror'
    expect(root(4036, "jeremiah", 20, 3, 1).root?.id).toBe(rootId(5439, "jeremiah", 20, 10)); // מִסָּבִיב 'around'
    expect(rootId(439, "genesis", 35, 8)).toBe(rootId(437, "genesis", 35, 8)); // Allon-bacuth: 'oak'...
    expect(root(439, "genesis", 35, 8, 1).root?.id).toBe(rootId(1058)); // ...'of weeping'
    // names Sela's text tags as names stay names, matched with their name
    expect(root(4176, "genesis", 12, 6).isName).toBe(true); // Moreh, not 'teacher'
    const benjaminite = root(3227, "1 samuel", 9, 1);
    expect(benjaminite.isName).toBe(true); // 'a Benjaminite', not 'right hand'
    expect(benjaminite.nameGroup).toBe(1145);
    expect(root(3227, "ezekiel", 4, 6).root?.id).toBe(rootId(3225)); // 'right side'
    expect(root(6077, "nehemiah", 3, 26).isName).toBe(true); // Ophel: its family also means 'tumors'
    expect(root(842, "judges", 6, 25).isName).toBe(true); // Asherah: its root would link it to 'blessed'
  });

  it("knows which dictionary words are written as several words", () => {
    expect(isCompoundWord(516)).toBe(true); // אַל־תַּשְׁחֵת (psalm headings)
    expect(isCompoundWord(3304)).toBe(true); // יְפֵה־פִיָּה
    expect(isCompoundWord(3588)).toBe(false); // כִּי, though one sub-sense is כִּי אִם
    expect(isCompoundWord(6944)).toBe(false); // קֹדֶשׁ: קֹדֶשׁ הַקֳּדָשִׁים is two words
  });

  it("leaves function words without a root (exact match only), with their dictionary form", () => {
    expect(root(3588).root).toBeUndefined(); // כִּי
    expect(nfc(root(3588).lemma)).toBe(nfc("כִּי"));
    expect(root(853).root?.id).toBe(rootId(3487)); // אֵת, grouped only with its Aramaic twin יָת
  });
});

describe("chip labels", () => {
  it("gives each verb family a pointed tooltip word: the verb's qatal", () => {
    expect(nfc(root(3427).root?.label)).toBe(nfc("יָשַׁב")); // sit: qal qatal
    expect(nfc(root(6680).root?.label)).toBe(nfc("צִוָּה")); // command: piel dominates
    expect(nfc(root(7843).root?.label)).toBe(nfc("הִשְׁחִית")); // destroy: hiphil dominates, not BDB's unused qal
  });

  it("names a family by its noun when the Bible uses it more as nouns than as a verb", () => {
    expect(nfc(root(1870).root?.label)).toBe(nfc("דֶּרֶךְ")); // way, not the verb דָּרַךְ 'tread'
    expect(root(1870).root?.gloss).toBe("way");
    expect(nfc(root(4428).root?.label)).toBe(nfc("מֶלֶךְ")); // king, not מָלַךְ 'reign'
    expect(root(4428).root?.gloss).toBe("king");
    expect(nfc(root(8085).root?.label)).toBe(nfc("שָׁמַע")); // hear: mostly a verb
  });

  it("keeps the noun where the verb is derived from it or too marginal (reviewed exceptions)", () => {
    expect(nfc(root(3820).root?.label)).toBe(nfc("לֵב")); // heart, not the rare verb לָבַב
    expect(root(3605).root?.gloss).toBe("all"); // כֹּל, not כָּלַל 'to complete'
    expect(root(7969).root?.gloss).toBe("three"); // not שָׁלַשׁ 'to do a third time'
    expect(nfc(root(68).root?.label)).toBe(nfc("אֶבֶן")); // stone: no verb
  });

  it("keeps homonyms' verbs apart: the 'bread' family is not named by לחם 'to fight'", () => {
    expect(nfc(root(3899).root?.label)).toBe(nfc("לֶחֶם"));
    expect(root(3899).root?.gloss).toBe("bread");
  });

  it("shows a verb family's bare root, with shin/sin dot, on the chip", () => {
    expect(nfc(root(3427).root?.letters)).toBe(nfc("ישׁב"));
    expect(nfc(root(8085).root?.letters)).toBe(nfc("שׁמע"));
  });

  it("shows a noun-named family's noun, not root letters that could read as another word", () => {
    expect(root(8147).root?.letters).toBeUndefined(); // two: not שׁנה, which reads as 'year'
    expect(nfc(root(8147).root?.label)).toBe(nfc("שְׁנַיִם"));
    expect(root(8179).root?.letters).toBeUndefined(); // gate
    expect(nfc(root(8179).root?.label)).toBe(nfc("שַׁעַר"));
  });

  it("names groups split off by meaning after their own word, not the parent root", () => {
    expect(nfc(root(1698).root?.label)).toBe(nfc("דֶּבֶר")); // pestilence
    expect(nfc(root(4057).root?.label)).toBe(nfc("מִדְבָּר")); // wilderness
    expect(nfc(root(6256).root?.label)).toBe(nfc("עַתָּה")); // time, now (not ענה)
  });

  it("gives primary words without a verbal root their own form and gloss", () => {
    expect(nfc(root(1004).root?.label)).toBe(nfc("בַּיִת"));
    expect(root(1004).root?.gloss).toBe("house");
  });
});

const word = (wordId: number, strongNumber: number, wlcWord = "", book = "psalms", chapter = 1, verse = 1, nth = 0): WordProps => {
  const info = lookupRoot(book, chapter, verse, strongNumber, nth);
  return {
    wordId, strongNumber, wlcWord, chapter, verse, gloss: "", ETCBCgloss: "",
    motifData: {
      lemma: info.lemma ?? "", lemmaGloss: info.lemmaGloss, lemmaQualifier: info.lemmaQualifier,
      categories: [], root: info.root, isName: info.isName, nameGroup: info.nameGroup, member: info.member,
    },
  } as unknown as WordProps;
};

const passageOf = (words: WordProps[]): PassageProps =>
  ({ stanzaProps: [{ strophes: [{ lines: [{ words }] }] }] }) as unknown as PassageProps;

describe("repeated-word grouping", () => {
  const seat = word(1, 4186);
  const sat = word(2, 3427);
  const help = word(3, 5828); // עֵזֶר 'help'
  const azariah = word(4, 5838);
  const lo1 = word(5, 0, "ל֖וֹ");
  const lo2 = word(6, 0, "לוֹ֙");
  const lahem = word(7, 0, "לָהֶם");
  const passage = passageOf([seat, sat, help, azariah, lo1, lo2, lahem]);

  it("double-click on a word selects every word sharing its root", () => {
    const groups = extractIdenticalWordsFromPassage(passage);
    expect(wordsInSameGroups(seat, groups).map((w) => w.wordId)).toEqual([1, 2]);
  });

  it("never groups a proper name with words of its root (Azariah / עֵזֶר 'help')", () => {
    const groups = extractIdenticalWordsFromPassage(passage);
    expect(wordsInSameGroups(help, groups).map((w) => w.wordId)).toEqual([3]);
    expect(wordsInSameGroups(azariah, groups).map((w) => w.wordId)).toEqual([4]);
    expect(wordGroupKey(azariah)).not.toBe(wordGroupKey(help));
  });

  it("matches untagged words by spelling instead of lumping them together", () => {
    const groups = extractIdenticalWordsFromPassage(passage);
    expect(wordsInSameGroups(lo1, groups).map((w) => w.wordId)).toEqual([5, 6]);
  });

  it("labels a group by its root", () => {
    const groups = extractIdenticalWordsFromPassage(passage);
    const key = wordGroupKey(seat)!;
    const seatLabel = groupLabel(key, groups.get(key)!);
    expect(nfc(seatLabel.hebrew)).toBe(nfc("ישׁב")); // unpointed root on the chip
    expect(nfc(seatLabel.word)).toBe(nfc("יָשַׁב")); // pointed word in the tooltip
    expect(seatLabel.english).toBe("sit");
  });

  it("matches a repeated name with itself, labelled by the name", () => {
    const azariahs = [word(10, 5838), word(11, 5838)];
    const groups = extractIdenticalWordsFromPassage(passageOf(azariahs));
    expect(groups.get(wordGroupKey(azariahs[0])!)!.map((w) => w.wordId)).toEqual([10, 11]);
    const label = groupLabel(wordGroupKey(azariahs[0])!, azariahs);
    expect(label.english).toBe("Azariah");
    expect(label.hebrew.normalize("NFD")).not.toMatch(/[\u0591-\u05C7]/); // bare letters, like every chip
  });

  it("treats one name's Hebrew/Aramaic and long/short spellings as one name, other names apart", () => {
    expect(wordGroupKey(word(1, 1840))).toBe(wordGroupKey(word(2, 1841))); // דָּנִיֵּאל Hebrew / Aramaic
    expect(wordGroupKey(word(1, 3083))).toBe(wordGroupKey(word(2, 3129))); // יְהוֹנָתָן / יוֹנָתָן
    expect(wordGroupKey(word(1, 7927))).toBe(wordGroupKey(word(2, 7928))); // שְׁכֶם the city / שֶׁכֶם the man
    expect(wordGroupKey(word(1, 5146))).not.toBe(wordGroupKey(word(2, 5270))); // נֹחַ Noah / נֹעָה Noa
    expect(wordGroupKey(word(1, 2526))).not.toBe(wordGroupKey(word(2, 1990))); // חָם / הָם
    expect(root(7218, "ezekiel", 38, 2).lemmaGloss).toBe("Rosh"); // a name sharing its number with רֹאשׁ 'head'
    expect(root(4136).isName).toBeUndefined(); // מוּל 'in front of' is a word
  });

  it("counts a name written as two words once (Ps 51:1 בַּת־שָׁבַע)", () => {
    const parts = [word(12, 1339, "בַּת־", "psalms", 51, 1), word(13, 1339, "שָֽׁבַע׃", "psalms", 51, 1, 1)];
    parts[1].motifData = { ...parts[1].motifData!, compoundPart: true }; // set while loading the passage
    const words = extractIdenticalWordsFromPassage(passageOf(parts)).get(wordGroupKey(parts[0])!)!;
    expect(groupOccurrences(words)).toBe(1);
  });

  it("counts a word written as several words once (Ps 57:1 אַל־תַּשְׁחֵת)", () => {
    const parts = [word(14, 516, "אַל־", "psalms", 57, 1), { ...word(15, 516, "תַּשְׁחֵת", "psalms", 57, 1, 1) }];
    parts[1].motifData = { ...parts[1].motifData!, compoundPart: true };
    const groups = extractIdenticalWordsFromPassage(passageOf(parts));
    const words = groups.get(wordGroupKey(parts[0])!)!;
    expect(words.map((w) => w.wordId)).toEqual([14, 15]); // double-click still selects both parts
    expect(groupOccurrences(words)).toBe(1); // but it is one occurrence: no chip
  });

  it("labels a family by the word the passage uses most (חֹדֶשׁ 'month' vs חָדָשׁ 'new')", () => {
    const months = [word(80, 2320), word(81, 2320), word(82, 2320), word(83, 2319)];
    const m = groupLabel(wordGroupKey(months[0])!, months);
    expect(m.english).toBe("month");
    expect(nfc(m.word)).toBe(nfc("חֹדֶשׁ"));
    const news = [word(84, 2319), word(85, 2319), word(86, 2320)];
    expect(groupLabel(wordGroupKey(news[0])!, news).english).toBe("new");
    const renew = [word(89, 2318), word(90, 2318)]; // Ps 51:10 חַדֵּשׁ: the verb reads "new", not "renew"
    expect(groupLabel(wordGroupKey(renew[0])!, renew).english).toBe("new");
    const counts = [word(91, 5608), word(92, 5608), word(93, 5612)]; // the ספר family's verb: "count", not "book"
    expect(groupLabel(wordGroupKey(counts[0])!, counts).english).toBe("count");
    const tie = [word(87, 2319), word(88, 2320)];
    expect(groupLabel(wordGroupKey(tie[0])!, tie).english).toBe("new"); // tie: the family's own label
  });

  it("labels exact-match groups with the dictionary form, not the inflected word", () => {
    const ki = [word(20, 3588, "כִּ֤י"), word(21, 3588, "כִּֽי")];
    const label = groupLabel("s3588", ki);
    expect(nfc(label.hebrew)).toBe(nfc("כי"));
    expect(nfc(label.word)).toBe(nfc("כִּי"));
    expect(label.english).toBe("for");
  });

  it("tells apart chips with the same letters by their pointed words, readable without English", () => {
    const nots = [word(32, 408), word(33, 408)]; // אַל 'not'
    const tos = [word(34, 413), word(35, 413)]; // אֶל 'to'
    const notWord = groupLabel(wordGroupKey(nots[0])!, nots);
    const toWord = groupLabel(wordGroupKey(tos[0])!, tos);
    expect(nfc(notWord.hebrew)).toBe(nfc(toWord.hebrew)); // both אל
    const [n, t] = disambiguateGroupLabels([notWord, toWord]);
    expect(nfc(n.hebrew)).toBe(nfc("אַל"));
    expect(nfc(t.hebrew)).toBe(nfc("אֶל"));
    expect(nfc(disambiguateGroupLabels([notWord])[0].hebrew)).toBe(nfc("אל")); // no clash: bare letters
  });

  it("uses a distinctive Hebrew form when even the pointed words match (אֵת · אוֹתוֹ / אֵת · אִתּוֹ)", () => {
    const marker = groupLabel(wordGroupKey(word(36, 853))!, [word(36, 853)]);
    const withWord = groupLabel(wordGroupKey(word(37, 854))!, [word(37, 854)]);
    const [m, w] = disambiguateGroupLabels([marker, withWord]);
    expect(nfc(m.hebrew)).toBe(nfc("אֵת · אוֹתוֹ"));
    expect(nfc(w.hebrew)).toBe(nfc("אֵת · אִתּוֹ"));
  });

  it("shows Aramaic chips by the same rule: bare letters, pointed only to tell chips apart", () => {
    const niqqud = /[\u0591-\u05BD\u05BF\u05C4\u05C5\u05C7]/;
    const image = groupLabel(wordGroupKey(word(50, 6755, "", "daniel", 3, 1))!, [word(50, 6755, "", "daniel", 3, 1)]);
    expect(nfc(image.hebrew)).toBe(nfc("צלם")); // צְלֵם joins Hebrew צֶלֶם: its root letters
    const floor = groupLabel(wordGroupKey(word(51, 147, "", "daniel", 2, 35))!, [word(51, 147, "", "daniel", 2, 35)]);
    expect(floor.hebrew.normalize("NFD")).not.toMatch(niqqud); // אִדַּר, an Aramaic word of its own
    const [doNot, to] = disambiguateGroupLabels([
      groupLabel(wordGroupKey(word(52, 409))!, [word(52, 409)]), // Aramaic אַל 'do not'
      groupLabel(wordGroupKey(word(53, 413))!, [word(53, 413)]), // אֶל 'to'
    ]);
    expect(nfc(doNot.hebrew)).toBe(nfc("אַל")); // same letters: pointed, like Hebrew chips
    expect(nfc(to.hebrew)).toBe(nfc("אֶל"));
    expect(nfc(disambiguateGroupLabels([image])[0].hebrew)).toBe(nfc("צלם"));
  });

  it("falls back to Hebrew homonym numerals, never Roman ones", () => {
    const a = { hebrew: "שש", english: "six", word: "שֵׁשׁ" };
    const b = { hebrew: "שש", english: "fine linen", word: "שֵׁשׁ" };
    const [x, y] = disambiguateGroupLabels([a, b]);
    expect(nfc(x.hebrew)).toBe(nfc("שֵׁשׁ א׳"));
    expect(nfc(y.hebrew)).toBe(nfc("שֵׁשׁ ב׳"));
    [x, y].forEach((l) => expect(l.hebrew).not.toMatch(/[IVX]/));
  });
});

describe("English chip labels", () => {
  const withStepGloss = (w: WordProps, gloss: string): WordProps =>
    ({ ...w, wordInformation: { hebrew: "", transliteration: "", gloss, morphology: "", strongsNumber: "", meaning: "" } }) as WordProps;

  it("uses the root data's label, not the STEP lookup (which cannot tell senses apart)", () => {
    // Gen 1:9 יִקָּווּ: STEP's first entry for H6960 is 'to await', but the word is קוה II 'gather'
    const words = [withStepGloss(word(40, 6960, "", "genesis", 1, 9), "to await"), withStepGloss(word(41, 4723, "", "genesis", 1, 10), "hope")];
    const label = groupLabel(wordGroupKey(words[0])!, words);
    expect(label.english).toBe(root(6960, "genesis", 1, 9).root?.gloss);
    expect(label.english).not.toBe("to await");
  });

  it("tells apart chips with the same English label in English, never with Hebrew", () => {
    const a = { hebrew: "קבץ", english: "gather", qualifier: "assemble" };
    const b = { hebrew: "לקט", english: "gather", qualifier: "harvest" };
    const [x, y] = disambiguateGroupLabels([a, b]);
    expect(x.english).toBe("gather (assemble)");
    expect(y.english).toBe("gather (harvest)");
    expect(disambiguateGroupLabels([a])[0].english).toBe("gather");
    const noQualifier = disambiguateGroupLabels([{ hebrew: "א", english: "x" }, { hebrew: "ב", english: "x" }]);
    noQualifier.forEach((l) => expect(l.english).not.toMatch(/[\u0590-\u05FF]/));
  });

  it("never falls back to Hebrew for the English label", () => {
    const untagged = [word(42, 0, "לוֹ"), word(43, 0, "לוֹ")];
    const label = groupLabel(wordGroupKey(untagged[0])!, untagged);
    expect(label.english).not.toMatch(/[\u0590-\u05FF]/);
  });

  it("uses the reviewed plain-English labels (טוב 'good', not BDB's first sense 'pleasant')", () => {
    expect(root(2896).root?.gloss).toBe("good");
    expect(root(1984).root?.gloss).toBe("praise");
    expect(root(2142).root?.gloss).toBe("remember"); // no infinitive "to" on chips
    expect(root(3820).root?.gloss).toBe("heart");
    expect(root(6960, "genesis", 1, 9).root?.gloss).not.toMatch(/await|hope/); // קוה II, not קוה I
    expect(root(853).root?.gloss).toBe("object marker");
  });
});

describe("familiar forms", () => {
  it("shows plural-only nouns as they occur in the Bible, not the lexicon's unused singular", () => {
    expect(nfc(root(4325).root?.label)).toBe(nfc("מַיִם")); // water: BDB/STEP cite מַי
    expect(nfc(root(8064).root?.label)).toBe(nfc("שָׁמַיִם")); // no dagesh leaking in from הַשָּׁמַיִם
  });

  it("keeps ordinary dictionary forms", () => {
    expect(nfc(root(1004).root?.label)).toBe(nfc("בַּיִת"));
    expect(nfc(root(3117).root?.label)).toBe(nfc("יוֹם"));
  });
});

describe("unpointed chip labels", () => {
  it("strips vowels, dagesh and accents but keeps the shin/sin dot", async () => {
    const { unpointed } = await import("../utils");
    expect(nfc(unpointed("שָׁמַיִם"))).toBe(nfc("שׁמים"));
    expect(nfc(unpointed("שְׂעֹרָה"))).toBe(nfc("שׂערה"));
    expect(unpointed("כִּֽי")).toBe("כי");
    expect(unpointed("וּבְמוֹשַׁב")).toBe(nfc("ובמושׁב"));
  });
});

describe("divine names", () => {
  it("puts יהוה, יָהּ and יֱהוִה in one group labelled Yahweh", () => {
    expect(rootId(3050)).toBe(rootId(3068));
    expect(rootId(3069)).toBe(rootId(3068));
    const words = [word(50, 3068), word(51, 3050)];
    const label = groupLabel(wordGroupKey(words[0])!, words);
    expect(label.hebrew).toBe("יהוה");
    expect(label.english).toBe("Yahweh");
  });

  it("shows the divine titles in common English: אֱלֹהִים is God", () => {
    const withStepGloss = (w: WordProps, gloss: string): WordProps =>
      ({ ...w, wordInformation: { hebrew: "", transliteration: "", gloss, morphology: "", strongsNumber: "", meaning: "" } }) as WordProps;
    const elohim = [withStepGloss(word(60, 430), "God"), withStepGloss(word(61, 430), "God")];
    expect(groupLabel(wordGroupKey(elohim[0])!, elohim).english).toBe("God");
  });

  it("merges Aramaic words with the same Hebrew word, but not synonyms from other roots", () => {
    expect(rootId(3606)).toBe(rootId(3605)); // Aramaic כֹּל with Hebrew כֹּל
    expect(rootId(1722)).toBe(rootId(2091)); // Aramaic דְּהַב with Hebrew זָהָב
    expect(rootId(5922)).toBe(rootId(5921)); // Aramaic עַל with Hebrew עַל
    expect(rootId(1247)).not.toBe(rootId(1121)); // Aramaic בַּר is another root than בֵּן
  });

  it("puts אֱלֹהִים, אֵל, אֱלוֹהַּ and Aramaic אֱלָהּ in one group, shown as the full word אלהים", () => {
    expect(new Set([430, 410, 433, 426].map((s) => rootId(s))).size).toBe(1);
    const words = [word(62, 430), word(63, 410)];
    const label = groupLabel(wordGroupKey(words[0])!, words);
    expect(label.hebrew).toBe("אלהים"); // not the bare letters אלה, which read as אֵלֶּה 'these'
    expect(label.english).toBe("God");
    expect(rootId(428)).not.toBe(rootId(430)); // אֵלֶּה 'these' stays apart
  });
});

describe("label cleanup", () => {
  it("drops the invisible joiner some source words carry (ירושׁלם)", async () => {
    const { unpointed } = await import("../utils");
    expect(unpointed("יְרוּשָׁלִַ͏ם")).toBe("ירושׁלם".normalize("NFC"));
    expect(root(3389).lemma).not.toContain("͏");
  });
});
