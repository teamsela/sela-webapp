# Semantic domain data (SDBH)

Turns Reinier de Blois's **Semantic Dictionary of Biblical Hebrew** (SDBH), as released by the United Bible
Societies, into plain CSV tables in `data/semantic-domains/`. They are the
data behind the Motif > Semantic Domains tool (`src/lib/semanticDomains`), next to the hand-made categories.

## Source and licence

- [ubsicap/ubs-open-license](https://github.com/ubsicap/ubs-open-license), `dictionaries/hebrew/JSON`,
  *UBS Dictionary of Biblical Hebrew* v0.9.4, English files. Built from commit `b5ec693`.
- [openscriptures/morphhb](https://github.com/openscriptures/morphhb) (CC BY 4.0), used to place each SDBH
  reference on a word of the text and convert it to heb_bible's English verse numbering. Commit `db6c5c9`,
  the same one `scripts/roots` uses.

SDBH is **CC BY-SA 4.0**. Any page that shows this data must credit it, for example:

> Semantic domains from the UBS Dictionary of Biblical Hebrew by Reinier de Blois, © United Bible Societies,
> adapted from the Semantic Dictionary of Biblical Hebrew © 2000–2023 United Bible Societies, CC BY-SA 4.0.

ShareAlike applies to the data: the tables here, and anything derived from them that we publish, stay CC BY-SA 4.0.
It does not extend to the app's code.

## Rebuild

```bash
mkdir -p ~/src && cd ~/src
git clone --depth 1 https://github.com/ubsicap/ubs-open-license
git clone --depth 1 https://github.com/openscriptures/morphhb
cd -  # back to sela-webapp
python3 -I scripts/semantic-domains/build_tables.py ~/src data/semantic-domains
```

It runs in about 5 seconds and prints how many occurrences were placed. Then rebuild the app's data:

```bash
python3 -I scripts/semantic-domains/generate_app_data.py data/semantic-domains src/lib/semanticDomains
```

This writes `domainData.json` (server side: each Strong's number's usual domains, plus the occurrences used in
another sense, ~0.9 MB) and `domainLabels.json` (client side: label, path and description of each domain, ~50 KB).
Only nouns, verbs and adjectives get domains; names, pronouns, particles, prepositions, conjunctions, adverbs and the
whole "Reference" branch are left out, since they fall in broad domains ("Space", "Time", "False") that would join
unrelated words. Domains are added to a passage's words after the passage cache, in `fetchPassageData`.

## Tables

| file | rows | what |
|---|---|---|
| `lexical_domains.csv` | 415 | The nested domain tree (5 levels): code, parent, label, full path ("Objects › Beings › Animals › Birds"), prototype word, description. |
| `contextual_domains.csv` | 216 | Flat themes ("Abundance", "Agriculture", "Animal Husbandry"…). **List only**: this SDBH release does not yet assign any word to them. |
| `senses.csv` | 16,645 | One row per word sense: lemma, Strong's codes, part of speech, glosses, short definition, lexical domain(s), source domain(s), synonyms, antonyms, collocations, number of occurrences. |
| `occurrences.csv` | 291,439 | One row per use of a sense in the Bible, keyed like heb_bible: book, English chapter and verse, the word's Strong's number, and `n` (the nth word with that Strong's number in the verse, as `src/lib/roots` keys its exceptions). |
| `strong_domains.csv` | 17,698 | Lemma-level summary: for each Strong's code, how many of its uses fall in each domain. The quick join for a first prototype. |
| `PREVIEW.md` | | Psalm 23 word by word, to see what the data says before building any UI. |

### Things to know

- **Domains are per sense, not per word.** אַגְמוֹן is *Plants* when it means "reed", but *Classes* in the idiom
  "palm branch and reed" (everyone, great and small). `occurrences.csv` says which sense each use is, so a tool
  can highlight only the uses that carry a given meaning.
- **Source domain.** About a third of the senses also name the domain they are derived or extended from:
  רֹעֶה "shepherd" is *Professions* with source *Ingest* (feeding), and figurative uses point back to their literal
  domain. A tool could offer these as a softer "related" layer.
- **Prefixes are separate.** SDBH counts וְ, בְּ, the article (also when it is hidden in בַּ / לַ) and the word as
  separate words, so a prefix's sense (בְּ "in" → *Space*) is keyed to the word it is attached to with
  `part = prefix`.
- **Coverage.** SDBH has about 90% of the Old Testament's vocabulary. Missing words (for example עַל) simply have
  no rows.
- **Alignment.** SDBH cites Hebrew verse numbers and word positions. The script finds the same position in the
  OSHB text and records how sure it is in `alignment`:
  - `exact` (80%): the word at that position has the entry's Strong's number;
  - `position` (15%): the position holds a word, but SDBH and OSHB give it different Strong's numbers (mostly
    prefixes such as בְּ, and homonyms numbered differently). Spot checks show the right word;
  - `nearby` (5%): the entry's Strong's number is 1–3 positions away, and that word is used;
  - `unaligned` (0.1%): neither; the row keeps only the SDBH reference.
