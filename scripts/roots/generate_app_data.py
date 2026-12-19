"""Step 3: generate src/lib/roots/rootData.json for the app.
Usage: python3 -I generate_app_data.py <root_map.csv from step 2> <morphhb_dir> <out rootData.json> [heb_bible_layout.txt]

Output format (kept compact; indices refer to `roots`):
  roots:      [[word, english, homonym, letters, qualifier?], ...]  word = pointed word for the tooltip
              (יָשַׁב, דִּבֵּר, לֵב), letters = bare root shown on the chip (ישׁב; "" = show the word's
              letters); homonym = "I"/"II"... or ""
  strong:     {strongNumber: rootIndex}   default root for the Strong's number (its most frequent homonym)
  lemmas:     {strongNumber: [lemma, gloss]}   dictionary form for words without a root (exact match)
  exceptions: {"book|chapter|verse|strong|n": rootIndex or -1}
              words whose homonym (OSHB augmented Strong's) differs from the default; chapter/verse use
              heb_bible's English numbering; n = nth occurrence of that Strong's number in the verse
              (0-based); -1 = no root (exact match only)
  names:      [strongNumber, ...]   proper names, left out of Repeated Roots
  compounds:  [strongNumber, ...]   dictionary words written as several words (one occurrence)
  words:      {"<root index>:<strong>": [pointed word, english]}   each word of a family with several words
  roots[i][4] / lemmas[s][2]: optional English qualifier, used only to tell apart chips that share a label
Strong's numbers absent from `strong` (particles, unrooted words) fall back to exact Strong's matching.
God's name (יהוה, יָהּ, יֱהוִה) is one group; אֱלֹהִים, אֵל, אֱלוֹהַּ and Aramaic אֱלָהּ are one group ("God").
"""
import csv, json, re, sys, glob, os, collections, unicodedata
MAP, MORPH, OUT = sys.argv[1:4]
BOOKS = {'Gen':'genesis','Exod':'exodus','Lev':'leviticus','Num':'numbers','Deut':'deuteronomy','Josh':'joshua','Judg':'judges','Ruth':'ruth',
 '1Sam':'1 samuel','2Sam':'2 samuel','1Kgs':'1 kings','2Kgs':'2 kings','1Chr':'1 chronicles','2Chr':'2 chronicles','Ezra':'ezra','Neh':'nehemiah',
 'Esth':'esther','Job':'job','Ps':'psalms','Prov':'proverbs','Eccl':'ecclesiastes','Song':'songs','Isa':'isaiah','Jer':'jeremiah','Lam':'lamentations',
 'Ezek':'ezekiel','Dan':'daniel','Hos':'hosea','Joel':'joel','Amos':'amos','Obad':'obadiah','Jonah':'jonah','Mic':'micah','Nah':'nahum','Hab':'habakkuk',
 'Zeph':'zephaniah','Hag':'haggai','Zech':'zechariah','Mal':'malachi'}
rows = [r for r in csv.DictReader(open(MAP, encoding='utf-8-sig')) if r['in_db'] == 'yes']
ACCENTS = re.compile(r'[֑-ֽ֯]')  # cantillation and meteg; vowels and shin/sin dots stay
def clean(word): return unicodedata.normalize('NFC', ACCENTS.sub('', (word or '').replace(chr(0x034F), '')).strip())  # U+034F joiner in some lemmas
TEXT_MARKS = re.compile(r'[֑-ֽ֯־׀׃]')  # accents, meteg, maqqef, paseq, sof pasuq
class NFCDict(dict):
    """Decision-file mapping whose keys match regardless of Unicode mark order (NFC or not)."""
    def __init__(self, data=()):
        super().__init__({unicodedata.normalize('NFC', k): v for k, v in dict(data).items()})
    def _k(self, k): return unicodedata.normalize('NFC', k) if isinstance(k, str) else k
    def get(self, k, default=None): return super().get(self._k(k), default)
    def __getitem__(self, k): return super().__getitem__(self._k(k))
    def __contains__(self, k): return super().__contains__(self._k(k))
