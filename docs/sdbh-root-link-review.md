# SDBH root-link review

A review list for the project owner. It compares the word links in Reinier de Blois's
*Semantic Dictionary of Biblical Hebrew* (SDBH) with Sela's Repeated Roots groups, and keeps
only the links that look like real improvements. **No root data is changed here.** Approved
rows would be applied later through `scripts/roots/decisions/` and the normal rebuild.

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

## Summary

| Result | Count |
|---|---:|
| Links that agree with Sela | 4,896 |
| Links skipped (name, particle, no root, or no Strong's match) | 1,223 |
| Links that disagree (raw) | 720 |
| Disagreeing group pairs | **350** |
| · decided-split | 134 |
| · homonym | 53 |
| · different-root | 163 |
| **Plausible candidates (below)** | **41 rows** |

The first run reported 426 pairs (154 / 113 / 159). Step 3 above removed about 75 false
disagreements. The stricter homonym test moved Aramaic words out of "homonym": Aramaic חֵלֶם
"dream" against Hebrew חלם "dream" is not a homonym, so it now lands in "different-root",
where it is a candidate.

### Why the other categories are excluded

- **decided-split (134):** each contradicts a reviewed meaning split, such as מִכְנָסַיִם
  "undergarments" split from כנס "gather". Re-opening them would undo decisions already made.
- **homonym (53):** SDBH linked by letters across BDB homonyms (שׁמר "keep" / שֶׁמֶר "lees",
  עַם "people" / עמם "darken"). Rule: homonyms are separate roots.
- **different-root, not listed (122):** sound-alikes (יצא "go out" / צֹאן "flock"), phrase
  and compound entries (אֶבֶן הַזֹּחֶלֶת, בֵּית אַשְׁבֵּעַ, כְּפַר הָעַמֹּנִי), Strong's folk etymologies
  (בֵּן from בנה, מַצָּה from מצץ, תִּירוֹשׁ from ירשׁ), and links to a different homonym of a word
  Sela already groups correctly (מַרְפֵּא is already with רפא; SDBH pointed it at רפה "sink").

## Candidates

"Occ. moved" is the number of occurrences that would join another group, normally the
smaller side. Etymology quotes are root_map's `strongs_etymology` (Strong's) unless marked
BDB. "Modern lexicons" gives what I know of HALOT/DCH from memory: check it before acting.

### A. Aramaic words not yet joined to their Hebrew word (recommend merge)

The existing rule already says these should join ("Aramaic twins join their Hebrew word").
They were missed because BDB lists each as an Aramaic word with no root, so the Aramaic-root
review (`review_aramaic_out.json`) never saw them.

| # | Aramaic word | Sela group now | Hebrew word · group | SDBH link | Evidence | Occ. moved | Rec. |
|---|---|---|---|---|---|---:|---|
| 1 | חֵלֶם "dream" H2493 | own group | חָלַם / חֲלוֹם "dream" H2492b · חלם II | חֵלֶם → חלם | same word; Daniel 2, 4, 7 | 22 | merge |
| 2 | עָלַם "eternity" H5957 | own group | עוֹלָם "long duration" H5769 · עלם III | עלם (SDBH chose עלם I "conceal" by letters) | same word | 20 | merge into עלם III, not I |
| 3 | רְמָא "cast" H7412 | own group | רָמָה "cast" H7411a · רמה I | רמה | Strong's: "corresponding to 7411" | 12 | merge |
| 4 | שְׁרָא "loosen" H8271 | own group | שָׁרָה "let loose" H8281 · שרה III | שׁרה | Strong's: "a root corresponding to that of 8293" | 6 | merge |
| 5 | חֲטָי "sin" H2408 (+ חַטָּאָה, חַטָּיָא) | own group | חָטָא "sin" H2398 · חטא | חטא | Strong's: "from a root corresponding to 2398" | 4 | merge |
| 6 | פַּרְשֶׁגֶן "copy" H6573 | own group | Hebrew פַּרְשֶׁגֶן H6572a and פַּתְשֶׁגֶן H6572b, each its own group | פַּתְשֶׁגֶן | one Persian loanword in three spellings | 3 + 1 + 3 | merge all three |
| 7 | שְׁלֵה "at ease" H7954 (+ שְׁלֵוָה) | own group | שָׁלֵו "quiet" H7961 · שלה I | שׁלה | same word | 2 | merge |
| 8 | זְרַע "seed" H2234 | own group | זֶרַע "seed" H2233 · זרע I | זרע | same word | 1 | merge |
| 9 | חַסִּיר "lacking" H2627 | own group | חָסֵר "lack" H2637 · חסר | חסר | same word | 1 | merge |
| 10 | עֲמִיק "deep" H5994 | own group | עָמֹק "deep" H6009 · עמק | עמק | Strong's: "corresponding to 6012" | 1 | merge |
| 11 | נְתִין "temple servant" H5412 | own group | נְתִינִים H5411 · נתן (already with "give") | נתן | Strong's: "corresponding to 5411" | 1 | merge |
| 12 | כְּרַז "proclaim" H3745 | own group | Aramaic כָּרוֹז "herald" H3744, own group | כָּרוֹז | Strong's: 3744 "from 3745" | 1 | merge the two with each other |

