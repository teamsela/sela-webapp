"""Step 3: generate src/lib/roots/rootData.json for the app.
Usage: python3 -I generate_app_data.py <root_map.csv from step 2> <morphhb_dir> <out rootData.json> [heb_bible_layout.txt]

Output format (kept compact; indices refer to `roots`):
  roots:      [[label, gloss, homonym, letters], ...]  label = pointed chip word (יָשַׁב, דִּבֵּר, לֵב),
              letters = bare root for the tooltip (ישׁב); homonym = "I"/"II"... or ""
  strong:     {strongNumber: rootIndex}   default root for the Strong's number (its most frequent homonym)
  lemmas:     {strongNumber: [lemma, gloss]}   dictionary form for words without a root (exact match)
  exceptions: {"book|chapter|verse|strong|n": rootIndex or -1}
              words whose homonym (OSHB augmented Strong's) differs from the default; chapter/verse use
              heb_bible's English numbering; n = nth occurrence of that Strong's number in the verse
              (0-based); -1 = no root (exact match only)
  names:      [strongNumber, ...]   proper names, left out of Repeated Roots
  compounds:  [strongNumber, ...]   dictionary words written as several words (one occurrence)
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

members_of = collections.defaultdict(list)
for r in rows:
    if r['kind'] == 'word' and r['root']: members_of[r['root']].append(r)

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
def qatals_of(r, stem=None):
    s, augs = int(r['strong']), row_augs(r)
    return collections.Counter({f: n for (t, a, st), c in qatal_forms.items() if t == s and a in augs and (stem is None or st == stem) for f, n in c.items()})

# A root is named by its verb when the Bible uses it more as a verb than as nouns/adjectives
# (יָשַׁב 'sit', דִּבֵּר... ), otherwise by its most common noun, which is what a reader expects
# (מֶלֶךְ 'king', דֶּרֶךְ 'way', דָּבָר 'word'). decisions/root_naming.json: "noun" entries are reviewed
# exceptions whose verb is derived from the noun or too marginal (כֹּל 'all', the numbers, לֵב 'heart').
HERE = os.path.dirname(os.path.abspath(__file__))
naming_path = os.path.join(HERE, 'decisions', 'root_naming.json')
root_naming = NFCDict(json.load(open(naming_path, encoding='utf-8')) if os.path.exists(naming_path) else {})
# decisions/teacher_naming.json: each family named as a Hebrew teacher would present and gloss it,
# {key: {"rep": "verb" | "<strong of a family noun>", "label": English}}. It takes precedence; the
# frequency rule below only covers families it does not list.
tn_path = os.path.join(HERE, 'decisions', 'teacher_naming.json')
teacher_naming = NFCDict(json.load(open(tn_path, encoding='utf-8')) if os.path.exists(tn_path) else {})
VERB_SHARE = 0.5  # named by the verb only when the verb is over half of the family's uses
# Roots whose most common word belongs to a side sense, so they are named by the verb anyway:
# דין 'to judge' (its most common word is מְדִינָה 'province').
NAMED_BY_VERB = {'דין'}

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
    """Pointed chip word for a root with several words: the verb's qatal (3ms perfect) when the verb
    is a real presence in the family, otherwise the family's most common word.
      qal is the verb's main stem  → BDB's citation form, the qal qatal (יָשַׁב)
      another stem dominates       → that stem's attested qatal (דִּבֵּר, הֶאֱזִין), not a rare/unused qal
      rare or no verb              → most common word (לֵב, not לָבַב; אֶבֶן)"""
    total = sum(int(r['occurrences'] or 0) for r in members) or 1
    verbs = [r for r in members if stems_of(r)]
    rep = teacher_naming.get(key, {}).get('rep')
    if rep and rep != 'verb':
        noun = next((r for r in members if r['strong'] == rep), None)
        if noun: return NOUN_NAMED + pointed(familiar(noun['strong'], noun['lemma']), noun['strong'])
    if verbs:
        verb = max(verbs, key=lambda r: sum(stems_of(r).values()))
        s, stems = int(verb['strong']), stems_of(verb)
        decided = root_naming.get(key, {}).get('name')
        if rep == 'verb' or (rep is None and decided != 'noun' and (sum(stems.values()) > VERB_SHARE * total or key in NAMED_BY_VERB)):
            return verb_citation(verb)
    noun = main_noun(members)
    return NOUN_NAMED + pointed(familiar(noun['strong'], noun['lemma']), noun['strong'])

def main_noun(members):
    """The family's most common word that is not mainly a verb (members are sorted by frequency)."""
    return next((r for r in members if sum(stems_of(r).values()) < 0.5 * int(r['occurrences'] or 0)), members[0])