HERE = os.path.dirname(os.path.abspath(__file__))
def decision(name, default=None):
    """A reviewed decision file in decisions/ (keys matched regardless of Unicode mark order)."""
    path = os.path.join(HERE, 'decisions', name)
    data = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else (default if default is not None else {})
    return NFCDict(data) if isinstance(data, dict) else data
def plain(word): return unicodedata.normalize('NFC', TEXT_MARKS.sub('', (word or '').replace(chr(0x034F), '')).strip())

# ---- Familiar forms for plural-only nouns. Lexicons cite these in a singular that never occurs
# (BDB/STEP מַי 'water', but the Bible only has מַיִם). For common nouns (OSHB morph Nc...) that
# occur only in the plural or dual, the chip shows their most frequent plural/dual absolute form.
# Everything else (verbs, names, particles, ordinary nouns) keeps its dictionary form.
def citation_spelling(form):
    """A word as cited on its own: an initial בגדכפת takes dagesh lene (lost after a vowel-final word)."""
    first_marks = re.match(r'.[֑-ׇ]*', form or '')
    if form and form[0] in 'בגדכפת' and 'ּ' not in first_marks.group(0):
        form = unicodedata.normalize('NFC', form[0] + 'ּ' + form[1:])
    return form

noun_numbers = collections.defaultdict(collections.Counter)  # strong -> {'s': n, 'p': n, 'd': n}
plural_forms = collections.defaultdict(collections.Counter)  # strong -> unsuffixed plural/dual absolute forms
verb_stems = collections.defaultdict(collections.Counter)    # (strong, homonym letter) -> {stem code: uses}, q = qal
any_forms = collections.defaultdict(collections.Counter)     # strong -> attested forms (prefix dropped), last resort
qatal_forms = collections.defaultdict(collections.Counter)   # (strong, homonym letter, stem) -> standalone 3ms perfect forms (non-qal)
for f in sorted(glob.glob(os.path.join(MORPH, 'wlc', '*.xml'))):
    for lem, morph, text, after in re.findall(r'<w lemma="([^"]*)"[^>]*?morph="([^"]*)"[^>]*>([^<]*)</w>(<seg type="x-maqqef")?', open(f, encoding='utf-8').read()):
        lsegs, tsegs, msegs = lem.split('/'), text.split('/'), morph[1:].split('/')
        m = re.match(r'\s*(\d+)\s*([a-z]?)', lsegs[-1])
        if not m or len(msegs) < len(lsegs): continue
        s, code = int(m.group(1)), msegs[len(lsegs) - 1]   # e.g. Ncmpa = noun common masc plural absolute
        aug = m.group(2)  # OSHB homonym letter: לחם 'fight' and לחם 'eat' share a Strong's number
        if len(tsegs) >= len(lsegs):
            any_forms[s][citation_spelling(plain(tsegs[len(lsegs) - 1]))] += 1
        if code.startswith('V') and len(code) >= 3:          # e.g. Vpp3ms = verb piel perfect 3ms
            verb_stems[(s, aug)][code[1]] += 1
            # standalone, not joined by maqqef (which shortens vowels: דִּבֶּר־ vs דִּבֵּר)
            if code[1] != 'q' and code[2:6] == 'p3ms' and len(lsegs) == 1 and len(tsegs) == 1 and not after:
                qatal_forms[(s, aug, code[1])][citation_spelling(plain(tsegs[0]))] += 1
            continue
        if not code.startswith('Nc') or len(code) < 5: continue
        noun_numbers[s][code[3]] += 1
        # standalone plural/dual absolute: no prefix (its dagesh would leak in) and no pronoun suffix
        if code[3] in 'pd' and code[4] == 'a' and len(lsegs) == 1 and len(tsegs) == 1 and not after:
            form = citation_spelling(plain(tsegs[0]))
            if form: plural_forms[s][form] += 1

