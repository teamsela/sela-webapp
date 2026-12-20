import type { LabelTarget, PassageProps, PlaceLabels, StudyLabel, StudyMetadata } from "@/lib/data";
import type { KeyEntry } from "@/lib/colourKey";

/*
  The study's own labels: sigla such as A, B′ or "Inclusio" on a run of
  words, a line, a strophe or a stanza, each with an optional note for the
  key. A legend entry can also label each of its places separately (A, A′,
  A″ …): its places are worked out from the colouring (a run of its words in
  one strophe, or one of its strophes), so a newly coloured place gets the
  next label, and a label typed for one place stays.

  Labels are stored per layer and tied to word ids (a line, strophe or
  stanza by its first word), so they survive re-dividing the passage: a
  strophe's label stays with whichever strophe holds that word.
*/

/** A label as shown: where it sits, its text and note, and where it came from. */
export type ShownLabel = {
  id: string;
  text: string;
  note?: string;
  on: LabelTarget;
  /** Every word it covers (for the spotlight); for words, the run. */
  words: number[];
  /** Where it is drawn: the run's last word (words), or the line's, strophe's or stanza's id. */
  at: number;
  /** Set for a place of a legend entry (A, A′ …): the entry's id and the place's first word. */
  place?: { entry: string; first: number };
};

const PRIMES = ["", "′", "″", "‴", "⁗"];
const SUBS = "₀₁₂₃₄₅₆₇₈₉";
/** The n-th repeat of a base label (from 0): A, A′, A″ … or A₁, A₂ … */
export const repeatLabel = (base: string, n: number, style: PlaceLabels["style"]) =>
  style === "sub" ? base + String(n + 1).split("").map((d) => SUBS[Number(d)]).join("") : n < PRIMES.length ? base + PRIMES[n] : `${base}${n + 1}`;

/** The next capital not yet used as a label (A, B … Z, then AA …). */
export const nextLabel = (used: string[]) => {
  const taken = new Set(used.map((u) => u.replace(/[′″‴⁗₀-₉\d]+$/, "")));
  for (let i = 0; ; i++) {
    let s = "", k = i;
    do {
      s = String.fromCharCode(65 + (k % 26)) + s;
      k = Math.floor(k / 26) - 1;
    } while (k >= 0);
    if (!taken.has(s)) return s;
  }
};

/** Where each word sits: its line (first word), strophe and stanza, and its place in reading order. */
export const passageIndex = (passage: PassageProps) => {
  const line = new Map<number, number>();
  const strophe = new Map<number, number>();
  const stanza = new Map<number, number>();
  const order = new Map<number, number>();
  const lineWords = new Map<number, number[]>();
  const stropheWords = new Map<number, number[]>();
  const stanzaWords = new Map<number, number[]>();
  let n = 0;
  passage.stanzaProps.forEach((z) =>
    z.strophes.forEach((s) =>
      s.lines.forEach((l) => {
        const first = l.words[0]?.wordId;
        l.words.forEach((w) => {
          line.set(w.wordId, first);
          strophe.set(w.wordId, s.stropheId);
          stanza.set(w.wordId, z.stanzaId);
          order.set(w.wordId, n++);
          lineWords.set(first, [...(lineWords.get(first) ?? []), w.wordId]);
          stropheWords.set(s.stropheId, [...(stropheWords.get(s.stropheId) ?? []), w.wordId]);
          stanzaWords.set(z.stanzaId, [...(stanzaWords.get(z.stanzaId) ?? []), w.wordId]);
        });
      })
    )
  );
  return { line, strophe, stanza, order, lineWords, stropheWords, stanzaWords };
};

/**
  A legend entry's places, in reading order: runs of its words (next to
  each other, in one strophe), or its strophes. Each place by its first word.
*/
export const entryPlaces = (entry: Pick<KeyEntry, "words" | "strophes">, idx: ReturnType<typeof passageIndex>) => {
  if (entry.words.size) {
    const ids = [...entry.words].filter((w) => idx.order.has(w)).sort((a, b) => idx.order.get(a)! - idx.order.get(b)!);
    const runs: number[][] = [];
    ids.forEach((w) => {
      const last = runs[runs.length - 1];
      const prev = last?.[last.length - 1];
      if (last && idx.order.get(w)! === idx.order.get(prev!)! + 1 && idx.strophe.get(w) === idx.strophe.get(prev!)) last.push(w);
      else runs.push([w]);
    });
    return runs.map((words) => ({ on: "words" as const, words }));
  }
  return [...entry.strophes]
    .map((id) => idx.stropheWords.get(id) ?? [])
    .filter((w) => w.length)
    .sort((a, b) => idx.order.get(a[0])! - idx.order.get(b[0])!)
    .map((words) => ({ on: "strophe" as const, words }));
};