def named_by_verb_before(members, key):
    """The previous naming rule (verb unless under 35% of uses, or a reviewed "verb" decision), used to
    tell which reviewed English labels (chip_glosses, label fixes) were written for a verb label."""
    verbs = [r for r in members if stems_of(r)]
    if not verbs: return False
    verb = max(verbs, key=lambda r: sum(stems_of(r).values()))
    decided = root_naming.get(key, {}).get('name')
    total = sum(int(r['occurrences'] or 0) for r in members) or 1
    return decided == 'verb' or (decided is None and (sum(stems_of(verb).values()) >= 0.35 * total or key in NAMED_BY_VERB))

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
    # English: the sense of the group's most frequent word (לֵב 'heart', not the rare verb 'encourage')
    split_sense = key.split('‹')[1].rstrip('›') if '‹' in key else ''
    gloss = (members[0]['gloss'] if members else '') or split_sense or next((r['root_gloss'] for r in members if r['root_gloss']), '')
    if key.startswith('word:'):  # primary word with no verbal root, e.g. בַּיִת (with יוֹם/יוֹמָם under יוֹם)
        head = clean(key[5:].replace(' (arc)', ''))
        lead = next((r for r in members if clean(r['lemma']) == head), members[0] if members else None)
        return (pointed(familiar(lead['strong'], lead['lemma']), lead['strong']) if lead else head), gloss, '', ''
    m = re.search(r' ([IVX]+)$', key)
    homonym = m.group(1) if m and '‹' not in key else ''
    if '‹' in key:  # split off by meaning: show its own word (דְּבוֹרָה 'bee'), not the parent root
        return (pointed(familiar(members[0]['strong'], members[0]['lemma']), members[0]['strong']) if members else key), gloss, '', ''
    hebrew = [r for r in members if r['lang'] == 'heb' and 'Aramaic' not in r['notes'] and r['root_display']]
    display = (hebrew or [r for r in members if r['root_display']] or [{'root_display': ''}])[0]['root_display']
    letters = unicodedata.normalize('NFC', display or re.sub(r'^arc:| [IVX]+$', '', key))
    if not members:
        return letters, gloss, homonym, letters
    if len({r['strong'] for r in members}) == 1:
        # a root with a single word in the Bible (שָׁמַיִם, not BDB's conjectural שׁמה): show that word
        return pointed(familiar(members[0]['strong'], members[0]['lemma']), members[0]['strong']), gloss, homonym, ''
    word = root_word(members, key)
    if word.startswith(NOUN_NAMED):
        # a family named by its noun shows the noun on the chip (שנים 'two', לב 'heart'), not the
        # root letters, which can read as another word (שׁנה 'year'), and the noun's sense in English
        noun_named.add(key)
        if named_by_verb_before(members, key): newly_noun_named.add(key)
        return word[1:], main_noun(members)['gloss'] or gloss, homonym, ''
    return word, gloss, homonym, letters

noun_named, newly_noun_named = set(), set()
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
        lemmas[str(s)] = [clean(main['lemma']) if s in (3068, 3069) else pointed(familiar(s, main['lemma']), s), main['gloss']]