def familiar(strong_number, lemma):
    """Dictionary form, except plural-only nouns, which show their real plural (מַי → מַיִם)."""
    s = int(strong_number)
    numbers = noun_numbers.get(s)
    # plural-only: at most 2% of uses tagged singular (OSHB has a stray singular tag on one מַיִם)
    if numbers and numbers.get('s', 0) <= 0.02 * sum(numbers.values()) and plural_forms.get(s):
        best = plural_forms[s].most_common(1)[0][0]
        contextual = best.replace('ָיִם', 'ַיִם')  # pausal ָיִם → ַיִם
        return contextual if contextual in plural_forms[s] else best
    return clean(lemma)

# Names decided by how Sela's text tags each occurrence (decisions/name_words.json, applied to root_map
# by finalize.py): a name written as two words from different roots (Allon-bacuth 'oak of weeping') is
# a word in each part's family, shown there by that part (אַלּוֹן in 'oak', בָּכוּת in 'weep').
name_words = decision('name_words.json')
name_parts = {e['id'][1:]: e for e in name_words.get('parts', {}).get('entries', [])}  # strong (no letter) -> entry
family_key = {unicodedata.normalize('NFC', r['root']): r['root'] for r in rows if r['root']}  # decision keys in any mark order
for e in name_parts.values():
    for part in e['parts']:
        if unicodedata.normalize('NFC', part[1]) not in family_key: raise SystemExit(f"name_words.json: unknown family {part[1]}")
        part[1] = family_key[unicodedata.normalize('NFC', part[1])]
members_of = collections.defaultdict(list)
for r in rows:
    if r['kind'] != 'word' or not r['root']: continue
    if r['strong'] in name_parts and not r['aug']:
        for word, key, _ in name_parts[r['strong']]['parts']:
            members_of[key].append(dict(r, root=key, lemma=word))
        continue
    members_of[r['root']].append(r)

# A root_map row is one homonym of a Strong's number: its own OSHB letter, or (no letter) every
# occurrence not claimed by the number's other lettered rows.
lettered = collections.defaultdict(set)
verb_augs = collections.defaultdict(set)  # strong -> homonym letters seen on its verb forms
for (t, a) in verb_stems: verb_augs[t].add(a)
for r in rows:
    if r['aug']: lettered[r['strong']].add(r['aug'])
def row_augs(r):
    if r['aug']: return {r['aug']}
    s = int(r['strong'])
    return verb_augs[s] - lettered[r['strong']]
def stems_of(r):
    """Verb uses of this row's homonym, by stem."""
    total = collections.Counter()
    for a in row_augs(r): total.update(verb_stems.get((int(r['strong']), a), {}))
    return total
def qatals_of(r, stem):
    s, augs = int(r['strong']), row_augs(r)
    return collections.Counter({f: n for (t, a, st), c in qatal_forms.items() if t == s and a in augs and st == stem for f, n in c.items()})

# Each family is named as a Hebrew teacher would present it: decisions/teacher_naming.json,
# {key: "verb" | "<strong of a family noun>"} (מֶלֶךְ 'king', דָּבָר 'word', but יָשַׁב 'sit'). Families it
# doesn't list are named by their verb when the verb is over half of the family's uses, otherwise by
# their most common noun.
teacher_naming = decision('teacher_naming.json')
VERB_SHARE = 0.5

