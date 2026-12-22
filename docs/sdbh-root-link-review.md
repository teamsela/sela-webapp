# SDBH root-link review

This list compares the word links in Reinier de Blois's *Semantic Dictionary of Biblical
Hebrew* (SDBH) with Sela's Repeated Roots groups. It decides each disagreement by the
principles the project owner set, listed below. The approved merges are applied in this same
change through `scripts/roots/decisions/` and the normal rebuild (see "Applied" at the end).

- Source: SDBH v0.9.4 (UBS open license, CC BY-SA 4.0),
  `ubsicap/ubs-open-license/dictionaries/hebrew/JSON/UBSHebrewDic-v0.9.4-en.JSON`.
  SDBH has no root field. Its only root-like information is `BaseForms[].RelatedLemmas`.
- Script: `scripts/roots/sdbh_link_review.py` (re-runnable; usage in its docstring).
- All 350 disagreeing group pairs: `docs/sdbh-root-link-review-pairs.tsv`.

## Method

1. For every SDBH entry, map the entry and each related lemma to Strong's numbers. The entry
   uses its own `StrongCodes`. A related lemma is looked up by the `Lemma` of the other
   entries (NFC on both sides); `H`/`A` prefixes and homonym letters (`H1106a`) are kept.
2. Keep only `kind == word` rows of `data/roots/root_map.csv` that have a root group. Names
   and particles are dropped.
3. If *any* reading of one side shares a group with *any* reading of the other, the link
   agrees. This is new since the first run: a lemma that SDBH uses for several homonyms (בלה,
   בֶּלַע) no longer counts as a disagreement just because one of its readings differs.
4. Disagreements are deduplicated by the pair of groups and sorted into three categories:
   - **decided-split**: either word's `notes` records an earlier split (`split from …`,
     `(meaning)`, `(audit)`).
   - **homonym**: two numbered BDB roots with the same letters (שׁמר I "keep" / שׁמר II "lees").
   - **different-root**: everything else, including words that are a group of their own
     (BDB primary words and Aramaic words). All candidates come from this category.

## Principles (owner, Dec 2026)

1. **Split by meaning.** A group means shared meaning. Linking דבר "speak" with דְּבוֹרָה "bee"
   has no use in a repeated-words tool, so meaning splits stay.
2. **Homonyms stay separate.** Sound-alikes and wordplay belong to the planned rhyme and
   wordplay detectors, not to Repeated Roots.
3. **Meanings that are not related are never linked**, whatever the etymology says.
4. **Stay true to "repeated roots".** Weak-letter shifts (א ↔ ה, hollow ↔ I-yod or I-nun) and
   doubling (עול ↔ עולל) are still the same root. Words spelled with different strong
   consonants hardly count as one root.
5. **Accepted outright:** Aramaic twins of a Hebrew word, and other spellings of the same word.
6. In every case, ask what the tool does: does the link help the reader, or distract?

## Why there are so many disagreements

SDBH's related-lemma field records **etymology**, mostly the same root analysis as BDB and
Strong's. Sela groups by **meaning**, so the two disagree in predictable ways:

| Cause | Pairs | Decision |
|---|---:|---|
| Counted from both ends: 720 raw links are 350 pairs; 266 pairs account for 636 raw links | — | — |
| Sela's meaning splits (דבר "speak" / דְּבוֹרָה "bee") | 134 | keep (principle 1) |
| Same letters, different homonym (שׁמר "keep" / שֶׁמֶר "lees") | 53 | keep (principle 2) |
| Aramaic words | 14 | mostly merge (section A) |
| Words BDB lists on their own, tied to a root by SDBH | 54 | mostly keep; spellings and plain derivatives merge |
| Roots sharing two letters | 82 | merge only weak-letter and doubling pairs with related meaning |
| Phrases, and pairs with no clear link | 13 | keep |

## Summary