# Aramaic words that are the same word as a Hebrew one (כֹּל/כֹּל, עַל/עַל, זָהָב/דְּהַב) join its group
# (decisions/aramaic_twins.json; Aramaic cognates merge, synonyms from other roots do not).
# Ids: "root:<root key>" or "word:<strong>" (an exact-match word).
twins_path = os.path.join(HERE, 'decisions', 'aramaic_twins.json')
twin_pairs = json.load(open(twins_path, encoding='utf-8'))['pairs'] if os.path.exists(twins_path) else []
_words_gloss = (json.load(open(os.path.join(HERE, 'decisions', 'chip_glosses.json'), encoding='utf-8')).get('words', {})
                if os.path.exists(os.path.join(HERE, 'decisions', 'chip_glosses.json')) else {})
merged_hebrew = set()  # root keys that took in an Aramaic twin
def root_keys_of(i): return next(k for k, v in ridx.items() if v == i)
twin_word_roots = {}  # new root key for a pair of exact-match words -> the Hebrew word's strong
_nfc_keys = {unicodedata.normalize('NFC', k): k for k in ridx}
def root_index(key):  # decision files may store keys in another Unicode mark order
    return ridx.get(key, ridx.get(_nfc_keys.get(unicodedata.normalize('NFC', key), '')))
def strongs_of(id_):
    if id_.startswith('word:'): return [id_[5:]]
    i = root_index(id_[5:])
    return [s for s, v in strong.items() if v == i] if i is not None else []
for heb, arc in twin_pairs:
    if heb.startswith('root:'):
        target = root_index(heb[5:])
    else:  # two exact-match words: give them a shared group of their own, named by the Hebrew word
        key = 'twin:' + heb[5:]
        target = idx(key) if key in ridx else None
        if target is None:
            ridx[key] = len(roots)
            lemma, gloss = lemmas[heb[5:]][:2]
            roots.append([lemma, _words_gloss.get(heb[5:], gloss), '', ''])
            target = ridx[key]
        twin_word_roots[key] = heb[5:]
        for s in strongs_of(heb):
            strong[s] = target; lemmas.pop(s, None)
            for k in [k for k in aug_root if str(k[0]) == s]: aug_root[k] = target
    if target is None: continue
    merged_hebrew.add(root_keys_of(target))
    for s in strongs_of(arc):
        old = strong.get(s)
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
if len(sys.argv) > 4:  # optional: compare chapter/verse layout with heb_bible ("book=c:maxv,..." per book)
    bad = 0
    for bk, rest in re.findall(r'([a-z0-9 ]+?)=([\d:,]+)', open(sys.argv[4], encoding='utf-8').read()):
        bk = bk.strip(); db = {int(c): int(v) for c, v in (x.split(':') for x in rest.split(','))}
        if db != dict(layout[bk]):
            bad += 1; print('layout mismatch', bk, {c: (db.get(c), layout[bk].get(c)) for c in set(db) | set(layout[bk]) if db.get(c) != layout[bk].get(c)})
    print('layout check:', 'all books match' if not bad else f'{bad} books differ')
# ---- English chip labels. Lexicon glosses are often a technical first sense (טוב 'pleasant',
# הלל 'be boastful'), so decisions/chip_glosses.json holds reviewed plain-English labels:
# {"roots": {root key: label}, "words": {strong: label}}. Names keep their name ("Isaac").
glosses_path = os.path.join(HERE, 'decisions', 'chip_glosses.json')
chip_glosses = json.load(open(glosses_path, encoding='utf-8')) if os.path.exists(glosses_path) else {'roots': {}, 'words': {}}
chip_glosses['roots'] = NFCDict(chip_glosses['roots'])
# English labels for families now named by their noun (decisions/noun_labels.json, reviewed)
nl_path = os.path.join(HERE, 'decisions', 'noun_labels.json')
noun_labels = NFCDict(json.load(open(nl_path, encoding='utf-8')) if os.path.exists(nl_path) else {})
fixes_path = os.path.join(HERE, 'decisions', 'chip_label_fixes.json')
label_fixes = NFCDict(json.load(open(fixes_path, encoding='utf-8')) if os.path.exists(fixes_path) else {})
root_keys = [None] * len(roots)
for key, i in ridx.items(): root_keys[i] = key
for i, key in enumerate(root_keys):
    # labels reviewed for a verb label don't fit a family now named by its noun
    verb_era = key in newly_noun_named
    if key in chip_glosses['roots'] and not (verb_era and chip_glosses['roots'][key].startswith('to ')):
        roots[i][1] = chip_glosses['roots'][key]
    if key in noun_labels: roots[i][1] = noun_labels[key]
    elif root_naming.get(key, {}).get('label') and (key not in noun_named or root_naming[key]['name'] == 'noun'):
        roots[i][1] = root_naming[key]['label']
    # chips read "remember", "long for": the infinitive's "to" is noise on a label. A bare verb
    # that would read as a noun is reworded (decisions/chip_label_fixes.json: "carry", not "bear").
    fix = label_fixes.get(key) if not verb_era or key in noun_labels else None
    roots[i][1] = (fix if fix and key not in noun_labels else None) or re.sub(r'^to (?=\S)', '', roots[i][1])
    if teacher_naming.get(key, {}).get('label'):  # reviewed teacher gloss wins
        roots[i][1] = re.sub(r'^to (?=\S)', '', teacher_naming[key]['label'])
