import { useContext, useEffect, useMemo, useRef, useState } from "react";

import { FormatContext } from "../index";
import { DEFAULT_STUDY_EXPORT_OPTIONS, buildStudyView, type ViewStanza } from "@/lib/export/study";

/*
  Which layers to export, and within each, which strophes: every layer's
  stanzas and strophes as it divides the passage, ticked by default. Left-out
  strophes keep their numbers in the export (Strophe 3 stays Strophe 3).
*/

/** Strophes left out, by number, for each layer id. */
export type Exclude = Record<string, number[]>;

/** Each layer's stanzas and strophes (titles and ranges), for choosing strophes. */
export const useOutlines = () => {
  const { ctxBibleData, ctxStudyMetadata, ctxStudyNotes, ctxLayers, ctxActiveLayerId, ctxStudyBook } = useContext(FormatContext);
  return useMemo(() => {
    const view = buildStudyView({
      bibleData: ctxBibleData, metadata: ctxStudyMetadata, notes: ctxStudyNotes, layers: ctxLayers, activeLayerId: ctxActiveLayerId,
      highlights: new Map(), book: ctxStudyBook, passage: "", vocalization: "consonants",
      options: { ...DEFAULT_STUDY_EXPORT_OPTIONS, layerIds: ctxLayers.map((l) => l.id), colours: false, highlights: false, stropheNotes: false, layerNotes: false, colourKey: false },
    });
    return new Map<number, ViewStanza[]>(view.layers.map((l) => [l.id, l.stanzas]));
  }, [ctxBibleData, ctxStudyMetadata, ctxStudyNotes, ctxLayers, ctxActiveLayerId, ctxStudyBook]);
};

/** A checkbox that can show "some" (indeterminate). */
const Check = ({ checked, some, onChange, label }: { checked: boolean; some?: boolean; onChange: () => void; label: string }) => {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!some && !checked;
  }, [some, checked]);
  return <input ref={ref} type="checkbox" aria-label={label} className="mt-px h-4 w-4 shrink-0 cursor-pointer accent-primary" checked={checked} onChange={onChange} />;
};

const Strophes = ({ stanzas, excluded, setExcluded }: { stanzas: ViewStanza[]; excluded: number[]; setExcluded: (e: number[]) => void }) => {
  const out = new Set(excluded);
  const all = stanzas.flatMap((z) => z.strophes.map((s) => s.no));
  const toggle = (nos: number[], on: boolean) => {
    const next = new Set(out);
    nos.forEach((n) => (on ? next.delete(n) : next.add(n)));
    // Keep at least one strophe.
    if (next.size >= all.length) return;
    setExcluded([...next].sort((a, b) => a - b));
  };
  return (
    <div className="mx-2.5 mb-2.5 flex flex-col gap-0.5 rounded-md bg-white px-2.5 py-2 ring-1 ring-inset ring-stroke dark:bg-boxdark dark:ring-strokedark">
      {excluded.length > 0 && (
        <button type="button" className="self-start pb-1 text-xs font-medium text-primary hover:underline" onClick={() => setExcluded([])}>Select all</button>
      )}
      {stanzas.map((z) => {
        const nos = z.strophes.map((s) => s.no);
        const on = nos.filter((n) => !out.has(n)).length;
        const zLabel = z.title || `Stanza ${z.no}`;
        return (
          <div key={z.no} className="flex flex-col">
            {stanzas.length > 1 && (
              <label className="flex cursor-pointer items-center gap-2 py-0.5 text-xs font-semibold text-black dark:text-white">
                <Check label={zLabel} checked={on === nos.length} some={on > 0} onChange={() => toggle(nos, on < nos.length)} />
                <span className="truncate">{zLabel}</span>
              </label>
            )}
            {z.strophes.map((s) => (
              <label key={s.no} className={`flex cursor-pointer items-start gap-2 py-0.5 text-xs text-black dark:text-white ${stanzas.length > 1 ? "pl-5" : ""}`}>
                <Check label={s.title} checked={!out.has(s.no)} onChange={() => toggle([s.no], out.has(s.no))} />
                <span className="min-w-0 flex-1 leading-tight">
                  {s.title} <span className="whitespace-nowrap text-body dark:text-bodydark">{s.range}</span>
                </span>
              </label>
            ))}
          </div>
        );
      })}
    </div>
  );
};