**Follow-up worth considering:** 270 Aramaic words (1,628 occurrences) still form a group of
their own. SDBH caught only these 12. A dedicated pass over the rest would probably find more.

### B. One word split across groups: spelling variants and plain derivatives (recommend merge)

| # | Word | Sela group now | Other word · group | SDBH link | Evidence | Occ. moved | Rec. |
|---|---|---|---|---|---|---:|---|
| 13 | תְּשִׁיעִי "ninth" H8671 | own group | תֵּשַׁע "nine" H8672 · own group | תֵּשַׁע | Strong's: "ordinal from 8672". Every other ordinal already joins its cardinal (רְבִיעִי/אַרְבַּע … עֲשִׂירִי/עֶשֶׂר); nine is the only exception | 18 | merge |
| 14 | קַשָּׁת "archer" H7199 | own group | קֶשֶׁת "bow" H7198 · own group | קֶשֶׁת | BDB: denominative of קֶשֶׁת | 1 | merge |
| 15 | מַחְמֶצֶת "leavened thing" H2557b | own group | חָמֵץ "be leavened" · חמץ I | חמץ | Strong's: "from 2556"; BDB under חמץ | 2 | merge |
| 16 | קוֹבַע "helmet" H6959 | own group | כּוֹבַע "helmet" H3553 · own group | כּוֹבַע | Strong's: "a form collateral to 3553" | 2 | merge |
| 17 | סִרְיֹן "armour" H5630 | own group | שִׁרְיוֹן "armour" H8302b · שרה VI | שִׁרְיוֹן | Strong's: "for 8302" | 2 | merge |
| 18 | נִשְׁכָּה "chamber" H5393 | own group | לִשְׁכָּה "chamber" H3957 · לשך | לִשְׁכָּה | Strong's: "for 3957" | 3 | merge |
| 19 | צֹנֶה "flocks" H6792 | own group | צֹאן "flock" H6629 · צאן | צֹאן | Strong's: "for 6629" | 2 | merge |
| 20 | שַׁלְאֲנָן "at ease" H7946 | own group | שַׁאֲנָן "at ease" H7600 · שאן | שׁאן | Strong's: "for 7600" | 1 | merge |
| 21 | הֵיךְ "how?" H1963 | היך | אֵיךְ "how?" H349a · group of אַי | אֵיךְ | Strong's: "another form for 349" | 2 | merge |
| 22 | טָחַח "be smeared" H2902b | טחח | טוּחַ "plaster" H2902a · טוח | טוח | same Strong's number (2902) | 1 | merge |
| 23 | מְרוֹחַ "crushed" H4790 | own group | מָרַח "rub" H4799 · מרח | מרח | Strong's: "from 4799" | 1 | merge |
| 24 | תְּרוּפָה "healing" H8644 | רוף | רָפָא "heal" H7495 · רפא | רפא | Strong's: "in the sense of its congener 7495"; gloss is "healing" | 1 | merge |
| 25 | אֶתְנָה "hire" H866 | תנה I | אֶתְנַן "harlot's hire" H868 · תנן II | (via נתן) | Strong's: 868 "the same as 866", yet Sela has them in different groups | 1 | merge the two (see #36 for נתן) |
| 26 | אַלְמָנָה "widow" H490, אַלְמָנוּת H491, אַלְמָן H488, אַלְמֹן H489 | four groups of one word each | each other | אלם | Strong's: 488 "from 481 … bereavement"; 490 and 491 "feminine of 488" | 6 (into אַלְמָנָה's 56) | merge the four with each other; **not** with אלם "bind" |

### C. By-forms: BDB separate roots with the same meaning (owner decides)

BDB lists these as separate roots, while modern lexicons often treat them as by-forms of one
root. Small ones lean merge; large ones change familiar groups.

