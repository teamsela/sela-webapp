#!/usr/bin/env python3
"""
Derive PAUSAL_WORD_CHOICE (src/lib/pausalForms.ts) from the vowels.

Revell's catalogue names a verse and an accent, not a word. When that accent
falls on more than one word of the verse, this script decides which word is
the pausal form by the principle that a pausal form shows a vowel that DEVIATES
from the normal (contextual) pointing of the same form, typically lengthened
(patah -> qamets, shewa -> qamets, segol -> qamets ...).

"Normal pointing" is measured, not hard-coded: over the whole Hebrew Bible
(OSHB = Westminster Leningrad Codex with lemma + morphology), every occurrence
of a form is sorted into
  context: the word carries a conjunctive accent (munach, mahpakh, merkha, darga)
  pause:   the word carries etnachta or silluq (last word of the verse)
and a candidate's vowels are scored by how much more often they occur in pause
than in context (log likelihood ratio, add-0.5 smoothing; the word itself is
left out). Evidence levels, first that applies:
  1. lemma   - same lemma + same morphology (article kept, other prefixes dropped);
               a form never seen in pause but always identical in context
               (e.g. construct forms) scores as contextual
  2. paradigm- verbs with a vocalic afformative (-u / -i): reduced (shewa) vs
               full vowel in the stem syllable before it, pooled over all verbs
               of that stem + conjugation (+ paragogic nun folded in)
  3. ending  - vowel pattern of the last 3 vowel-bearing letters, pooled over
               all words with the same morphology
A candidate with score > THRESHOLD is pausal. If no candidate in a tie clears
it, the tie is left alone (every candidate stays marked).

Usage:
  python3 scripts/pausal/derive_word_choice.py [CACHE_DIR]
Downloads the 39 OSHB book files into CACHE_DIR (default: ./.cache/oshb, not
committed) on first run, prints a validation against Revell's own list, the
score of every candidate in every tie, and a ready-to-paste table.
"""
import collections
import glob
import math
import os
import re
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CATALOGUE = os.path.join(ROOT, "src", "lib", "pausalFormsData.ts")
OSHB = "https://raw.githubusercontent.com/openscriptures/morphhb/master/wlc/{}.xml"
BOOKS = ("Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps "
         "Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal").split()
THRESHOLD = 1.1          # log LR; ~3x more frequent in pause than in context
PARADIGM_MIN = 10        # minimum examples on each side for the paradigm level

# Catalogue accent name -> the codepoint that marks it in the text.
ACCENT_CP = {
    "Etnachta": "\u0591", "Revia": "\u0597", "Revia Mugrash": "\u0597", "Dechi": "\u05AD",
    "Munach": "\u05A3", "Merkha": "\u05A5", "Azla Legarmeh": "\u05A8", "Pazer": "\u05A1",
    "Tsinnor": "\u05AE", "Tarcha": "\u0596", "Ole VeYored": "\u05AB",
}
CANT = re.compile("[\u0591-\u05AF\u05BD\u05C0\u05C3\u05BE]")   # accents, meteg, paseq, sof pasuq, maqqef
DAGESH = re.compile("[\u05BC\u05BF]")
CONJ = set("\u05A3\u05A4\u05A5\u05A6\u05A7")
DISJ = set("\u0592\u0593\u0594\u0595\u0596\u0597\u0598\u0599\u059A\u059B\u059C\u059D\u059E\u059F\u05A0\u05A1\u05AB\u05AD\u05AE")
REDUCED = set("\u05B0\u05B1\u05B2\u05B3")


def norm(word):
    word = CANT.sub("", word)
    word = re.sub("\u05D5\u05BC(?![\u05B0-\u05BB\u05C7])", "\u05D5\u05BB", word)  # keep shureq as a vowel
    return DAGESH.sub("", word)


def skeleton(word):
    return re.sub("[^\u05D0-\u05EA]", "", word)


def slots(form):
    return re.findall("[\u05D0-\u05EA][^\u05D0-\u05EA]*", form)


def ending(form, n=3):
    return "".join("C" + s[1:] for s in [s for s in slots(form) if len(s) > 1][-n:])


def pre_afformative(form):
    """'reduced' or 'full' vowel of the 2nd radical before a -u afformative, else None."""
    s = slots(re.sub("\u05DF$", "", form))
    if len(s) < 3 or s[-1] != "\u05D5\u05BB":
        return None
    vowels = [ch for ch in s[-3][1:] if "\u05B0" <= ch <= "\u05BB"]
    if not vowels:
        return None
    return "reduced" if vowels[0] in REDUCED else "full"