def verb_citation(verb):
    """A verb's qatal (3ms perfect) as lexicons and vocabulary lists cite it:
      qal is the verb's main stem  → BDB's citation form, the qal qatal (יָשַׁב)
      another stem dominates       → that stem's attested qatal (דִּבֵּר, הֶאֱזִין), not a rare/unused qal"""
    s, stems = int(verb['strong']), stems_of(verb)
    main_stem = stems.most_common(1)[0][0] if stems else 'q'
    if main_stem != 'q':
        # only that stem's own 3ms perfect; if the text has none, BDB's citation form (סָפַר),
        # not a form of some other stem (passive סֻפַּר)
        forms = qatals_of(verb, main_stem)
        if forms:
            best = forms.most_common(1)[0][0]
            # textbooks cite the regular paradigm form (דִּבֵּר) where the text also has it,
            # even when a segol variant is more frequent (דִּבֶּר)
            i = best.rfind('ֶ')
            regular = best[:i] + 'ֵ' + best[i + 1:] if i >= 0 else best
            return regular if regular in forms else best
    return pointed(verb['lemma'], s)

def root_word(members, key=''):
    """Pointed tooltip word for a root with several words: the teacher's choice, else the verb's
    qatal when the verb is over half of the family's uses, else the most common noun (לֵב, אֶבֶן).
    A noun is returned with the NOUN_NAMED mark."""
    rep = teacher_naming.get(key)
    if rep and rep != 'verb':
        noun = next((r for r in members if r['strong'] == rep), None)
        if noun: return NOUN_NAMED + chip_form(noun)
    verbs = [r for r in members if stems_of(r)]
    if verbs:
        verb = max(verbs, key=lambda r: sum(stems_of(r).values()))
        total = sum(int(r['occurrences'] or 0) for r in members) or 1
        if rep == 'verb' or (rep is None and sum(stems_of(verb).values()) > VERB_SHARE * total):
            return verb_citation(verb)
    return NOUN_NAMED + chip_form(main_noun(members))

def is_mainly_verb(r): return sum(stems_of(r).values()) >= 0.5 * int(r['occurrences'] or 0)

def main_noun(members):
    """The family's most common word that is not mainly a verb (members are sorted by frequency)."""
    return next((r for r in members if not is_mainly_verb(r)), members[0])

NOUN_NAMED = '\x00'  # marks a root_word() result that is the family's noun, not its verb

VOWELS = re.compile('[' + chr(0x05B0) + '-' + chr(0x05BC) + chr(0x05C7) + ']')  # vowel points and dagesh/shuruq

def pointed(word, strong_number=None):
    """Pointed citation spelling (restores an initial dagesh lene: דָבַר → דָּבַר). The few lexicon
    forms without vowels fall back to the word as pointed in the text."""
    word = clean(word)
    if VOWELS.search(word):
        return citation_spelling(word)
    forms = any_forms.get(int(strong_number)) if strong_number else None
    return forms.most_common(1)[0][0] if forms else word

def chip_form(r): return pointed(familiar(r['strong'], r['lemma']), r['strong'])

# God's personal name in all its forms is one group, labelled by the name itself (not "LORD").
YAHWEH_KEY = 'divine:YHWH'
YAHWEH_STRONGS = (3068, 3050, 3069)  # יהוה, יָהּ, יֱהוִה
# "God": אֱלֹהִים, אֵל, אֱלוֹהַּ and Aramaic אֱלָהּ are one group, shown as the full word אלהים.
# BDB files them under the bare letters אלה, which read like אֵלֶּה "these" and the prepositions אֶל/אַל.
GOD_KEY = 'divine:God'
GOD_STRONGS = (430, 410, 433, 426)
DIVINE = {YAHWEH_KEY: YAHWEH_STRONGS, GOD_KEY: GOD_STRONGS}