| # | Words | Sela groups now | SDBH link | Evidence | Occ. moved | Rec. |
|---|---|---|---|---|---:|---|
| 27 | חָלָא "be sick" H2456 (+ תַּחֲלֻאִים) ↔ חָלָה "be weak/sick" H2470a | חלא I / חלה I | חלא → חלה | Strong's: "compare 2470"; HALOT: by-form of חלה | 6 | lean merge |
| 28 | חָקָה "carve" H2707 ↔ חָקַק "carve" H2710 (חֹק, חֻקָּה) | חקה / חקק | חקה → חקק | same gloss in Strong's; HALOT: by-form | 4 | lean merge |
| 29 | חָבָה "hide" H2247 (+ חֶבְיוֹן) ↔ חָבָא "hide" H2244 | חבה / חבא | חבא → חבה | Strong's: both "compare 2245"; HALOT: by-form | 6 | lean merge |
| 30 | חָפָא "do secretly" H2644 ↔ חָפָה "cover" H2645 | חפא / חפה | חפא → חפה | Strong's: "an orthographical variation of 2645" | 1 | lean merge |
| 31 | נָתַס "tear down" H5420 ↔ נָתַץ "pull down" H5422 | נתס / נתץ | נתס → נתץ | Job 30:13; usually read as a by-form of נתץ | 1 | lean merge |
| 32 | גּוּד "attack" H1464 ↔ גָּדַד / גְּדוּד "raiding band" H1413 | גוד / גדד | גדד → גוד | Strong's: "akin to 1413". Merging would show Gen 49:19 גָּד גְּדוּד יְגוּדֶנּוּ | 3 | lean merge |
| 33 | גּוּפָה "corpse" H1480 ↔ גַּף "body" H1610 | גוף (split from גוף "shut" by meaning) / גפף | גּוּפָה → גַּף | both mean "body"; this joins two meaning-split words, it does not undo a split | 2 | lean merge |
| 34 | יְשִׁימוֹן "wasteland" H3452 (+ יָשַׁם, יְשִׁימָה) ↔ שָׁמֵם "be desolate" H8074 | ישם II / שמם | יְשִׁימוֹן → שׁמם | BDB: ישם; HALOT: ישׁם by-form of שׁמם | 18 | owner decides |
| 35 | רָבַב "be many" H7231 (רַב, רֹב, רְבָבָה) ↔ רָבָה "be many" H7235a (מַרְבִּית, אַרְבֶּה) | רבב I (694) / רבה I (286) | רבב → רבה | Strong's: "compare 7241"; same meaning, classic geminate / III-he pair | 286 or 694 | owner decides; large change |

### D. Etymology questions with real exegetical weight (owner decides)

| # | Words | Sela groups now | SDBH link | Evidence | Occ. moved | Rec. |
|---|---|---|---|---|---:|---|
| 36 | אֶתְנַן / אֶתְנָה "hire" H868/H866 ↔ נָתַן "give" H5414 | תנן II, תנה I / נתן | אֶתְנַן → נתן | BDB: under תנה "hire" (Hos 8:9–10); several modern lexicons derive both from נתן ("gift"). Strong's 866: "from 8566" | 12 | owner decides (do #25 either way) |
| 37 | אִשָּׁה "woman" H802 ↔ אִישׁ "man" H376 | אנש III / איש | אִשָּׁה → אִישׁ | BDB: אִשָּׁה from אנשׁ, אִישׁ separate. Strong's 376: "contracted for 582 (or perhaps rather from an unused root…)". Comparative linguistics separates them (*ʾnṯ vs *ʾyš), but Gen 2:23 builds on the pair, and readers expect it | 782 | owner decides: the biggest single change on this list |
| 38 | יָחַם "be hot" H3179 + חֵמָה "wrath" H2534 ↔ חָמַם "be warm" H2552 (חֹם, חַמָּה "sun") | יחם (136) / חמם (44) | יחם → חמם | BDB: separate roots; HALOT also derives חֵמָה from יחם. Both mean "heat", but merging puts "wrath" with "sun" | 44 or 136 | owner decides; lean keep apart |
| 39 | צִיצִת "tassel, lock" H6734 ↔ צִיץ "blossom, ornament" H6731a | own group / צוץ I | צוץ → צִיצִת | Strong's: "feminine of 6731"; BDB lists it under ציץ | 4 | owner decides |
| 40 | שָׂפָם "moustache" H8222 ↔ שָׂפָה "lip" H8193 | own group / שפה I | שָׂפָה → שָׂפָם | Strong's: "from 8193" | 5 | owner decides |
| 41 | אַגְמוֹן "rush, reed" H100 ↔ אֲגַם "pool" H98 | own group / אגם (split from אגם "sad") | אֲגַם → אַגְמוֹן | Strong's: "from the same as 98" | 5 | owner decides; lean keep apart (a plant and a pool) |

### Checked and not recommended

These came up in the brief or look tempting, but I recommend keeping them apart:

- **חוּם "dark brown" ↔ חמם "warm":** only Strong's "unused root meaning to be warm"; the color
  has nothing to do with heat in use.
- **חֶלְבְּנָה "galbanum" ↔ חָלָב "milk" / חֵלֶב "fat":** the name of a resin, probably borrowed;
  the link to "fat" is a guess.
- **צַלְמָוֶת "deep darkness" ↔ מָוֶת "death":** Sela already puts it with צֵל "shade" (the
  Masoretic reading צֵל + מָוֶת). Many modern lexicons read צַלְמוּת "darkness" from another root.
  Leave it as decided.
- **נְפִלִים "Nephilim" ↔ נפל "fall":** folk etymology, and almost a name.
- **מִסְכֵּן "poor" ↔ סכן "be of use":** an Akkadian loanword (*muškēnu*).
- **בָּכָא "balsam tree" ↔ בכה "weep":** only the wordplay of Ps 84:6 (Heb. 84:7).

## Applying approved rows

Nothing here is applied. For each approved row, a later change edits the grouping decisions
(`meaning_out_*.json`, `audit_fixes.json` or `aramaic_twins.json` as fits the case, plus labels
for any new family member) and reruns the last two rebuild steps in `scripts/roots/README.md`.
