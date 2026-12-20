import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { LuTag, LuTrash2, LuX } from "react-icons/lu";

import { FormatContext } from "../index";
import type { LabelTarget } from "@/lib/data";
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { addLabel, nextLabel, passageIndex, removeLabel, updateLabel } from "@/lib/labels";
import { passageForLayer } from "@/lib/export/study";

/*
  Labelling from an export's preview: with "Label" on, clicking a word, a
  line, a strophe or a stanza in the preview opens a small card to give it a
  label (A, B′, Inclusio) and say what it marks. Labels are saved with the
  study, as if made in the legend, so the preview (and the passage) update.

  Preview elements carry their first word's id: data-w (a word), data-lw (a
  line), data-sw (a strophe), data-zw (a stanza), inside an element with
  data-layer (or a slide's layer).
*/

export type LabelPick = { x: number; y: number; layer: number; word: number; kinds: LabelTarget[] };

/** What a click in a preview landed on: the narrowest labelled element, and what it can label. */
export const pickAt = (el: Element | null, x: number, y: number, layer?: number): LabelPick | null => {
  if (!el) return null;
  const lid = layer ?? Number(el.closest("[data-layer]")?.getAttribute("data-layer"));
  if (!Number.isFinite(lid)) return null;
  const num = (sel: string, attr: string) => {
    const v = el.closest(sel)?.getAttribute(attr);
    return v ? Number(v) : NaN;
  };
  const w = num("[data-w]", "data-w");
  if (Number.isFinite(w)) return { x, y, layer: lid, word: w, kinds: ["words", "line", "strophe", "stanza"] };
  const l = num("[data-lw]", "data-lw");
  if (Number.isFinite(l)) return { x, y, layer: lid, word: l, kinds: ["line", "strophe", "stanza"] };
  const s = num("[data-sw]", "data-sw");
  if (Number.isFinite(s)) return { x, y, layer: lid, word: s, kinds: ["strophe", "stanza"] };
  const z = num("[data-zw]", "data-zw");
  if (Number.isFinite(z)) return { x, y, layer: lid, word: z, kinds: ["stanza"] };
  return null;
};

const KIND: Record<LabelTarget, string> = { words: "Word", line: "Line", strophe: "Strophe", stanza: "Stanza" };

