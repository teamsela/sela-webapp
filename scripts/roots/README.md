# Hebrew root data

Builds the root map used by double-click "select all repeated words" and the Motif tool's
Identical Words panel. Output: `src/lib/roots/rootData.json` (loaded server-side by `src/lib/roots`).

## Sources (CC BY 4.0, credited in the study footer)

- [openscriptures/HebrewLexicon](https://github.com/openscriptures/HebrewLexicon): BDB lexical index
  (root structure), Strong's dictionary (name etymologies). Built from commit `21c9add`.
- [openscriptures/morphhb](https://github.com/openscriptures/morphhb): OSHB word-level augmented Strong's
  numbers, used to tell homonyms apart per word (e.g. ענה "answer" vs ענה "sing"). Built from commit `db6c5c9`.

## Rules (decided with the project owner)

- A root group means a **shared meaning**. Words with the same letters but unrelated meanings are split
  (e.g. דבר "speak" / מִדְבָּר "wilderness" / דֶּבֶר "plague"). Sound-alikes are left to rhyme tools.
- Homonyms are separate roots (no "sound-alike" mode).
- Proper names (people, places, peoples, months) match **only the same name**, never other words of
  their root: Azariah is not grouped with עֵזֶר "help". Name etymologies (Strong's, often folk
  etymology) are too unreliable, and a name built from several roots has no single root chip. One
  name under several Strong's numbers is one name (`decisions/name_groups.json`): its Hebrew and
  Aramaic entries (דָּנִיֵּאל), its long and short spellings (יְהוֹנָתָן / יוֹנָתָן), written/read variants,
  and names spelled with the same letters (שְׁכֶם the city / שֶׁכֶם the man). Different names that
  English spells alike (חָם / הָם) stay apart. A name written as two words (בֵּית לֶחֶם) counts once.
  Names' English labels follow the spellings of STEPBible.org's TBESH lexicon (CC BY 4.0: Joshua, Absalom, not Strong's Jehoshua,
  Abishalom), reviewed so each still names what the text names (`decisions/word_labels.json`).
  Names are decided **per occurrence**, not per dictionary entry: a Strong's number that covers a name
  and a word (Haggedolim / גָּדוֹל "great") is a name only in the name's own occurrences. Where the
  lexicons call something a name but Sela's Hebrew text (heb_bible) tags it as an ordinary word, it is
  read as a word and joins the family BDB files it under: Mara "bitter" (Ruth 1:20), Abaddon
  "destruction", Rahab, Thummim (`decisions/name_words.json`). A name written as two words from
  different roots joins one family per part (מָגוֹר מִסָּבִיב "terror / around", Jer 20:3, linking it to
  Jer 20:10). The other way round, a word the text tags as part of a name in one verse is a name there
  only (יְמִינִי "Benjaminite", 1 Sam 9:1, not "right hand"). Each case is reviewed: the tag is sometimes
  on the wrong word, the ordinary word used for a place (the Negev, the Nile, the valley) stays a word,
  and a name stays a name where its family would mislead (Asherah would read as אַשְׁרֵי "blessed",
  Ophel as "tumor").
  God's names are the exception, as two groups: יהוה, יָהּ, יֱהוִה ("Yahweh"), and אֱלֹהִים, אֵל,
  אֱלוֹהַּ, Aramaic אֱלָהּ ("God", chip אלהים: BDB's bare letters אלה would read as אֵלֶּה "these").
- Words written as several words (אַל־תַּשְׁחֵת, יְפֵה־פִיָּה; `compounds` in the data) have one heb_bible
  row per part with the same Strong's number. The parts count as one occurrence, so a compound
  is never its own "repetition". (Repeats such as קֹדֶשׁ הַקֳּדָשִׁים are two words and do count.)
- Function words (prepositions, conjunctions, particles, pronouns) match exactly only.
- Aramaic words join their Hebrew cognate's root, including regular sound shifts (ד=ז, ת=שׁ).
  Aramaic words that are the same word as a Hebrew one (כֹּל/כֹּל, עַל/עַל, זָהָב/דְּהַב) join its group
  (`decisions/aramaic_twins.json`); Aramaic synonyms from other roots (בַּר/בֵּן, טוּר/הַר) do not.
  A twin keeps its own English label in the family it joins (שְׂעַר "hair" in the family named
  שָׂעִיר "male goat").

## Motif chip labels

Chips show **unpointed** letters, so they name the root and its family rather than one word
(ישׁב, not יָשַׁב; shin/sin dots are kept). Families named by their noun show the noun's letters
(שנים "two", לב "heart"), since their root letters can read as another word (שׁנה "year"). The pointed `label` below is shown in the tooltip
("יָשַׁב · sit"); for root groups the chip shows the root letters, otherwise the word's letters.

- Each family is **named the way a Hebrew teacher would present and gloss it**
  (reviewed for all 1,055 families with both a verb and nouns): the representative word, verb or
  noun (`decisions/teacher_naming.json`), and the gloss students learn (`decisions/root_labels.json`).
  מֶלֶךְ "king", דָּבָר "word", דֶּרֶךְ "way", סֵפֶר "book", זֶבַח "sacrifice" (not the more frequent
  מִזְבֵּחַ "altar"), but the verbs יָשַׁב "sit", שָׁפַט "judge". Families it doesn't list fall back to
  frequency: named by the verb when the verb is over half of the family's uses, otherwise by the
  most common noun.
- **The English label follows the passage**: every word of a family has one fixed, reviewed label
  for its best sense (`rootData.words`; nouns in `decisions/member_labels.json`, verbs of noun-named
  families in `decisions/verb_labels.json`), and a chip shows the label of the family word the open
  passage uses most, never the translation used in a verse. A chapter full of חֹדֶשׁ reads "month";
  Ps 51:10's חַדֵּשׁ reads "new" (the family's own label, which already fits the verb); the ספר family's
  verb reads "count", not "book". On a tie the family's own label wins. The Hebrew chip text is unchanged.
- Tooltip word for a verb: its qatal (3ms perfect), the form lexicons and vocabulary lists cite:
  - qal is the verb's main stem → the qal qatal (יָשַׁב, אָמַר)
  - another stem dominates → that stem's attested qatal, in its textbook form (דִּבֵּר, הֶאֱזִין,
    הִשְׁחִית), not BDB's rare or unused qal; hollow verbs keep their usual citation form (שׁוּב, קוּם);
    if the text has no 3ms perfect of that stem, BDB's citation form (סָפַר, not passive סֻפַּר)
  - verb uses are counted per homonym (OSHB letters), so לחם "bread" is not named by לחם "to fight"
- Groups split off by meaning, and roots with only one word in the Bible, show that word
  (דְּבוֹרָה "bee", שָׁמַיִם "heavens").
- Words without a root (particles, names) show their dictionary form (כִּי), not the inflected word.
  יהוה stays unpointed. The few lexicon forms without vowels use the word as pointed in the text.
- Familiar forms: nouns that only ever occur in the plural or dual show their real plural form
  from the text (מַיִם, not the lexicons' unused singular מַי), taken from standalone occurrences
  (no prefix dagesh), with dagesh lene restored and the non-pausal ‑ַיִם ending preferred.
  Verbs, names, particles and ordinary nouns keep their dictionary form.
- When two chips in the same passage share letters, they show their pointed words instead
  (עָנָה / עִנָּה, אַל / אֶל). If even those match, a distinctive form (אֵת · אוֹתוֹ / אֵת · אִתּוֹ) or the
  Hebrew dictionaries' homonym numerals (שֵׁשׁ א׳ / שֵׁשׁ ב׳); never Roman numerals.
- English verb labels drop the infinitive "to" ("remember", "long for", "be willing"); a bare verb
  that would read as a noun is reworded ("carry", not "bear"). Transliterations an English-only
  reader can't parse are replaced ("Teacher", not "Qoheleth"; "small weight", not "gerah"); God's
  names, personal names and established English Bible terms (shekel, ephod, Passover) are kept.
- English chips never show Hebrew. When two chips in one passage share an English label, each
  gets its reviewed qualifier from `decisions/chip_qualifiers.json` ("gather (assemble)" /
  "gather (glean)"; Hebrew/Aramaic pairs read "(Hebrew)" / "(Aramaic)").
- English labels are reviewed plain English (טוב 'good', not BDB's first sense 'pleasant').
  They are not taken from the STEP word lookup, which cannot tell the senses of one Strong's
  number apart. God's personal name shows as "Yahweh"; the titles as "God" (אֱלֹהִים, אֵל) and "Lord" (אֲדֹנָי).

`decisions/` holds the reviewed decisions; each kind of label lives in exactly one file:
- grouping: `meaning_out_*.json` (meaning-based splits; borderline cases resolved to the reviewed
  defaults), `review_aramaic_out.json` (Aramaic merges), `aramaic_twins.json` (Aramaic words that
  are the same word as a Hebrew one), `audit_fixes.json` (false-match audit of every family: words
  split off or moved to the family they belong to, and names filed as words, such as Ebenezer or
  Edomite, made names, and the rare word filed as a name, such as מוּל "in front of", made a word). It also holds the merges approved from the SDBH review
  (`docs/sdbh-root-link-review.md`): Aramaic twins, other spellings and by-forms of one word, and
  weak-letter or doubled-letter roots of the same meaning (עול / עולל). A moved word takes the root
  letters of the family it joins, so the chip shows one root.
- names: `name_words.json` (names read as words, two-word names split into parts, words that are a name in one verse)
- naming: `teacher_naming.json` (`{family key: "verb" | strong of the family noun}`)
- English: `root_labels.json` (each family), `word_labels.json` (words without a root),
  `member_labels.json` (each noun/adjective inside a family, keyed by Strong's number, or by
  `family|strong` when one Strong's number needs a different label in one family), `verb_labels.json` (verbs of
  noun-named families, and the few verbs with their own label), `chip_qualifiers.json` (brackets for
  chips that share a label)
`data/roots/root_map.csv` is the human-readable result, one row per Strong's number + homonym letter.

## Rebuild

```bash
mkdir -p /tmp/roots-src && cd /tmp/roots-src
git clone https://github.com/openscriptures/HebrewLexicon.git
git clone https://github.com/openscriptures/morphhb.git
cd -   # back to the repo root
python3 -I scripts/roots/build_rootmap.py /tmp/roots-src /tmp/rootmap_raw.csv
python3 -I scripts/roots/finalize.py /tmp/rootmap_raw.csv data/roots/root_map.csv
python3 -I scripts/roots/generate_app_data.py data/roots/root_map.csv /tmp/roots-src/morphhb src/lib/roots/rootData.json scripts/roots/decisions/heb_bible_layout.txt
```

`heb_bible` uses English (KJV) verse numbering; the generator converts OSHB's Hebrew verses using
OSHB's `KJV:` markers and, with the optional last argument, checks every book's chapter/verse
layout against `heb_bible` (snapshot in `decisions/heb_bible_layout.txt`). It should print
`layout check: all books match`.

To change a grouping, edit the relevant group in `decisions/meaning_out_*.json` and rerun the last
two steps; to change a label, edit its entry in the English decision files and rerun the last step.