/** A layer's labels, resolved against the passage as it is divided now (labels whose words are gone are skipped). */
export const shownLabels = (
  metadata: Pick<StudyMetadata, "labels" | "colorKey">,
  layerId: number,
  passage: PassageProps,
  entries: KeyEntry[] = []
): ShownLabel[] => {
  const idx = passageIndex(passage);
  const out: ShownLabel[] = [];
  (metadata.labels?.[String(layerId)] ?? []).forEach((l) => {
    const words = l.words.filter((w) => idx.order.has(w));
    if (!words.length || !l.text.trim()) return;
    const first = words[0];
    const unit =
      l.on === "line" ? idx.lineWords.get(idx.line.get(first)!) ?? words
      : l.on === "strophe" ? idx.stropheWords.get(idx.strophe.get(first)!) ?? words
      : l.on === "stanza" ? idx.stanzaWords.get(idx.stanza.get(first)!) ?? words
      : words;
    const at = l.on === "line" ? idx.line.get(first)! : l.on === "strophe" ? idx.strophe.get(first)! : l.on === "stanza" ? idx.stanza.get(first)! : words[words.length - 1];
    out.push({ id: l.id, text: l.text.trim(), ...(l.note?.trim() ? { note: l.note.trim() } : {}), on: l.on, words: unit, at });
  });
  const places = metadata.colorKey?.[String(layerId)]?.places ?? {};
  entries.forEach((e) => {
    const p = places[e.id];
    if (!p || e.out) return;
    entryPlaces(e, idx).forEach((pl, n) => {
      const first = pl.words[0];
      const text = (p.edits?.[String(first)] ?? repeatLabel(p.base, n, p.style)).trim();
      if (!text) return;
      out.push({
        id: `${e.id}#${first}`, text, ...(n === 0 && p.note?.trim() ? { note: p.note.trim() } : {}),
        on: pl.on, words: pl.words, at: pl.on === "strophe" ? idx.strophe.get(first)! : pl.words[pl.words.length - 1],
        place: { entry: e.id, first },
      });
    });
  });
  return out;
};

/** Whether the study has any labels (its own, or a colour's places). */
export const hasLabels = (m: Pick<StudyMetadata, "labels" | "colorKey">) =>
  Object.values(m.labels ?? {}).some((l) => l.length > 0) || Object.values(m.colorKey ?? {}).some((k) => !!k.places && Object.keys(k.places).length > 0);

/* ---------- Changes (each returns new metadata) ---------- */

const layerLabels = (m: StudyMetadata, layerId: number) => m.labels?.[String(layerId)] ?? [];
const withLayerLabels = (m: StudyMetadata, layerId: number, list: StudyLabel[]): StudyMetadata => {
  const all = { ...(m.labels ?? {}) };
  if (list.length) all[String(layerId)] = list;
  else delete all[String(layerId)];
  return { ...m, labels: all };
};

let seq = 0;
const newId = () => `l${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Adds a label (text defaults to the next free capital). */
export const addLabel = (m: StudyMetadata, layerId: number, on: LabelTarget, words: number[], text?: string): { metadata: StudyMetadata; id: string } => {
  const list = layerLabels(m, layerId);
  const id = newId();
  const label: StudyLabel = { id, text: text ?? nextLabel(list.map((l) => l.text)), on, words };
  return { metadata: withLayerLabels(m, layerId, [...list, label]), id };
};

export const updateLabel = (m: StudyMetadata, layerId: number, id: string, change: Partial<Omit<StudyLabel, "id">>) =>
  withLayerLabels(m, layerId, layerLabels(m, layerId).map((l) => (l.id === id ? { ...l, ...change } : l)));

export const removeLabel = (m: StudyMetadata, layerId: number, id: string) =>
  withLayerLabels(m, layerId, layerLabels(m, layerId).filter((l) => l.id !== id));
