"""Step 2: build the app's semantic domain data from the CSV tables made by build_tables.py.

Usage: python3 -I generate_app_data.py <tables_dir> <out_dir>
       (normally: data/semantic-domains src/lib/semanticDomains)

Writes:
  domainData.json    server-side lookup, word occurrence -> domain codes (loaded by src/lib/semanticDomains)
  domainLabels.json  client-side labels for the domains that occur: code -> [chip label, path, description]

Only content words get domains: nouns, verbs and adjectives. Proper names, pronouns, particles, prepositions,
conjunctions and adverbs are left out (they land in broad domains such as "Space" or "False" and would join
unrelated words), and so is the whole "Reference" branch (names and pronouns). Prefixes (וְ, בְּ, the article)
are not words in heb_bible and get nothing.
"""
import csv, json, os, sys, collections

TABLES, OUT = sys.argv[1], sys.argv[2]
CONTENT_POS = ('verb', 'noun', 'adj', 'vH', 'vh')  # vH / vh: two verb entries with a typo in SDBH's part of speech


def rows(name):
    with open(os.path.join(TABLES, name), encoding='utf-8') as f:
        return list(csv.DictReader(f))


domains = {r['code']: r for r in rows('lexical_domains.csv')}
sense_domains = {}
for s in rows('senses.csv'):
    keep = s['part_of_speech'].split(' ')[0] in CONTENT_POS
    sense_domains[s['sense_id']] = tuple(
        c for c in s['domain_codes'].split('; ') if keep and c and not c.startswith('003'))

# One occurrence can be cited by two senses (e.g. a verb used in two ways at once): its domains are the union.
occurrence = {}
for r in rows('occurrences.csv'):
    if r['part'] != 'word' or not r['book']:
        continue
    key = (r['book'], f"{r['chapter']}|{r['verse']}|{r['strong']}|{r['n']}", r['strong'])
    occurrence[key] = tuple(sorted(set(occurrence.get(key, ())) | set(sense_domains[r['sense_id']])))

# Each Strong's number defaults to the domains of its most common use; other uses are listed per book.
by_strong = collections.defaultdict(collections.Counter)
for (book, _, strong), codes in occurrence.items():
    by_strong[strong][codes] += 1
default = {s: c.most_common(1)[0][0] for s, c in by_strong.items()}

used = sorted({c for codes in occurrence.values() for c in codes})
index = {c: i for i, c in enumerate(used)}
exceptions = collections.defaultdict(dict)
for (book, key, strong), codes in sorted(occurrence.items()):
    if codes != default[strong]:
        exceptions[book][key] = [index[c] for c in codes]

source = ('UBS Dictionary of Biblical Hebrew v0.9.4 (Reinier de Blois, adapted from the Semantic Dictionary of '
          'Biblical Hebrew, United Bible Societies), CC BY-SA 4.0; see scripts/semantic-domains/README.md')
os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, 'domainData.json'), 'w', encoding='utf-8') as f:
    json.dump(dict(source=source, codes=used,
                   strong={s: [index[c] for c in codes] for s, codes in sorted(default.items(), key=lambda kv: int(kv[0])) if codes},
                   exceptions=exceptions),
              f, ensure_ascii=False, separators=(',', ':'))

# Chip label: the domain's own label, or "Label (Parent)" where two used domains share a label.
count = collections.Counter(domains[c]['label'] for c in used)
labels = {}
for c in used:
    d = domains[c]
    label = d['label'] if count[d['label']] == 1 else f"{d['label']} ({domains[d['parent_code']]['label']})"
    labels[c] = [label, d['path'], d['description']]
assert len({v[0] for v in labels.values()}) == len(labels), 'chip labels must be unique'
with open(os.path.join(OUT, 'domainLabels.json'), 'w', encoding='utf-8') as f:
    json.dump(labels, f, ensure_ascii=False, separators=(',', ':'))

print(f'{len(used)} domains, {len(default)} Strong\'s numbers, '
      f'{sum(len(v) for v in exceptions.values())} exceptions, {len(occurrence)} word occurrences')