def fetch(cache):
    os.makedirs(cache, exist_ok=True)
    for book in BOOKS:
        path = os.path.join(cache, book + ".xml")
        if not os.path.exists(path):
            urllib.request.urlretrieve(OSHB.format(book), path)


def load(cache):
    verse_re = re.compile(r'<verse osisID="([^"]+)">([\s\S]*?)</verse>')
    item_re = re.compile(r'<w ([^>]*)>([^<]*)</w>|<seg type="x-(sof-pasuq)">')
    words = []
    for path in sorted(glob.glob(os.path.join(cache, "*.xml"))):
        xml = open(path, encoding="utf8").read()
        for vid, body in verse_re.findall(xml):
            body = re.sub(r'<w type="x-ketiv"[^>]*>[^<]*</w>', "", body)          # read the qere
            body = re.sub(r"<catchWord>[\s\S]*?</catchWord>", "", body)
            body = re.sub(r'<seg type="x-suspended">([^<]*)</seg>', r"\1", body)
            verse = []
            for attrs, text, sof in item_re.findall(body):
                if sof:
                    if verse:
                        verse[-1]["pos"] = "pause"                                    # silluq
                    continue
                marks = set(text)
                pos = "pause" if "\u0591" in marks else "disj" if marks & DISJ else "conj" if marks & CONJ else "none"
                lemma = re.search(r'lemma="([^"]*)"', attrs)
                morph = re.search(r'morph="([^"]*)"', attrs)
                verse.append({"v": vid, "text": text, "pos": pos,
                              "lemma": lemma.group(1) if lemma else "", "morph": morph.group(1) if morph else ""})
            words.extend(verse)
    for i, w in enumerate(words):
        w["i"] = i
        w["k"] = keys(w)
    return words


def keys(w):
    lemma, morph, text = w["lemma"].split("/"), w["morph"][1:].split("/"), w["text"].split("/")
    if len(text) != len(morph) or len(lemma) > len(morph):
        return None
    lex = next((i for i, part in enumerate(lemma) if re.search(r"\d", part)), None)
    if lex is None:
        return None
    article = "A" if any(m in ("Td", "Rd") for m in morph[:lex]) else "-"
    m = article + "|" + "/".join(morph[lex:])
    form = norm("".join(text[lex:]))
    return {"lemma": lemma[lex].split()[0] + "|" + m, "form": form, "morph": m, "ending": ending(form)}


class Scorer:
    def __init__(self, words):
        side = lambda w: 0 if w["pos"] == "conj" else 1 if w["pos"] == "pause" else None
        self.side = side
        new = lambda: [collections.Counter(), collections.Counter()]
        self.lemma, self.ending, self.paradigm = (collections.defaultdict(new) for _ in range(3))
        for w in words:
            s, k = side(w), w["k"]
            if s is None or not k:
                continue
            self.lemma[k["lemma"]][s][k["form"]] += 1
            self.ending[k["morph"]][s][k["ending"]] += 1
            m = k["morph"].split("|")[1]
            pa = pre_afformative(k["form"]) if m.startswith("V") else None
            if pa:
                self.paradigm[self.paradigm_key(m)][s][pa] += 1

    @staticmethod
    def paradigm_key(m):
        m = re.sub("/Sn$", "", m)
        return m[:3] + m[4:]        # stem + conjugation + gender/number (persons pooled)

    def counts(self, table, value, w):
        ctx, pause = table
        s = self.side(w)
        c, p = ctx[value] - (s == 0), pause[value] - (s == 1)
        return c, sum(ctx.values()) - (s == 0), p, sum(pause.values()) - (s == 1)

    @staticmethod
    def llr(c, ct, p, pt):
        return math.log(((p + .5) / (pt + 1)) / ((c + .5) / (ct + 1)))

    def score(self, w):
        k = w["k"]
        if not k:
            return None, "no morphology"
        c, ct, p, pt = self.counts(self.lemma[k["lemma"]], k["form"], w)
        if ct >= 3 and pt == 0 and c / ct >= .8:
            return -2.0, f"lemma: never in pause, {c}/{ct} context forms identical"
        if ct >= 1 and pt >= 1:
            return self.llr(c, ct, p, pt), f"lemma: {p}/{pt} pause vs {c}/{ct} context"
        m = k["morph"].split("|")[1]
        pa = pre_afformative(k["form"]) if m.startswith("V") else None
        if pa:
            c, ct, p, pt = self.counts(self.paradigm[self.paradigm_key(m)], pa, w)
            if ct >= PARADIGM_MIN and pt >= PARADIGM_MIN:
                return self.llr(c, ct, p, pt), f"paradigm {self.paradigm_key(m)}, {pa} vowel before -u: {p}/{pt} pause vs {c}/{ct} context"
        c, ct, p, pt = self.counts(self.ending[k["morph"]], k["ending"], w)
        if ct >= 2 and pt >= 2:
            return self.llr(c, ct, p, pt), f"ending {k['ending']}: {p}/{pt} pause vs {c}/{ct} context"
        return None, "too little evidence"