| Result | Count |
|---|---:|
| Links that agree with Sela | 4,896 |
| Links skipped (name, particle, no root, or no Strong's match) | 1,223 |
| Links that disagree (raw) | 720 |
| Disagreeing group pairs | **350** |
| · decided-split (kept) | 134 |
| · homonym (kept) | 53 |
| · different-root | 163 |
| **Merge (A–C, plus D2, D3, D6)** | **51** |
| **Kept apart after review (D1, D4, D5)** | **3** |

## A. Aramaic twins (approved: merge)

| # | Aramaic word | Joins | Occ. moved |
|---|---|---|---:|
| A1 | חֵלֶם "dream" H2493 | חָלַם / חֲלוֹם "dream" · חלם II | 22 |
| A2 | עָלַם "eternity" H5957 | עוֹלָם · עלם III (not עלם I "conceal", which SDBH picked by its letters) | 20 |
| A3 | רְמָא "cast" H7412 | רָמָה "cast" H7411a · רמה I | 12 |
| A4 | שְׁרָא "loosen" H8271 | שָׁרָה "let loose" H8281 · שרה III | 6 |
| A5 | חֲטָי "sin" H2408 (+ חַטָּאָה, חַטָּיָא) | חטא | 4 |
| A6 | פַּרְשֶׁגֶן "copy" H6573 | Hebrew פַּרְשֶׁגֶן H6572a and פַּתְשֶׁגֶן H6572b: one group for all three | 3 + 1 + 3 |
| A7 | שְׁלֵה "at ease" H7954 (+ שְׁלֵוָה) | שָׁלֵו · שלה I | 2 |
| A8 | זְרַע "seed" H2234 | זֶרַע · זרע I | 1 |
| A9 | חַסִּיר "lacking" H2627 | חסר | 1 |
| A10 | עֲמִיק "deep" H5994 | עמק | 1 |
| A11 | נְתִין "temple servant" H5412 | נְתִינִים · נתן | 1 |
| A12 | כְּרַז "proclaim" H3745 | Aramaic כָּרוֹז "herald" H3744 | 1 |

## B. The same word spelled differently (approved: merge)

| # | Words | Note | Occ. moved |
|---|---|---|---:|
| B1 | קוֹבַע H6959 → כּוֹבַע H3553 "helmet" | כ / ק | 2 |
| B2 | סִרְיֹן H5630 → שִׁרְיוֹן H8302b "armour" | ס / שׁ | 2 |
| B3 | נִשְׁכָּה H5393 → לִשְׁכָּה H3957 "chamber" | נ / ל | 3 |
| B4 | צֹנֶה H6792 → צֹאן H6629 "flock" | | 2 |
| B5 | שַׁלְאֲנָן H7946 → שַׁאֲנָן H7600 "at ease" | | 1 |
| B6 | הֵיךְ H1963 → אֵיךְ H349a "how?" | א / ה | 2 |
| B7 | טָחַח H2902b → טוּחַ H2902a "plaster" | one Strong's number | 1 |
| B8 | אֶתְנָה H866 ↔ אֶתְנַן H868 "hire" | Strong's: "the same as 866", but now in two groups | 1 |
| B9 | נָתַס H5420 → נָתַץ H5422 "tear down" | Job 30:13, ס / צ | 1 |
| B10 | סער "storm" (סַעַר, סְעָרָה) ↔ שׂער II "storm" (שַׂעַר, שְׂעָרָה) | ס / שׂ. Only with שׂער II; שׂער I "hair, goat" stays apart | 7 |

## C. The same root and a related meaning, now split (merge under principle 4)

Each pair passes three tests: the meaning is related, the root is recognizably the same (weak
letters or doubling only), and the link would help the reader.

| # | Words | Shift | Occ. moved |
|---|---|---|---:|
| C1 | תְּשִׁיעִי "ninth" → תֵּשַׁע "nine" | every other ordinal is already with its cardinal | 18 |
| C2 | אַלְמָנָה "widow", אַלְמָנוּת, אַלְמָן, אַלְמֹן: four groups into one (**not** with אָלַם "bind") | | 6 |
| C3 | קַשָּׁת "archer" → קֶשֶׁת "bow" | | 1 |
| C4 | מַחְמֶצֶת "leavened" → חמץ | | 2 |
| C5 | מְרוֹחַ "crushed" → מָרַח "rub" | | 1 |
| C6 | כְּנַעַן "merchant" ↔ כְּנַעֲנִי "trader" (common nouns, not the names) | | 4 |
| C7 | תְּרוּפָה "healing" → רפא | hollow / III-א | 1 |
| C8 | חלא "be sick" (+ תַּחֲלֻאִים) → חלה | א / ה | 6 |
| C9 | חבה "hide" (+ חֶבְיוֹן) → חבא | א / ה | 6 |
| C10 | חפא "cover" → חפה | א / ה | 1 |
| C11 | חקה "carve" → חקק (חֹק, חֻקָּה) | doubling | 4 |
| C12 | חפה "cover" ↔ חפף (חֻפָּה "canopy") | doubling | 4 |
| C13 | גוד "attack" → גדד (גְּדוּד "band"; Gen 49:19) | hollow / doubling | 3 |
| C14 | גֶּבֶא "cistern" ↔ גוב (גֵּב "pit", גּוּב "dig") | hollow / III-א | 2 |
| C15 | ~~גּוּפָה "body" ↔ גַּף "body"~~ **dropped on review**: in use גַּף means "alone" / "heights", not "corpse" | hollow / doubling | 2 |
| C16 | עול "give suck, suckling" ↔ עלל II (עוֹלֵל "child") | doubling (the owner's own example) | 8 |
| C17 | יקשׁ / נקשׁ / קושׁ "lay a snare" (מוֹקֵשׁ, יָקוּשׁ) | I-yod / I-nun / hollow | 6 |
| C18 | שׁסה "plunder" ↔ שׁסס (שָׁאַס, מְשִׁסָּה) | III-he / doubling | 11 |
| C19 | ישם "be desolate" (יְשִׁימוֹן) → שׁמם | I-yod / doubling | 18 |
| C20 | נוד "wander" ↔ נדד "flee, wander" | hollow / doubling | 28 |
| C21 | תְּקוּפָה "circuit" → נקף "go around" | hollow / I-nun | 4 |
| C22 | יעז "be fierce" (Isa 33:19) → עזז | I-yod / doubling | 1 |
| C23 | מָעוֹז "stronghold" (עוז) ↔ עזז (עֹז "strength"); e.g. Ps 28:8 עֹז … וּמָעוֹז | hollow / doubling | 41 |
| C24 | רבב (רַב, רֹב, רְבָבָה) ↔ רבה (רָבָה, מַרְבִּית) "be many" | doubling / III-he | 286 |
| C25 | שָׂפָם "moustache, upper lip" → שָׂפָה "lip" | | 5 |
| C26 | אַגְמוֹן "reed" → אֲגַם "marsh pool" | | 5 |

Notes on C:
- **C17:** the נקשׁ group also holds Aramaic נְקַשׁ "knock" (Dan 5:6), which is a different word
  from Hebrew נָקַשׁ "lay a snare". It belongs on its own. This problem is already in the data.
- **C24:** this brings אַרְבֶּה "locust" (24) into the "many" family. Split it off by meaning if that
  would distract.

## D. Owner's call (decided: owner agreed with every lean)

| # | Words | For | Against | Decision |
|---|---|---|---|---|
| D1 | אִשָּׁה "woman" (782) ↔ אִישׁ "man" (2,187) | Gen 2:23; both mean "person"; share אשׁ | Most likely different roots (*ʾnṯ / *ʾyš). אִישׁ also means "each", so the merged group would light up almost every narrative chapter. Gen 2:23 is wordplay | **keep apart** |
| D2 | יחם + חֵמָה "wrath" (136) ↔ חמם "warm" (חֹם, חַמָּה "sun") | weak letter / doubling; both "heat" | puts "wrath" with "sun" | **merge** |
| D3 | שׁוא II (שׁוֹאָה "devastation") ↔ שׁאה I (שָׁאוֹן "roar", שָׁאוּ "lie waste") | hollow / III-he; BDB: "crash into ruins"; Zeph 1:15 שֹׁאָה וּמְשׁוֹאָה | "roar" and "ruin" read as two meanings | **merge** |
| D4 | סור "turn aside" (311) ↔ סרר "be stubborn" (20) | hollow / doubling; Jer 5:23 סוֹרֵר … סָרוּ | likely different roots; "stubborn" is not "turn aside"; Jer 5:23 is wordplay | **keep apart** |
| D5 | אֶתְנַן / אֶתְנָה "hire" ↔ נתן "give" | contains נתן; a "hire" is something given (Hos 2:14) | BDB derives it from תנה, which Sela has (תָּנָה "hire", Hos 8:9–10) | **keep apart** (B8 still merges אֶתְנָה/אֶתְנַן) |
| D6 | מַזָּלוֹת (2 Kgs 23:5) ↔ מַזָּרוֹת (Job 38:32) "constellations" | probably one word with ל / ר | uncertain hapaxes | **merge** as a spelling |

## Keep apart (everything else)

Each row breaks at least one principle.

- **Meaning not related (principle 3):** בֵּן "son" / בנה "build"; מַצָּה / מצץ; תִּירוֹשׁ / ירשׁ;
  עַקְרָב "scorpion" / קרב; אֶשְׁכּוֹל "cluster" / שׁכל; בָּכָא "balsam" / בכה; חֶלְבְּנָה / חָלָב, חֵלֶב;
  מִסְכֵּן / סכן; כִּבְשָׁן "kiln" / כבשׁ; סִרְפָּד / שׂרף; עֲטַלֵּף "bat" / עטף; מִשְׁאֶרֶת / נשׂא;
  תַּחְבֻּלָה "guidance" / חבל "rope"; חוּם "brown" / חמם; צִיצִת "tassel" / צִיץ "blossom";
  the widow words / אלם "bind"; אַלְמֹנִי / אלם; מוֹרָה "razor" / ערה; מֵן "string" / מנה;
  לֹט "myrrh" / לוט; חַלָּמוּת / חלם; חַשְׁמַן / שׁמן; פֹּת / מִפְתָּן; מְעָרָה "cave", מַעֲרֹם / ערה;
  עַיִר "donkey" / עוּר; עַיִט / עטה; עִיף / עֵיפָה; יקע / נקע; ספק "clap" / שׂפק "suffice";
  נקב "pierce" / קבב "curse"; אוה / הַוָּה (that word also means "ruin"); אֲבַעְבֻּעֹת / נבע;
  חרר / נַחֲרָה; מהה / תמהּ; מרא / מרה; נאה / נָוֶה; קוֹץ / קצץ; קִיקָלוֹן / קלה (already with קלל);
  שׂוּר / שׂרה; פֵּאָה / יפה; צָבָא / צְבִי.
- **Different strong consonants (principle 4):** יצא / צֹאן; סוּר / שׂוּר; גרז / גזר (letters
  in another order); טפל / תָּפֵל (ט / ת); דמה / דמם; מאס / מסס; ירא / ירה; אהל / הלל; דַּל / דֶּלֶת;
  הוֹד / ידה; בַּד / בדא; ברה, ברא / בְּרוֹת; גאל / געל; חבשׁ / חֵשֶׁב; חֶרֶס / חֶרֶשׂ; גלל / מַגָּל;
  אֶשְׁנָב / נשׁב; זַלְעָפָה / זעף; ערף / רעף; צור / יצר; סָפָה / יסף; סַלְסִלָּה / זַלְזַל;
  מִפְלָשׂ / מִפְרָשׂ; קִפֹּד / קִפּוֹז; שׁכה / אֶשֶׁךְ; מַסָּח / נסח; מַטְוֶה / תוה; יאל / אִוֶּלֶת; מָדוּ / מדד.
- **Wordplay, with the root already placed correctly (principle 2):** שְׁבוּת / שׁוּב (the idiom
  שׁוּב שְׁבוּת); צַלְמָוֶת / מָוֶת (already with צֵל "shade"); שִׁלְשֹׁם / יוֹם; נֵס / נוס; נוס / נסס.
- **Uncertain or technical meanings:** נְפִלִים / נפל; שִׁגָּיוֹן / שׁגה; תּוֹלָל / ילל;
  הֵם "tumult" (Ezek 7:11) / המה; פְּרָזוֹן / פֶּרֶז; עַיִשׁ / עָשׁ; כֹּמֶר / כמר; שׁוּעַ / שׁוע.
- **Phrases:** אֶבֶן הַזֹּחֶלֶת, אֶבֶן בֹּהַן, בֵּית אַשְׁבֵּעַ, כְּפַר הָעַמּוֹנִי, שְׂדֵה צֹפִים.
- **SDBH chose the wrong homonym** while Sela is already right: מַרְפֵּא (with רפא, not רפה),
  סָרָה (with סור), עֹל / Aramaic עלל, מִשְׁרָה / שְׁרָא and שִׁרְיָה / שְׁרָא (A4 covers the real pair),
  רְמָא / רָמוּת (A3 covers the real pair).

## Applied

- **A–C and D2, D3, D6** (50 merges; C15 dropped): `move` entries in `audit_fixes.json`, each
  reason naming its tag. A moved word takes the root letters of the family it joins and keeps
  its reviewed English label (`member_labels.json`, `verb_labels.json`).
- **More Aramaic twins** (owner: "merge the Aramaic ones"): 76 Aramaic words that are the same
  word as a Hebrew one in letters and meaning, found by scanning every Aramaic-only group,
  were added to `aramaic_twins.json` (צְלֵם/צֶלֶם, הֵיכַל/הֵיכָל, לָא/לֹא, שְׁנָא/שָׁנָא, בַּר/בַּר "son",
  שְׂעַר/שֵׂעָר "hair" …); Aramaic קְצַץ "cut off" moved from קצה to קצץ. Kept apart because the
  meaning differs: אִדַּר "threshing floor", אֲרִיךְ "fitting", אֹשׁ "foundation", בָּל "mind",
  גַּף "wing", גְּשֵׁם "body", הֲלָךְ "toll", יְעַט "advise", כָּה "here", מָאן "vessel", עִלָּה "pretext",
  פְּלַח "serve", צְבָא "desire", קְנָא "buy", רְחַץ "trust", שְׁכַח "find", שְׁמַשׁ "minister",
  שָׁעָה "hour", תּוֹר "bull", גַּו "midst" (Hebrew גַּו is "back") and נְקַשׁ "knock".
- Every Aramaic twin, old and new, now has its own member label, so a chip follows its
  meaning (שְׂעַר "hair", not the family's "male goat"; חֵיוָא "beast", not "live").
- Qualifiers that existed only to tell a Hebrew word from its Aramaic twin, and can no longer
  appear, were removed.
- **Names** (owner: names spanning several roots break chips; move them to names): 29 peoples
  and clans filed as words (Jebusite, Moabite, Ammonite, Gileadite, Cushite, Kenite, the
  Babylonians, "the X-ite" clans …), the month Bul, the places Harmon and Silla, Reba, and
  Pharaoh are now names, as Edomite, Egyptian, Philistine and Nisan already were. Kept as words:
  titles with a meaning (Rab-saris "chief officer", Tirshatha "governor"), teraphim, Lilith
  "night creature", Urim, Sabbath, Sheol, the star names, and "in Aramaic" / "in Hebrew".
- גָּד "fortune" is split from גדד "troop" (it does not occur in Sela's text: Gen 30:11 reads
  בגד, Isa 65:11 the deity Gad).
- Also fixed while checking: the gentilic "Canaanite" is a name; a Strong's number that covers
  a name and a word (קוּם, רֹאשׁ, לֵב, גּוֹי …) no longer hides the word's 3,302 occurrences.