def label_for(key):
    """Chip label for a root group: (pointed label, gloss, homonym numeral or '', bare root letters or '')."""
    if key == YAHWEH_KEY:
        return 'יהוה', 'Yahweh', '', ''
    if key == GOD_KEY:
        return 'אֱלֹהִים', 'God', '', 'אלהים'
    members = sorted(members_of.get(key, []), key=lambda r: -int(r['occurrences'] or 0))
    # English fallback for families without a reviewed label (decisions/root_labels.json)
    gloss = (members[0]['gloss'] if members else '') or next((r['root_gloss'] for r in members if r['root_gloss']), '')
    if key.startswith('word:'):  # primary word with no verbal root, e.g. בַּיִת (with יוֹם/יוֹמָם under יוֹם)
        head = clean(key[5:].replace(' (arc)', ''))
        lead = next((r for r in members if clean(r['lemma']) == head), members[0] if members else None)
        return (chip_form(lead) if lead else head), gloss, '', ''
    m = re.search(r' ([IVX]+)$', key)
    homonym = m.group(1) if m and '‹' not in key else ''
    if '‹' in key:  # split off by meaning: show its own word (דְּבוֹרָה 'bee'), not the parent root
        return (chip_form(members[0]) if members else key), gloss, '', ''
    hebrew = [r for r in members if r['lang'] == 'heb' and 'Aramaic' not in r['notes'] and r['root_display']]
    display = (hebrew or [r for r in members if r['root_display']] or [{'root_display': ''}])[0]['root_display']
    letters = unicodedata.normalize('NFC', display or re.sub(r'^arc:| [IVX]+$', '', key))
    if len({r['strong'] for r in members}) == 1:
        # a root with a single word in the Bible (שָׁמַיִם, not BDB's conjectural שׁמה): show that word
        return chip_form(members[0]), gloss, homonym, ''
    word = root_word(members, key)
    if word.startswith(NOUN_NAMED):
        # a family named by its noun shows the noun on the chip (שנים 'two', לב 'heart'), not the
        # root letters, which can read as another word (שׁנה 'year')
        noun_named.add(key)
        return word[1:], gloss, homonym, ''
    return word, gloss, homonym, letters

noun_named = set()  # families named by their noun
roots, ridx = [], {}
def idx(key):
    if key not in ridx:
        ridx[key] = len(roots); roots.append(list(label_for(key)))
    return ridx[key]
def word_root(r):
    if r['kind'] != 'word' or not r['root'] or r['root'].startswith('exact:'): return -1
    return idx(r['root'])
by_strong = collections.defaultdict(list)
for r in sorted(rows, key=lambda r: (int(r['strong']), r['aug'])): by_strong[int(r['strong'])].append(r)
strong, aug_root, lemmas = {}, {}, {}
for s, rs in by_strong.items():
    divine = next((k for k, ss in DIVINE.items() if s in ss), None)
    if divine:
        strong[str(s)] = idx(divine)
        for r in rs: aug_root[(s, r['aug'])] = idx(divine)
        continue
    for r in rs: aug_root[(s, r['aug'])] = word_root(r)
    main = max(rs, key=lambda r: int(r['occurrences'] or 0))
    if word_root(main) >= 0:
        strong[str(s)] = word_root(main)
    else:  # exact-match words (particles, names, unrooted): dictionary form + gloss for the chip
        # יהוה stays unpointed: the text points it with the qere (אֲדֹנָי/יְהוִה), not as a word to read
        lemmas[str(s)] = [pointed(familiar(s, main['lemma']), s), main['gloss']]
    # a name that shares its Strong's number with a word (Rosh / רֹאשׁ 'head', Kue / מִקְוֶה): the name's
    # occurrences have no root, so they need its own dictionary form and English for their chip
    named = [r for r in rs if r['kind'] == 'name']
    if named and str(s) not in lemmas:
        nm = max(named, key=lambda r: int(r['occurrences'] or 0))
        lemmas[str(s)] = [pointed(familiar(s, nm['lemma']), s), nm['gloss']]
# Aramaic words that are the same word as a Hebrew one (כֹּל/כֹּל, עַל/עַל, זָהָב/דְּהַב) join its group
# (decisions/aramaic_twins.json; Aramaic cognates merge, synonyms from other roots do not).
# Ids: "root:<root key>" or "word:<strong>" (an exact-match word).
twin_pairs = decision('aramaic_twins.json', {'pairs': []})['pairs']
_nfc_keys = {unicodedata.normalize('NFC', k): k for k in ridx}
def root_index(key):  # decision files may store keys in another Unicode mark order
    return ridx.get(key, ridx.get(_nfc_keys.get(unicodedata.normalize('NFC', key), '')))
