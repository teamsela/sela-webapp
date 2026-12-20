"""Turn the UBS Dictionary of Biblical Hebrew (SDBH) JSON release into plain CSV tables.

Usage: python3 -I build_tables.py <sources_dir> <out_dir>
<sources_dir> must contain clones of ubsicap/ubs-open-license and openscriptures/morphhb (see README.md).

Outputs (UTF-8 CSV, one header row):
  lexical_domains.csv     the 415 nested lexical semantic domains
  contextual_domains.csv  the 216 flat contextual domains (list only: this SDBH release assigns no words to them)
  senses.csv              one row per word sense, with its glosses, definition and lexical domain(s)
  occurrences.csv         one row per Bible occurrence of a sense, keyed the way Sela's heb_bible is
                          (English versification, Strong's number, nth word with that Strong's number in the verse)
  strong_domains.csv      lemma-level summary: for each Strong's number, how often it is used in each domain
"""
import csv, json, os, re, sys, collections, unicodedata

SRC, OUT = sys.argv[1], sys.argv[2]
SDBH = os.path.join(SRC, 'ubs-open-license', 'dictionaries', 'hebrew', 'JSON')
MORPH = os.path.join(SRC, 'morphhb', 'wlc')
VERSION = '0.9.4'
os.makedirs(OUT, exist_ok=True)

# SDBH book numbers 1-39 follow the Protestant order; names are heb_bible's (same as scripts/roots).
BOOKS = [('Gen', 'genesis'), ('Exod', 'exodus'), ('Lev', 'leviticus'), ('Num', 'numbers'), ('Deut', 'deuteronomy'),
         ('Josh', 'joshua'), ('Judg', 'judges'), ('Ruth', 'ruth'), ('1Sam', '1 samuel'), ('2Sam', '2 samuel'),
         ('1Kgs', '1 kings'), ('2Kgs', '2 kings'), ('1Chr', '1 chronicles'), ('2Chr', '2 chronicles'), ('Ezra', 'ezra'),
         ('Neh', 'nehemiah'), ('Esth', 'esther'), ('Job', 'job'), ('Ps', 'psalms'), ('Prov', 'proverbs'),
         ('Eccl', 'ecclesiastes'), ('Song', 'songs'), ('Isa', 'isaiah'), ('Jer', 'jeremiah'), ('Lam', 'lamentations'),
         ('Ezek', 'ezekiel'), ('Dan', 'daniel'), ('Hos', 'hosea'), ('Joel', 'joel'), ('Amos', 'amos'), ('Obad', 'obadiah'),
         ('Jonah', 'jonah'), ('Mic', 'micah'), ('Nah', 'nahum'), ('Hab', 'habakkuk'), ('Zeph', 'zephaniah'),
         ('Hag', 'haggai'), ('Zech', 'zechariah'), ('Mal', 'malachi')]


def load(name):
    with open(os.path.join(SDBH, f'UBSHebrewDic{name}-v{VERSION}-en.JSON'), encoding='utf-8') as f:
        return json.load(f)


def writer(name, header):
    f = open(os.path.join(OUT, name), 'w', encoding='utf-8', newline='')
    w = csv.writer(f, lineterminator='\n')
    w.writerow(header)
    return f, w


def nfc(s):
    return unicodedata.normalize('NFC', s or '')


def ref_text(code):
    """'00200300100012' -> 'exodus 3:1' (Hebrew versification, as SDBH cites it)."""
    return f'{BOOKS[int(code[0:3]) - 1][1]} {int(code[3:6])}:{int(code[6:9])}'


def clean(text):
    """Strip SDBH's inline codes: {L:word<SDBH:lemma>} -> word, {S:ref} -> reference, {A:NIV} -> NIV,
    {N:001} footnote callers dropped, |i..|i italics markers dropped."""
    text = re.sub(r'\{L:([^<}]*)<[^>]*>\}', r'\1', text or '')
    text = re.sub(r'\{S:(\d{14})\}', lambda m: ref_text(m.group(1)), text)
    text = re.sub(r'\{A:([^}]*)\}', r'\1', text)
    text = re.sub(r'\{N:\d+\}', '', text)
    text = text.replace('|i', '').replace('|b', '')
    return nfc(re.sub(r'\s+', ' ', text).strip())


def join(values):
    return '; '.join(v for v in values if v)


# ---------------------------------------------------------------- domain lists
lexical = load('LexicalDomains')
label = {}
with_path = {}
f, w = writer('lexical_domains.csv', ['code', 'level', 'parent_code', 'label', 'path', 'prototype', 'description', 'opposite', 'comment'])
for d in lexical:
    loc = d['SemanticDomainLocalizations'][0]
    code = d['Code']
    parent = code[:-3]
    label[code] = nfc(loc['Label'])
    with_path[code] = (with_path[parent] + ' › ' if parent in with_path else '') + label[code]
    w.writerow([code, d['Level'], parent, label[code], with_path[code], nfc(d['Prototype']),
                clean(loc['Description']), clean(loc['Opposite']), clean(loc['Comment'])])
