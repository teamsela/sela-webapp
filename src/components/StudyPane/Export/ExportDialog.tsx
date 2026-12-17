'use client';

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import type { StudyData } from "@/lib/data";

import { DEFAULT_EXPORT_OPTIONS, type ExportOptions } from "@/lib/export/model";
import TablePanel from "./TablePanel";
import StudyExportPanel, { DEFAULT_STUDY_PANEL_STATE, type StudyPanelState } from "./StudyExportPanel";

/*
  The export window: a table for a paper, the study laid out for print or
  PDF, or the study as a slide deck. Each output keeps its own settings while
  the window is open.
*/

type Output = "table" | "print" | "slides";

const OUTPUTS: { id: Output; label: string; hint: string }[] = [
  { id: "table", label: "Table", hint: "For a paper or book: a real table you can paste into Word or Google Docs." },
  { id: "print", label: "Print / PDF", hint: "The study as you see it in Sela, with its colours, titles and notes, for a printed page or PDF." },
  { id: "slides", label: "Slides", hint: "The study as a PowerPoint deck, one slide per strophe or stanza." },
];

export { exportFileName } from "./TablePanel";

const ExportDialog = ({ study: studyData, onClose }: { study: StudyData; onClose: () => void }) => {
  const [output, setOutput] = useState<Output>("table");
  const [tableOptions, setTableOptions] = useState<ExportOptions>(DEFAULT_EXPORT_OPTIONS);
  const [study, setStudy] = useState<StudyPanelState>(DEFAULT_STUDY_PANEL_STATE);
  const [status, setStatus] = useState<string>("");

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

  const current = OUTPUTS.find((o) => o.id === output)!;

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="export-title" className="flex max-h-[90vh] w-full max-w-[1080px] flex-col overflow-hidden rounded-[10px] border border-stroke bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stroke px-5 py-3.5">
          <div className="min-w-0">
            <h2 id="export-title" className="text-base font-semibold text-black">Export</h2>
            <p className="text-xs text-[#64748B]">{current.hint}</p>
          </div>
          <div className="flex items-center gap-3">
            <div role="tablist" aria-label="Output" className="flex rounded-md border border-stroke bg-gray-2 p-0.5">
              {OUTPUTS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="tab"
                  aria-selected={output === o.id}
                  onClick={() => setOutput(o.id)}
                  className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-semibold transition-colors ${output === o.id ? "bg-white text-black shadow-sm" : "text-[#64748B] hover:text-black"}`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <button type="button" aria-label="Close" onClick={onClose} className="rounded p-1 text-[#64748B] hover:bg-gray-2 hover:text-black">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        </div>
        {output === "table" ? (
          <TablePanel options={tableOptions} setOptions={setTableOptions} status={status} setStatus={setStatus} />
        ) : (
          <StudyExportPanel study={studyData} output={output} state={study} setState={setStudy} status={status} setStatus={setStatus} />
        )}
      </div>
    </div>,
    document.body
  );
};

export default ExportDialog;
