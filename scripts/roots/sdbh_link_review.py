"""Compare SDBH related-lemma links with Sela's root groups (review aid only).

Reads SDBH (UBS open license, CC BY-SA 4.0) and data/roots/root_map.csv, and reports where
SDBH's `BaseForms[].RelatedLemmas` link two words that Sela puts in different root groups.
It changes no root data; the output feeds docs/sdbh-root-link-review.md.

Usage:
  git clone --depth 1 https://github.com/ubsicap/ubs-open-license /tmp/ubs
  python3 -I scripts/roots/sdbh_link_review.py \
      /tmp/ubs/dictionaries/hebrew/JSON/UBSHebrewDic-v0.9.4-en.JSON \
      data/roots/root_map.csv out.tsv
"""
import csv
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict

CODE = re.compile(r"^[HA]?0*(\d+)([a-z]?)$")
HEB = re.compile(r"[\u05D0-\u05EA]")


def nfc(s):
    return unicodedata.normalize("NFC", s or "").strip()


def base(root):
    """Bare letters of a root key: 'אול II ‹body›' -> 'אול', 'arc:דור' -> 'דור'."""
    root = root.split("‹")[0]
    root = root.split(":", 1)[-1]
    root = re.sub(r"\s+[IVX]+$", "", root.strip())
    return "".join(HEB.findall(unicodedata.normalize("NFD", root)))


def is_word(r):
    """A group of its own (BDB primary word or Aramaic word), not a numbered BDB root."""
    return r["root"].startswith(("word:", "arc:", "exact:")) or "(arc)" in r["root"]


def main(sdbh_path, rootmap_path, out_path):
    sdbh = json.load(open(sdbh_path, encoding="utf-8"))
    rows = list(csv.DictReader(open(rootmap_path, encoding="utf-8-sig")))

    by_strong = defaultdict(list)  # "1106" -> rows (one per aug letter)
    for r in rows:
        by_strong[r["strong"]].append(r)

    def resolve(code):
        m = CODE.match(code.strip())
        if not m:
            return []
        num, aug = m.groups()
        cands = by_strong.get(num, [])
        if aug:
            exact = [r for r in cands if r["aug"] == aug]
            cands = exact or cands
        return cands

    lemma_rows = defaultdict(list)  # SDBH lemma -> root_map rows of every entry with it
    entry_rows = []
    for e in sdbh:
        rs = [r for c in (e.get("StrongCodes") or []) for r in resolve(c)]
        entry_rows.append(rs)
        lemma_rows[nfc(e["Lemma"])].extend(rs)

    def usable(r):
        return r["kind"] == "word" and bool(r["root"])

    stats = Counter()
    pairs = {}  # frozenset of groups -> record
    for e, src_rows in zip(sdbh, entry_rows):
        src = [r for r in src_rows if usable(r)]
        related = {nfc(rl["Word"]) for bf in (e.get("BaseForms") or [])
                   for rl in (bf.get("RelatedLemmas") or []) if rl.get("Word")}
        for word in sorted(related):
            tgt_all = lemma_rows.get(word, [])
            tgt = [r for r in tgt_all if usable(r)]
            if not src or not tgt:
                stats["skipped (name, particle, no root or unmapped)"] += 1
                continue
            sg = {r["root"] for r in src}
            tg = {r["root"] for r in tgt}
            if sg & tg:  # some reading of each side shares a group
                stats["agree"] += 1
                continue
            stats["disagree (raw)"] += 1
            # one representative per side: the most frequent row
            a = max(src, key=lambda r: int(r["occurrences"] or 0))
            b = max(tgt, key=lambda r: int(r["occurrences"] or 0))
            key = frozenset((a["root"], b["root"]))
            if key in pairs:
                pairs[key]["links"] += 1
                continue
            notes = a["notes"] + " " + b["notes"]
            if "split from" in notes or "(meaning)" in notes or "(audit)" in notes:
                cat = "decided-split"
            elif base(a["root"]) == base(b["root"]) and not (is_word(a) or is_word(b)):
                cat = "homonym"  # two numbered BDB roots with the same letters
            else:
                cat = "different-root"
            pairs[key] = dict(cat=cat, links=1, sdbh_entry=nfc(e["Lemma"]), sdbh_related=word, a=a, b=b)

    def group_occ(root):
        return sum(int(r["occurrences"] or 0) for r in rows if r["root"] == root and r["kind"] == "word")

    with open(out_path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter="\t")
        w.writerow(["category", "sdbh_entry", "sdbh_related", "a_strong", "a_lemma", "a_gloss", "a_root",
                    "a_group_occ", "a_etym", "b_strong", "b_lemma", "b_gloss", "b_root", "b_group_occ",
                    "b_etym", "links"])
        for p in sorted(pairs.values(), key=lambda p: (p["cat"], p["a"]["root"])):
            a, b = p["a"], p["b"]
            w.writerow([p["cat"], p["sdbh_entry"], p["sdbh_related"],
                        "H" + a["strong"] + a["aug"], a["lemma"], a["gloss"], a["root"], group_occ(a["root"]),
                        a["strongs_etymology"],
                        "H" + b["strong"] + b["aug"], b["lemma"], b["gloss"], b["root"], group_occ(b["root"]),
                        b["strongs_etymology"], p["links"]])

    for k, v in stats.items():
        print(f"{k}: {v}")
    print("disagreeing group pairs:", len(pairs))
    for k, v in Counter(p["cat"] for p in pairs.values()).most_common():
        print(f"  {k}: {v}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