f.close()

f, w = writer('contextual_domains.csv', ['code', 'label', 'description'])
for d in load('ContextualDomains'):
    loc = d['SemanticDomainLocalizations'][0]
    w.writerow([d['Code'], nfc(loc['Label']), clean(loc['Description'])])
f.close()

# ---------------------------------------------------------------- OSHB word segments
# SDBH word positions (the last three digits of a reference, even numbers only) count every part of the
# Masoretic text separately: conjunction, preposition, article and word each count, including the article
# hidden in בַּ / לַ / כַּ (OSHB morph "Rd"). Pronominal suffixes do not count.
# heb_bible uses English (KJV) verse numbering; the mapping below is the one scripts/roots uses.
segments = {}  # (book no, heb chapter, heb verse) -> [(kind, strong or prefix letter, eng ch, eng v, key strong, n, word)]
for bi, (code, name) in enumerate(BOOKS, 1):
    with open(os.path.join(MORPH, code + '.xml'), encoding='utf-8') as fh:
        xml = fh.read()
    xml = re.sub(r'<note type="[^"]*">.*?</note>', '', xml, flags=re.S)   # textual notes
    xml = re.sub(r'<rdg type="x-qere">.*?</rdg>', '', xml, flags=re.S)  # qere: heb_bible keeps the ketiv word
    cur = None
    seen = collections.Counter()
    for vm in re.finditer(r'<verse osisID="[^.]+\.(\d+)\.(\d+)">(.*?)</verse>', xml, re.S):
        hc, hv = int(vm.group(1)), int(vm.group(2))
        if cur and cur[2] == hc:
            ec, ev = cur[0], cur[1] + (hv - cur[3])
        else:
            ec, ev = hc, max(hv, 1)
            cur = None
        segs = segments.setdefault((bi, hc, hv), [])
        body = vm.group(3)
        for tok in re.finditer(r'<note>KJV:[^.]+\.(\d+)\.(\d+)</note>|<w ([^>]*)>([^<]*)</w>', body):
            if tok.group(1):
                ec, ev = int(tok.group(1)), int(tok.group(2))
                cur = (ec, ev, hc, hv)
                continue
            attrs = dict(re.findall(r'(\w+)="([^"]*)"', tok.group(3)))
            word = nfc(re.sub(r'[\u0591-\u05AF\u05BD/]', '', tok.group(4)))  # without accents, meteg, part slashes
            parts = attrs.get('lemma', '').split('/')
            morph = attrs.get('morph', '')[1:].split('/')
            nums = [int(m.group(1)) for m in (re.match(r'\s*(\d+)', p) for p in parts) if m]
            key = nums[-1] if nums else None  # the word's Strong's number, as scripts/roots keys heb_bible words
            n = seen[(ec, ev, key)]
            seen[(ec, ev, key)] += 1
            for k, p in enumerate(parts):
                m = re.match(r'\s*(\d+)', p)
                segs.append(('word' if m else 'prefix', int(m.group(1)) if m else p.strip(), ec, ev, key, n, word))
                if k < len(morph) and morph[k] == 'Rd':
                    segs.append(('prefix', 'd', ec, ev, key, n, word))

# ---------------------------------------------------------------- senses and occurrences
entries = load('')
fs, ws = writer('senses.csv', ['sense_id', 'lemma', 'strong_codes', 'part_of_speech', 'glosses', 'definition',
                               'domain_codes', 'domains', 'source_domain_codes', 'source_domains',
                               'synonyms', 'antonyms', 'collocations', 'occurrences'])