def catalogue():
    for line in open(CATALOGUE, encoding="utf8"):
        m = re.match(r"Ps (\d+):(\d+) ([A-Za-z ]+?)([*?!]*)\s*$", line.strip())
        if m:
            yield int(m.group(1)), int(m.group(2)), m.group(3), m.group(4), line.strip()


def main():
    cache = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, ".cache", "oshb")
    fetch(cache)
    words = load(cache)
    scorer = Scorer(words)
    verses = collections.defaultdict(list)
    for w in words:
        if w["v"].startswith("Ps."):
            verses[w["v"]].append(w)
    entries = list(catalogue())

    # ── Validation against Revell's own list ────────────────────────────────
    listed, unlisted = [], []
    has = {(ch, v, name) for ch, v, name, _, _ in entries}
    for ch, v, name, _, _ in entries:
        vw = verses[f"Ps.{ch}.{v}"]
        if name == "Sof Pasuq":
            listed.append(vw[-1])
        elif name in ACCENT_CP:
            cands = [w for w in vw if ACCENT_CP[name] in w["text"]]
            if len(cands) == 1:
                listed.append(cands[0])
    for vid, vw in verses.items():
        ch, v = map(int, vid.split(".")[1:])
        if (ch, v, "Sof Pasuq") not in has:
            unlisted.append(vw[-1])
        if (ch, v, "Etnachta") not in has:
            unlisted += [w for w in vw if "\u0591" in w["text"]]

    def bucket(ws):
        b = collections.Counter()
        for w in ws:
            s, _ = scorer.score(w)
            b["no evidence" if s is None else "pausal" if s > THRESHOLD else "contextual" if s < -THRESHOLD else "same either way"] += 1
        return dict(b)

    print(f"Validation, words Revell lists as pausal ({len(listed)}):", bucket(listed))
    print(f"Validation, same positions Revell does not list ({len(unlisted)}):", bucket(unlisted))

    # ── Ties ────────────────────────────────────────────────────────────────
    table = []
    for ch, v, name, mark, line in entries:
        if name not in ACCENT_CP or name == "Sof Pasuq":
            continue
        cands = [w for w in verses[f"Ps.{ch}.{v}"] if ACCENT_CP[name] in w["text"]]
        if len(cands) < 2:
            continue
        scored = [(w, *scorer.score(w)) for w in cands]
        chosen = [w for w, s, _ in scored if s is not None and s > THRESHOLD]
        print(f"\n{line}: " + ("-> " + ", ".join(skeleton(w["text"]) for w in chosen) if chosen else "-> undecided, all kept"))
        for w, s, why in scored:
            print(f"   {w['text'].replace('/', ''):16} {('%+.2f' % s) if s is not None else '   - '}  {why}")
        if chosen and len(chosen) < len(cands):
            table.append((ch, v, name, [skeleton(w["text"]) for w in chosen]))

    print("\n// PAUSAL_WORD_CHOICE derived from the vowels:")
    ids = {"Revia": "revia", "Munach": "munach", "Merkha": "merkha", "Dechi": "dechi", "Pazer": "pazer",
           "Tsinnor": "tsinnor", "Tarcha": "tarcha", "Azla Legarmeh": "azla-legarmeh",
           "Revia Mugrash": "revia-mugrash", "Etnachta": "etnachta", "Ole VeYored": "ole-veyored"}
    for ch, v, name, ws in table:
        print(f'  "{ch}:{v}:{ids[name]}": [{", ".join(chr(34) + w + chr(34) for w in ws)}],')


if __name__ == "__main__":
    main()