/** The "Label" switch over a preview. */
export const LabelModeButton = ({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) => (
  <button
    type="button"
    aria-pressed={on}
    onClick={() => onChange(!on)}
    title={on ? "Stop labelling" : "Click words, lines or strophes in the preview to label them (A, B′ …)"}
    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold shadow-[0_1px_3px_rgba(16,24,40,0.15)] ring-1 ring-inset transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${on ? "bg-[#1C2434] text-white ring-[#1C2434]" : "bg-white text-black ring-stroke hover:bg-gray-2 dark:bg-meta-4 dark:text-white dark:ring-strokedark"}`}
  >
    <LuTag /> {on ? "Labelling: click to label" : "Label"}
  </button>
);

/** The card for labelling what was clicked, placed at the click (inside the preview area). */
export const LabelCard = ({ pick, onClose }: { pick: LabelPick; onClose: () => void }) => {
  const { ctxStudyMetadata, ctxSetStudyMetadata, ctxAddToHistory, ctxStudyId, ctxInViewMode, ctxBibleData, ctxActiveLayerId } = useContext(FormatContext);
  const all = ctxStudyMetadata.labels?.[String(pick.layer)] ?? [];
  const [on, setOn] = useState<LabelTarget>(pick.kinds[0]);
  const [text, setText] = useState(() => nextLabel([...all.map((l) => l.text), ...Object.values(ctxStudyMetadata.colorKey?.[String(pick.layer)]?.places ?? {}).map((p) => p.base)]));
  const [note, setNote] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.select(), []);

  // Labels already on this place (same target, same first word, or the same line/strophe/stanza).
  const idx = passageIndex(passageForLayer(ctxBibleData, ctxStudyMetadata, pick.layer, ctxActiveLayerId));
  const unitOf = (kind: LabelTarget, w: number) =>
    kind === "words" ? w : kind === "line" ? idx.line.get(w) : kind === "strophe" ? idx.strophe.get(w) : idx.stanza.get(w);
  const here = all.filter((l) => l.on === on && l.words.length && (on === "words" ? l.words.includes(pick.word) : unitOf(on, l.words[0]) === unitOf(on, pick.word)));

  const save = (next: typeof ctxStudyMetadata) => {
    ctxSetStudyMetadata(next);
    ctxAddToHistory(next);
    if (!ctxInViewMode) updateMetadataInDb(ctxStudyId, next);
  };
  const add = () => {
    if (!text.trim()) return;
    const { metadata, id } = addLabel(ctxStudyMetadata, pick.layer, on, [pick.word], text.trim());
    save(note.trim() ? updateLabel(metadata, pick.layer, id, { note: note.trim() }) : metadata);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-label="Label"
      className="absolute z-30 w-64 rounded-xl bg-white p-3 text-sm shadow-[0_12px_32px_-8px_rgba(16,24,40,0.3)] ring-1 ring-black/5 dark:bg-boxdark dark:ring-strokedark"
      style={{ left: pick.x, top: pick.y }}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="flex-1 text-xs font-semibold uppercase tracking-wider text-body dark:text-bodydark">Label</span>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 text-body hover:bg-gray-2 dark:text-bodydark dark:hover:bg-meta-4"><LuX /></button>
      </div>
      {pick.kinds.length > 1 && (
        <div role="radiogroup" aria-label="Label what" className="mb-2 flex rounded-lg bg-gray-2 p-0.5 text-xs dark:bg-meta-4">
          {pick.kinds.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={on === k} onClick={() => setOn(k)} className={`flex-1 rounded-md px-1.5 py-1 ${on === k ? "bg-white font-semibold text-black shadow-sm dark:bg-boxdark dark:text-white" : "text-body dark:text-bodydark"}`}>
              {KIND[k]}
            </button>
          ))}
        </div>
      )}
      {here.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1">
          {here.map((l) => (
            <li key={l.id} className="inline-flex items-center gap-1 rounded-full bg-[#1C2434] py-0.5 pl-2 pr-1 text-xs font-semibold text-white">
              {l.text}
              <button type="button" aria-label={`Remove label ${l.text}`} onClick={() => save(removeLabel(ctxStudyMetadata, pick.layer, l.id))} className="rounded-full p-0.5 hover:bg-white/20"><LuTrash2 className="h-3 w-3" /></button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => { e.preventDefault(); add(); }} className="flex flex-col gap-2">
        <div className="flex gap-2">
          <input ref={input} aria-label="Label" value={text} onChange={(e) => setText(e.target.value)} className="w-16 rounded-md bg-[#1C2434] px-2 py-1 text-center text-sm font-semibold text-white outline-none focus:ring-2 focus:ring-primary/50" />
          <input aria-label="What it marks" placeholder="What it marks (for the key)" value={note} onChange={(e) => setNote(e.target.value)} className="min-w-0 flex-1 rounded-md px-2 py-1 text-sm text-black outline-none ring-1 ring-stroke focus:ring-2 focus:ring-primary/40 dark:bg-meta-4 dark:text-white dark:ring-strokedark" />
        </div>
        <button type="submit" disabled={!text.trim()} className="self-end rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3446C9] disabled:opacity-50">Add label</button>
      </form>
    </div>
  );
};

/** Outlines what can be labelled while labelling (for a preview's own styles). */
export const LABELLING_CSS = (root: string) =>
  `${root} [data-w],${root} [data-lw] .ref,${root} [data-lw]>td:first-child,${root} [data-sw],${root} [data-zw]{cursor:pointer}` +
  `${root} [data-w]:hover{outline:2px dashed #3C50E0;outline-offset:1px}` +
  `${root} [data-lw] .ref:hover,${root} [data-lw]>td:first-child:hover{outline:2px dashed #3C50E0;outline-offset:-2px}` +
  // A strophe: when the pointer is on it but not on one of its words or lines.
  `${root} .box[data-sw]:hover:not(:has([data-w]:hover,[data-lw]:hover)),${root} .sb[data-sw]:hover{outline:2px dashed rgba(60,80,224,.6);outline-offset:2px}`;

/**
  Labelling over a preview: the "Label" switch above it and, after a click
  on something in it, the card to label that. `children` draws the preview,
  told whether labelling is on and where to send what was clicked (with the
  click's place on the screen).
*/
export const LabelLayer = ({ editable, children }: { editable: boolean; children: (labelling: boolean, onPick: (p: LabelPick | null) => void) => ReactNode }) => {
  const box = useRef<HTMLDivElement>(null);
  const [labelling, setLabelling] = useState(false);
  const [pick, setPick] = useState<LabelPick | null>(null);
  const onPick = (p: LabelPick | null) => {
    if (!p || !box.current) return setPick(null);
    const r = box.current.getBoundingClientRect();
    // Inside the preview area, kept clear of its right edge (the card is 256px wide).
    setPick({ ...p, x: Math.max(4, Math.min(p.x - r.left + 8, r.width - 264)), y: p.y - r.top + 12 });
  };
  useEffect(() => { if (!labelling) setPick(null); }, [labelling]);
  return (
    <div ref={box} className="relative">
      {editable && (
        <div className="mb-2 flex justify-end">
          <LabelModeButton on={labelling} onChange={setLabelling} />
        </div>
      )}
      {children(editable && labelling, onPick)}
      {pick && <LabelCard key={`${pick.layer}-${pick.word}-${pick.x}-${pick.y}`} pick={pick} onClose={() => setPick(null)} />}
    </div>
  );
};