fo, wo = writer('occurrences.csv', ['sense_id', 'book', 'chapter', 'verse', 'strong', 'n', 'part', 'alignment', 'sdbh_ref'])
stats = collections.Counter()
placed = {}  # (book no, heb chapter, heb verse, segment) -> (lemma, glosses, domains), for PREVIEW.md
by_strong = collections.defaultdict(collections.Counter)
lemma_of = {}
for e in entries:
    lemma = nfc(e['Lemma'])
    strongs = [s if s[:1] in ('H', 'A') else 'H' + s.zfill(4) for s in e['StrongCodes'] if s]  # two entries lack the 'H'
    numeric = {int(s[1:]) for s in strongs if s[1:].isdigit()}
    for s in strongs:
        lemma_of.setdefault(s, lemma)
    for base in e['BaseForms'] or []:
        pos = join(base['PartsOfSpeech'] or [])
        for m in base['LEXMeanings'] or []:
            sense = (m['LEXSenses'] or [{}])[0]
            doms = m['LEXDomains'] or []
            refs = m['LEXReferences'] or []
            ws.writerow([m['LEXID'], lemma, join(strongs), join(m['LEXForms'] or []) or pos,
                         join(nfc(g) for g in sense.get('Glosses') or []), clean(sense.get('DefinitionShort')),
                         join(d['DomainCode'] for d in doms), join(nfc(d['Domain']) for d in doms),
                         join(d['DomainSourceCode'] for d in doms), join(nfc(d['DomainSource']) for d in doms),
                         join(nfc(x) for x in m['LEXSynonyms'] or []), join(nfc(x) for x in m['LEXAntonyms'] or []),
                         join(nfc(x) for x in m['LEXCollocations'] or []), len(refs)])
            for r in refs:
                code = r[:14]
                segs = segments.get((int(code[0:3]), int(code[3:6]), int(code[6:9])), [])
                i = int(code[11:14]) // 2 - 1
                # exact: the Strong's number at that position is this entry's. position: the position holds a
                # word but SDBH and OSHB number it differently (common for prefixes and homonyms). nearby: the
                # entry's Strong's number sits 1-3 positions away, so that word is taken. unaligned: neither.
                alignment = None
                if 0 <= i < len(segs) and segs[i][1] in numeric:
                    alignment = 'exact'
                else:
                    near = [j for j in range(max(0, i - 3), min(len(segs), i + 4)) if segs[j][1] in numeric]
                    if near:
                        i = min(near, key=lambda j: abs(j - i))
                        alignment = 'nearby'
                    elif 0 <= i < len(segs):
                        alignment = 'position'
                stats[alignment or 'unaligned'] += 1
                if not alignment:
                    wo.writerow([m['LEXID'], '', '', '', '', '', '', 'unaligned', code])
                    continue
                kind, _, ec, ev, key, n, word = segs[i]
                wo.writerow([m['LEXID'], BOOKS[int(code[0:3]) - 1][1], ec, ev, key, n, kind, alignment, code])
                placed[(int(code[0:3]), int(code[3:6]), int(code[6:9]), i)] = (
                    lemma, join(nfc(g) for g in (sense.get('Glosses') or [])[:2]),
                    ' + '.join(with_path.get(d['DomainCode'], d['Domain']) + (f" (from {nfc(d['DomainSource'])})" if d['DomainSource'] else '')
                               for d in doms))
                for d in doms:
                    for s in strongs:
                        by_strong[(s, d['DomainCode'])][alignment] += 1
fs.close()
fo.close()

f, w = writer('strong_domains.csv', ['strong', 'lemma', 'domain_code', 'domain', 'domain_path', 'occurrences'])
for (s, code), c in sorted(by_strong.items(), key=lambda kv: (kv[0][0], -sum(kv[1].values()), kv[0][1])):
    w.writerow([s, lemma_of.get(s, ''), code, label.get(code, ''), with_path.get(code, ''), sum(c.values())])
f.close()

total = sum(stats.values())
print(f'{len(entries)} entries, {total} occurrences:',
      ', '.join(f'{k} {v} ({v / total:.1%})' for k, v in stats.most_common()))

# ---------------------------------------------------------------- PREVIEW.md: Psalm 23, word by word
PSALM = (19, 23)
lines = ['# Preview: Psalm 23 through SDBH semantic domains', '',
         f'Generated by `scripts/semantic-domains/build_tables.py` (SDBH v{VERSION}). One row per part of each word',
         '(prefixes such as וְ "and" and בְּ "in" are their own row, as SDBH counts them). "(from X)" is SDBH\'s source domain:',
         'the domain a sense is derived or extended from (רֹעֶה "shepherd" from Ingest, i.e. feeding; a figurative use from',
         'its literal domain).', '',
         f'Occurrence alignment over the whole Bible: ' + ', '.join(f'{k} {v / total:.1%}' for k, v in stats.most_common()) + '.', '']
for (bk, hc, hv), segs in sorted(segments.items()):
    if (bk, hc) != PSALM:
        continue
    ec, ev = segs[0][2], segs[0][3]
    lines += [f'## Psalm {ec}:{ev}', '', '| word | part | lemma | gloss | domain |', '|---|---|---|---|---|']
    for i, seg in enumerate(segs):
        lem, gl, dom = placed.get((bk, hc, hv, i), ('', '', '*not in SDBH yet*'))
        lines.append(f"| {seg[6]} | {seg[1] if seg[0] == 'prefix' else 'word'} | {lem} | {gl} | {dom} |")
    lines.append('')
with open(os.path.join(OUT, 'PREVIEW.md'), 'w', encoding='utf-8') as fh:
    fh.write('\n'.join(lines))
