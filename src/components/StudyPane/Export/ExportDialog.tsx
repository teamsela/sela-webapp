'use client';

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { StudyData } from "@/lib/data";

import TablePanel, { DEFAULT_TABLE_STATE, type TableState } from "./TablePanel";
import StudyExportPanel, { DEFAULT_STUDY_PANEL_STATE, type StudyPanelState } from "./StudyExportPanel";
import type { Exclude } from "./LayerPicker";

/*
  The export window: a table for a paper, a picture of the study (pages to
  print or save as PDF, or a figure), or the study as a slide deck. What to
  show (layers and strophes, words, titles, notes, colours) is chosen once
  for all three: a choice made in one output holds in the others. Until it
  is made, each output starts from its own defaults (the table, for a
  journal, without colours or vowel points).
*/

type Output = "table" | "picture" | "slides";

const OUTPUTS: { id: Output; label: string; hint: string }[] = [
  { id: "table", label: "Table", hint: "A table for a paper or book (Word, Google Docs)" },
  { id: "picture", label: "Picture", hint: "The study as it looks in Sela: pages to print or save as PDF, or a figure (SVG, PNG, PDF)" },
  { id: "slides", label: "Slides", hint: "A PowerPoint deck" },
];

/* The choices the outputs share, as the table and the other outputs name them. */
type Shared = {
  layers?: number[];
  show?: StudyPanelState["show"];
  pointed?: boolean;
  titles?: boolean;
  stropheNotes?: boolean;
  layerNotes?: boolean;
  uniform?: boolean | null;
  colours?: boolean;
  highlights?: boolean;
  marks?: StudyPanelState["marks"];
  letterStyle?: StudyPanelState["letterStyle"];
};
const fromTable = (t: TableState): Shared => ({
  show: t.words, pointed: t.pointed, titles: t.stanzaTitles || t.stropheTitles, stropheNotes: t.stropheNotes, layerNotes: t.layerNotes,
  uniform: t.indents, colours: t.ownColours, highlights: t.highlights, marks: t.marks, letterStyle: t.letterStyle,
});
const toTable = (t: TableState, s: Shared): TableState => ({
  ...t,
  ...(s.show !== undefined ? { words: s.show } : {}),
  ...(s.pointed !== undefined ? { pointed: s.pointed } : {}),
  ...(s.titles !== undefined ? { stanzaTitles: s.titles, stropheTitles: s.titles } : {}),
  ...(s.stropheNotes !== undefined ? { stropheNotes: s.stropheNotes } : {}),
  ...(s.layerNotes !== undefined ? { layerNotes: s.layerNotes } : {}),
  ...(s.uniform !== undefined ? { indents: s.uniform } : {}),
  ...(s.colours !== undefined ? { ownColours: s.colours } : {}),
  ...(s.highlights !== undefined ? { highlights: s.highlights } : {}),
  ...(s.marks !== undefined ? { marks: s.marks } : {}),
  ...(s.letterStyle !== undefined ? { letterStyle: s.letterStyle } : {}),
});
const fromStudy = (p: StudyPanelState): Shared => ({
  show: p.show, pointed: p.pointed, titles: p.titles, stropheNotes: p.stropheNotes, layerNotes: p.layerNotes,
  uniform: p.uniform, colours: p.colours, highlights: p.highlights, marks: p.marks, letterStyle: p.letterStyle,
});
const toStudy = (p: StudyPanelState, s: Shared): StudyPanelState => ({
  ...p,
  ...Object.fromEntries(Object.entries(s).filter(([k, v]) => k !== "layers" && v !== undefined)),
});
/** The shared choices that differ between two states of one output (what the user just changed). */
const changed = (a: Shared, b: Shared): Shared =>
  Object.fromEntries(Object.entries(b).filter(([k, v]) => a[k as keyof Shared] !== v)) as Shared;

const TAB_ICONS: Record<Output, React.ReactNode> = {
  table: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M9 10v10" /></>,
  picture: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 8h4M7 12h10M7 16h7" /></>,
  slides: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M12 16v4M8 20h8" /></>,
};