name_strongs = {r['strong'] for r in rows if r['kind'] == 'name'}
for s, entry in lemmas.items():
    if s in chip_glosses['words']: entry[1] = chip_glosses['words'][s]
    elif s in name_strongs: entry[1] = re.split(r'[.;,(]', entry[1])[0].strip()  # "Isaac. Compare" → "Isaac"
# English qualifiers, shown only when two chips in one passage would read the same
# ("to gather (assemble)" / "to gather (harvest)"): {"root:<key>" or "word:<strong>": qualifier}
qual_path = os.path.join(HERE, 'decisions', 'chip_qualifiers.json')
qualifiers = NFCDict(json.load(open(qual_path, encoding='utf-8')) if os.path.exists(qual_path) else {})
for i, key in enumerate(root_keys):
    q = qualifiers.get('root:' + key) or (qualifiers.get('word:' + twin_word_roots[key]) if key in twin_word_roots else None)
    if key in merged_hebrew and q == 'Hebrew': q = None  # its Aramaic twin is now in the same group
    if q: roots[i] = roots[i][:4] + [''] * (4 - len(roots[i])) + [q]
for s, entry in lemmas.items():
    q = qualifiers.get('word:' + s)
    if q: entry.append(q)

# Proper names are left out of Repeated Roots entirely (only God's names are grouped, above).
names = sorted({int(r['strong']) for r in rows if r['kind'] == 'name'} - set(YAHWEH_STRONGS) - set(GOD_STRONGS))
# Dictionary words written as two or more words (אַל־תַּשְׁחֵת, יְפֵה־פִיָּה): heb_bible gives each part its
# own row with the same Strong's number, and those rows are one occurrence, not a repetition.
# Judged on the Strong's number's main entry: a sub-sense written as a phrase (כִּי אִם under כִּי) doesn't count.
def multiword(lemma):
    return bool(re.search(r'[־ ]', clean(lemma).strip('־ ')))
main_entry = {}
for r in rows:
    if r['strong'] not in main_entry or not r['aug']: main_entry[r['strong']] = r
compounds = sorted(int(s) for s, r in main_entry.items() if r['kind'] != 'name' and multiword(r['lemma']))