def strongs_of(id_):
    if id_.startswith('word:'): return [id_[5:]]
    i = root_index(id_[5:])
    return [s for s, v in strong.items() if v == i] if i is not None else []
twin_members = collections.defaultdict(list)  # {root index: Aramaic rows that joined it}, for their own labels
for heb, arc in twin_pairs:
    if heb.startswith('root:'):
        target = root_index(heb[5:])
    else:  # two exact-match words: give them a shared group of their own, named by the Hebrew word
        key = 'twin:' + heb[5:]
        target = idx(key) if key in ridx else None
        if target is None:
            ridx[key] = len(roots)
            roots.append([*lemmas[heb[5:]][:2], '', ''])
            target = ridx[key]
        for s in strongs_of(heb):
            strong[s] = target; lemmas.pop(s, None)
            for k in [k for k in aug_root if str(k[0]) == s]: aug_root[k] = target
    if target is None: continue
    for s in strongs_of(arc):
        old = strong.get(s)
        twin_members[target] += [r for r in by_strong[int(s)] if aug_root.get((int(s), r['aug'])) in (old, -1) or old is None]
        strong[s] = target; lemmas.pop(s, None)
        for k in [k for k in aug_root if str(k[0]) == s and (old is None or aug_root[k] in (old, -1))]: aug_root[k] = target

# heb_bible uses English (KJV) verse numbering. OSHB marks where English verses start with
# <note>KJV:Book.c.v</note>; a Hebrew verse without a marker continues the current offset within
# the chapter, and psalm titles fold into English verse 1.
def english_verses(xml):
    """Yield (eng_chapter, eng_verse, lemma) for every word in document order."""
    xml = re.sub(r'<note type="[^"]*">.*?</note>', '', xml, flags=re.S)   # textual notes
    xml = re.sub(r'<rdg type="x-qere">.*?</rdg>', '', xml, flags=re.S)  # qere: heb_bible keeps the ketiv word
    cur = None  # (eng chapter, eng verse, heb chapter, heb verse) of the last KJV marker
    for vm in re.finditer(r'<verse osisID="[^.]+\.(\d+)\.(\d+)">(.*?)</verse>', xml, re.S):
        hc, hv = int(vm.group(1)), int(vm.group(2))
        if cur and cur[2] == hc:
            ec, ev = cur[0], cur[1] + (hv - cur[3])
        else:
            ec, ev = hc, max(hv, 1)
            cur = None
        for tok in re.finditer(r'<note>KJV:[^.]+\.(\d+)\.(\d+)</note>|<w lemma="([^"]*)"', vm.group(3)):
            if tok.group(1):
                ec, ev = int(tok.group(1)), int(tok.group(2)); cur = (ec, ev, hc, hv)
            else:
                yield ec, ev, tok.group(3)

exceptions = {}
layout = collections.defaultdict(dict)
for f in sorted(glob.glob(os.path.join(MORPH, 'wlc', '*.xml'))):
    code = os.path.basename(f)[:-4]
    if code not in BOOKS: continue
    seen = collections.Counter()
    for ec, ev, lem in english_verses(open(f, encoding='utf-8').read()):
        layout[BOOKS[code]][ec] = max(layout[BOOKS[code]].get(ec, 0), ev)
        parts = [p for p in lem.split('/') if re.match(r'\s*\d', p)]
        if not parts: continue
        m = re.match(r'\s*(\d+)\s*([a-z]?)', parts[-1]); s, a = int(m.group(1)), m.group(2)
        n = seen[(ec, ev, s)]; seen[(ec, ev, s)] += 1
        if len(by_strong.get(s, [])) < 2: continue
        default = strong.get(str(s), -1); actual = aug_root.get((s, a), default)
        if actual != default: exceptions[f"{BOOKS[code]}|{ec}|{ev}|{s}|{n}"] = actual