export { exportFileName } from "./TablePanel";

const ExportDialog = ({ study: studyData, onClose }: { study: StudyData; onClose: () => void }) => {
  const [output, setOutput] = useState<Output>("table");
  const [tableOptions, setTableRaw] = useState<TableState>(DEFAULT_TABLE_STATE);
  const [study, setStudyRaw] = useState<StudyPanelState>(DEFAULT_STUDY_PANEL_STATE);
  const [status, setStatus] = useState<string>("");
  // Shared by all three outputs: the strophes left out of each layer, and the table's layer.
  const [exclude, setExclude] = useState<Exclude>({});
  const [tableLayers, setTableLayersRaw] = useState<number[] | null>(null);

  // A shared choice made in one output is carried to the others.
  const latest = useRef({ table: tableOptions, study });
  latest.current = { table: tableOptions, study };
  const setTableOptions = (f: (t: TableState) => TableState) => {
    const prev = latest.current.table;
    const next = f(prev);
    latest.current.table = next;
    setTableRaw(next);
    const diff = changed(fromTable(prev), fromTable(next));
    if (Object.keys(diff).length) setStudyRaw((p) => toStudy(p, diff));
  };
  const setStudy = (f: (p: StudyPanelState) => StudyPanelState) => {
    const prev = latest.current.study;
    const next = f(prev);
    latest.current.study = next;
    setStudyRaw(next);
    const diff = changed(fromStudy(prev), fromStudy(next));
    if (Object.keys(diff).length) setTableRaw((t) => toTable(t, diff));
    if (next.layerIds !== prev.layerIds && next.layerIds) setTableLayersRaw(next.layerIds);
  };
  const setTableLayers = (ids: number[]) => {
    setTableLayersRaw(ids);
    setStudyRaw((p) => ({ ...p, layerIds: ids }));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(""), 2500);
    return () => clearTimeout(t);
  }, [status]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-[#1C2434]/50 p-4 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="export-title" className="flex max-h-[90vh] w-full max-w-[1100px] flex-col overflow-hidden rounded-2xl bg-white shadow-[0_24px_48px_-12px_rgba(16,24,40,0.25)] ring-1 ring-black/5 dark:bg-boxdark dark:ring-strokedark">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stroke px-5 py-3.5 dark:border-strokedark">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>
            </span>
            <h2 id="export-title" className="text-lg font-semibold tracking-tight text-black dark:text-white">Export study</h2>
          </div>
          <div className="flex items-center gap-2">
            <div role="tablist" aria-label="Output" className="flex gap-0.5 rounded-xl bg-gray-2 p-1 ring-1 ring-inset ring-stroke/70 dark:bg-meta-4 dark:ring-strokedark">
              {OUTPUTS.map((o) => {
                const on = output === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    title={o.hint}
                    onClick={() => setOutput(o.id)}
                    className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                      on
                        ? "bg-white font-semibold text-black shadow-[0_1px_2px_rgba(16,24,40,0.08),0_1px_3px_rgba(16,24,40,0.06)] dark:bg-boxdark dark:text-white"
                        : "font-medium text-body hover:text-black dark:text-bodydark dark:hover:text-white"
                    }`}
                  >
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={on ? "text-primary" : ""}>
                      {TAB_ICONS[o.id]}
                    </svg>
                    {o.label}
                  </button>
                );
              })}
            </div>
            <button type="button" aria-label="Close" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg text-body transition hover:bg-gray-2 hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:text-bodydark dark:hover:bg-meta-4 dark:hover:text-white">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        </div>
        {output === "table" ? (
          <TablePanel
            options={tableOptions} setOptions={setTableOptions} status={status} setStatus={setStatus}
            layerIds={tableLayers} setLayerIds={setTableLayers} exclude={exclude} setExclude={setExclude}
          />
        ) : (
          <StudyExportPanel
            study={studyData} output={output} state={study} setState={setStudy} status={status} setStatus={setStatus}
            exclude={exclude} setExclude={setExclude}
          />
        )}
      </div>
    </div>,
    document.body
  );
};

export default ExportDialog;