# Each word of a family keeps its own form and English label, so a chip can follow the passage:
# a chapter full of חֹדֶשׁ reads "month", Ps 51:10's חַדֵּשׁ "renew", though both are the "new" family.
# {"<root index>:<strong>": [pointed word, English]} for every word of a family with several words.
#   verb: its qatal; its label is the family's when the family is named by its verb, else the
#         reviewed verb label (root_naming / chip_glosses), else the lexicon gloss
#   noun/adjective: its own form; label from decisions/member_labels.json, else the lexicon gloss
ml_path = os.path.join(HERE, 'decisions', 'member_labels.json')
member_labels = json.load(open(ml_path, encoding='utf-8')) if os.path.exists(ml_path) else {}
def plain_gloss(g): return re.sub(r'^to ', '', re.split(r'[;,]', g or '')[0].strip().rstrip('?'))
vlab_path = os.path.join(HERE, 'decisions', 'verb_labels.json')  # {"<family key>|<strong>": label}
verb_labels = NFCDict(json.load(open(vlab_path, encoding='utf-8')) if os.path.exists(vlab_path) else {})
def verb_label(key, verb, i):
    if key not in noun_named: return roots[i][1]
    if verb_labels.get(f"{key}|{verb['strong']}"): return verb_labels[f"{key}|{verb['strong']}"]
    if root_naming.get(key, {}).get('name') == 'verb' and root_naming[key].get('label'): return plain_gloss(root_naming[key]['label'])
    g = chip_glosses['roots'].get(key, '')
    if g.startswith('to '): return label_fixes.get(key) or plain_gloss(g)
    return plain_gloss(verb['gloss'])
words = {}
for key, i in ridx.items():
    members = members_of.get(key, [])
    if key.startswith(('divine:', 'twin:')) or len({r['strong'] for r in members}) < 2: continue
    for r in members:
        s_ = r['strong']
        if s_ != str(s_) or f'{i}:{s_}' in words: continue
        if sum(stems_of(r).values()) >= 0.5 * int(r['occurrences'] or 0):
            words[f'{i}:{s_}'] = [verb_citation(r), verb_label(key, r, i)]
        else:
            form = pointed(familiar(s_, r['lemma']), s_)
            label = roots[i][1] if form == roots[i][0] else (member_labels.get(s_) or plain_gloss(r['gloss']))
            if label: words[f'{i}:{s_}'] = [form, label]

if os.environ.get('ROOT_KEYS_OUT'):  # index-aligned root keys, for writing chip_glosses.json
    json.dump(root_keys, open(os.environ['ROOT_KEYS_OUT'], 'w', encoding='utf-8'), ensure_ascii=False)

# Last pass: reviewed fixes for English an English-only reader could not parse (transliterations such
# as "Qoheleth" → "Teacher", obscure units, lexicon jargon). decisions/english_fixes.json:
# {"root:<key>" | "word:<strong>" | "member:<key>|<strong>": {"label"?: ..., "qualifier"?: ...}}
ef_path = os.path.join(HERE, 'decisions', 'english_fixes.json')
english_fixes = json.load(open(ef_path, encoding='utf-8')) if os.path.exists(ef_path) else {}
for fid, fix in english_fixes.items():
    kind, _, rest = fid.partition(':')
    if kind == 'root':
        i = root_index(rest)
        if i is None: continue
        if fix.get('label'):
            old = roots[i][1]; roots[i][1] = fix['label']
            for k in [k for k in words if k.startswith(f'{i}:') and words[k][1] == old]: words[k][1] = fix['label']
        if fix.get('qualifier'): roots[i] = roots[i][:4] + [''] * (4 - len(roots[i])) + [fix['qualifier']]
    elif kind == 'word' and rest in lemmas:
        if fix.get('label'): lemmas[rest][1] = fix['label']
        if fix.get('qualifier'): lemmas[rest] = lemmas[rest][:2] + [fix['qualifier']]
    elif kind == 'member':
        key, _, s_ = rest.rpartition('|'); i = root_index(key)
        if i is not None and f'{i}:{s_}' in words and fix.get('label'): words[f'{i}:{s_}'][1] = fix['label']

json.dump(dict(source='Open Scriptures HebrewLexicon (BDB/Strong) + OSHB morphhb, CC BY 4.0; see scripts/roots/README.md',
               roots=roots, strong=strong, lemmas=lemmas, exceptions=exceptions, names=names, compounds=compounds, words=words), open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(f'roots {len(roots)}  strong {len(strong)}  lemmas {len(lemmas)}  exceptions {len(exceptions)}  names {len(names)}  compounds {len(compounds)}  words {len(words)}  size {os.path.getsize(OUT)//1024} KB')
