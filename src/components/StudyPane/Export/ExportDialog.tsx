'use client';

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import type { StudyData } from "@/lib/data";

import TablePanel, { DEFAULT_TABLE_STATE, type TableState } from "./TablePanel";
import StudyExportPanel, { DEFAULT_STUDY_PANEL_STATE, type StudyPanelState } from "./StudyExportPanel";
import type { Exclude } from "./LayerPicker";

/*
  The export window: a table for a paper, the study laid out for print or
  PDF, or the study as a slide deck. Each output keeps its own settings while
  the window is open.
*/

type Output = "table" | "print" | "slides" | "figure";

const OUTPUTS: { id: Output; label: string; hint: string }[] = [
  { id: "table", label: "Table", hint: "A table for a paper or book (Word, Google Docs)" },
  { id: "print", label: "Print / PDF", hint: "The study as it looks in Sela" },
  { id: "slides", label: "Slides", hint: "A PowerPoint deck" },
  { id: "figure", label: "Figure", hint: "A picture of the study for a paper or book (SVG, PNG, PDF)" },
];

const TAB_ICONS: Record<Output, React.ReactNode> = {
  table: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M9 10v10" /></>,
  print: <><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /></>,
  slides: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M12 16v4M8 20h8" /></>,
  figure: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 8h4M7 12h10M7 16h7" /></>,
};

export { exportFileName } from "./TablePanel";

const ExportDialog = ({ study: studyData, onClose }: { study: StudyData; onClose: () => void }) => {
  const [output, setOutput] = useState<Output>("table");
  const [tableOptions, setTableOptions] = useState<TableState>(DEFAULT_TABLE_STATE);
  const [study, setStudy] = useState<StudyPanelState>(DEFAULT_STUDY_PANEL_STATE);
  const [status, setStatus] = useState<string>("");
  // Shared by all three outputs: the strophes left out of each layer, and the table's layer.
  const [exclude, setExclude] = useState<Exclude>({});
  const [tableLayers, setTableLayers] = useState<number[] | null>(null);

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