# Each part of a two-word name joins its own family: the nth row of the name in a verse is part n.
for s_, e in name_parts.items():
    for v in e['verses']:
        for n, (_, key, _) in enumerate(e['parts']):
            i = idx(key)
            if i != strong.get(s_): exceptions[f'{v}|{s_}|{n}'] = i
            else: exceptions.pop(f'{v}|{s_}|{n}', None)
# Words of a family that are part of a name in one verse (יְמִינִי 'Benjaminite', not 'right hand'):
# those occurrences are names, matched with the name's other Strong's number.
occurrence_names = name_words.get('names', {}).get('entries', [])
for e in occurrence_names:
    for v in e['verses']:
        book, c, vs, n = v.split('|')
        exceptions[f"{book}|{c}|{vs}|{e['strong']}|{n}"] = -1
if len(sys.argv) > 4:  # optional: compare chapter/verse layout with heb_bible ("book=c:maxv,..." per book)
    bad = 0
    for bk, rest in re.findall(r'([a-z0-9 ]+?)=([\d:,]+)', open(sys.argv[4], encoding='utf-8').read()):
        bk = bk.strip(); db = {int(c): int(v) for c, v in (x.split(':') for x in rest.split(','))}
        if db != dict(layout[bk]):
            bad += 1; print('layout mismatch', bk, {c: (db.get(c), layout[bk].get(c)) for c in set(db) | set(layout[bk]) if db.get(c) != layout[bk].get(c)})
    print('layout check:', 'all books match' if not bad else f'{bad} books differ')
# ---- English chip labels: reviewed, plain English as a Hebrew teacher glosses it (verbs without
# "to"; a bare verb that would read as a noun is reworded: "carry", not "bear"; transliterations an
# English-only reader can't parse are replaced: "Teacher", not "Qoheleth"; names keep their English
# spelling). Each kind of label lives in one decision file:
#   root_labels.json  {root key: label}   word_labels.json  {strong: label} (words without a root)
#   member_labels.json / verb_labels.json  (below)   chip_qualifiers.json  {"root:<key>" | "word:<strong>": qualifier}
root_labels, word_labels, qualifiers = decision('root_labels.json'), decision('word_labels.json'), decision('chip_qualifiers.json')
root_keys = [None] * len(roots)
for key, i in ridx.items(): root_keys[i] = key
for i, key in enumerate(root_keys):
    roots[i][1] = root_labels.get(key) or re.sub(r'^to (?=\S)', '', roots[i][1])
    q = qualifiers.get('root:' + key)  # shown only when two chips in one passage share a label
    if q: roots[i].append(q)
for s, entry in lemmas.items():
    entry[1] = word_labels.get(s, entry[1])
    if qualifiers.get('word:' + s): entry.append(qualifiers['word:' + s])

# Proper names match only themselves, never other words of their root (God's names are grouped, above).
names = sorted({int(r['strong']) for r in rows if r['kind'] == 'name'} - set(YAHWEH_STRONGS) - set(GOD_STRONGS))
# One name under several Strong's numbers (decisions/name_groups.json): its Hebrew and Aramaic entries
# (דָּנִיֵּאל, בָּבֶל) and its long and short spellings (יְהוֹנָתָן / יוֹנָתָן) are one name.
# {strong: the group's first strong}, for every other member.
name_groups = {}
for group in decision('name_groups.json', {'groups': []})['groups']:
    for s in group[1:]: name_groups[str(s)] = int(group[0])
for e in occurrence_names:  # only the name's occurrences (no root) use these
    names = sorted(set(names) | {e['strong']})
    lemmas[str(e['strong'])] = [clean(e['word']), e['label']]
    if e.get('group'): name_groups[str(e['strong'])] = name_groups.get(str(e['group']), e['group'])