/**
  The layers, as checkboxes (several) or radio buttons (one), each with a
  "strophes" button that opens its list of strophes.
*/
const LayerPicker = ({ multiple, selected, onToggle, exclude, setExclude }: {
  multiple: boolean;
  selected: number[];
  onToggle: (id: number) => void;
  exclude: Exclude;
  setExclude: (f: (e: Exclude) => Exclude) => void;
}) => {
  const { ctxLayers } = useContext(FormatContext);
  const outlines = useOutlines();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-1.5" role={multiple ? undefined : "radiogroup"} aria-label="Layers">
      {ctxLayers.map((l) => {
        const on = selected.includes(l.id);
        const stanzas = outlines.get(l.id) ?? [];
        const total = stanzas.reduce((n, z) => n + z.strophes.length, 0);
        const left = (exclude[String(l.id)] ?? []).filter((n) => n <= total).length;
        return (
          // A layer as a card: chosen ones are tinted with the theme's blue.
          <div
            key={l.id}
            className={`flex flex-col rounded-lg ring-1 ring-inset transition-colors ${
              on ? "bg-primary/[0.04] ring-primary/40 dark:bg-primary/10" : "bg-white ring-stroke hover:ring-bodydark dark:bg-boxdark dark:ring-strokedark"
            }`}
          >
            <div className="flex items-center gap-2.5 px-2.5 py-2">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm font-medium text-black dark:text-white">
                <input type={multiple ? "checkbox" : "radio"} name="export-layer" className="h-4 w-4 shrink-0 cursor-pointer accent-primary" checked={on} onChange={() => onToggle(l.id)} />
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white dark:ring-boxdark" style={{ background: l.fill }} />
                <span className="truncate">{l.name}</span>
              </label>
              {on && total > 1 && (
                <button
                  type="button"
                  aria-expanded={open === l.id}
                  onClick={() => setOpen(open === l.id ? null : l.id)}
                  className={`flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                    left ? "bg-primary/10 text-primary" : "text-body hover:bg-gray-2 hover:text-black dark:text-bodydark dark:hover:bg-meta-4"
                  }`}
                >
                  {left ? `${total - left} of ${total} strophes` : `All ${total} strophes`}
                  <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className={`transition-transform ${open === l.id ? "rotate-180" : ""}`}><path d="M6 9l6 6 6-6" /></svg>
                </button>
              )}
            </div>
            {on && open === l.id && (
              <Strophes stanzas={stanzas} excluded={exclude[String(l.id)] ?? []} setExcluded={(e) => setExclude((x) => ({ ...x, [String(l.id)]: e }))} />
            )}
          </div>
        );
      })}
    </div>
  );
};

/** "Main reading", "Main reading (2 of 3 strophes)" … for a summary line. */
export const useContentSummary = (layerIds: number[], exclude: Exclude) => {
  const { ctxLayers } = useContext(FormatContext);
  const outlines = useOutlines();
  const parts = ctxLayers
    .filter((l) => layerIds.includes(l.id))
    .map((l) => {
      const total = (outlines.get(l.id) ?? []).reduce((n, z) => n + z.strophes.length, 0);
      const left = (exclude[String(l.id)] ?? []).filter((n) => n <= total).length;
      return left ? `${l.name} (${total - left} of ${total} strophes)` : l.name;
    });
  return parts.length ? parts.join(", ") : "No layer chosen";
};

export default LayerPicker;