# Dictionary words written as two or more words (אַל־תַּשְׁחֵת, יְפֵה־פִיָּה): heb_bible gives each part its
# own row with the same Strong's number, and those rows are one occurrence, not a repetition.
# Judged on the Strong's number's main entry: a sub-sense written as a phrase (כִּי אִם under כִּי) doesn't count.
def multiword(lemma):
    return bool(re.search(r'[־ ]', clean(lemma).strip('־ ')))
main_entry = {}
for r in rows:
    if r['strong'] not in main_entry or not r['aug']: main_entry[r['strong']] = r
compounds = sorted(int(s) for s, r in main_entry.items() if r['kind'] != 'name' and multiword(r['lemma']) and s not in name_parts and 'name_words' not in r['notes'])

# Each word of a family keeps its own form and English label, so a chip can follow the passage:
# a chapter full of חֹדֶשׁ reads "month", Ps 51:10's חַדֵּשׁ "new", though both are the "new" family.
# {"<root index>:<strong>": [pointed word, English]} for every word of a family with several words.
#   verb: its qatal; decisions/verb_labels.json {"<family key>|<strong>": label}, else the family's
#         label when the family is named by its verb, else the lexicon gloss
#   noun/adjective: its own form; the family's label if it is the family's word, else
#         decisions/member_labels.json {"<family key>|<strong>" or strong: label} (the family key tells
#         apart homonyms that share a Strong's number, שַׂעַר 'storm' / 'horror'), else the lexicon gloss
member_labels, verb_labels = decision('member_labels.json'), decision('verb_labels.json')
# a name read as a word is labelled in its family by its reviewed English (Abaddon 'destruction')
for e in name_words.get('words', {}).get('entries', []):
    if e.get('label') and e['id'][1:].isdigit() and e['id'][1:] not in member_labels: member_labels[e['id'][1:]] = e['label']
for s_, e in name_parts.items():
    for word, key, label in e['parts']: member_labels[unicodedata.normalize('NFC', f'{key}|{s_}')] = label
def plain_gloss(g): return re.sub(r'^to ', '', re.split(r'[;,]', g or '')[0].strip().rstrip('?'))
words = {}
for key, i in ridx.items():
    # Aramaic twins keep their own label too (שְׂעַר 'hair' in the family named שָׂעִיר 'male goat')
    members = members_of.get(key, []) + [r for r in twin_members.get(i, []) if r not in members_of.get(key, [])]
    if key.startswith(('divine:', 'twin:')) or len({r['strong'] for r in members}) < 2: continue
    for r in members:
        s_ = r['strong']
        if f'{i}:{s_}' in words: continue
        if is_mainly_verb(r):
            label = verb_labels.get(f'{key}|{s_}') or (roots[i][1] if key not in noun_named else plain_gloss(r['gloss']))
            words[f'{i}:{s_}'] = [verb_citation(r), label]
        else:
            form = chip_form(r)
            label = roots[i][1] if form == roots[i][0] else (member_labels.get(f'{key}|{s_}') or member_labels.get(s_) or plain_gloss(r['gloss']))
            if label: words[f'{i}:{s_}'] = [form, label]

if os.environ.get('ROOT_KEYS_OUT'):  # index-aligned root keys, for writing decision files
    json.dump(root_keys, open(os.environ['ROOT_KEYS_OUT'], 'w', encoding='utf-8'), ensure_ascii=False)

json.dump(dict(source='Open Scriptures HebrewLexicon (BDB/Strong) + OSHB morphhb, CC BY 4.0; see scripts/roots/README.md',
               roots=roots, strong=strong, lemmas=lemmas, exceptions=exceptions, names=names, nameGroups=name_groups, compounds=compounds, words=words), open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(f'roots {len(roots)}  strong {len(strong)}  lemmas {len(lemmas)}  exceptions {len(exceptions)}  names {len(names)}  compounds {len(compounds)}  words {len(words)}  size {os.path.getsize(OUT)//1024} KB')
