'use client';

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import type { StudyData } from "@/lib/data";

import { DEFAULT_EXPORT_OPTIONS, type ExportOptions } from "@/lib/export/model";
import TablePanel from "./TablePanel";
import StudyExportPanel, { DEFAULT_STUDY_PANEL_STATE, type StudyPanelState } from "./StudyExportPanel";
import type { Exclude } from "./LayerPicker";

/*
  The export window: a table for a paper, the study laid out for print or
  PDF, or the study as a slide deck. Each output keeps its own settings while
  the window is open.
*/

type Output = "table" | "print" | "slides";

const OUTPUTS: { id: Output; label: string; hint: string }[] = [
  { id: "table", label: "Table", hint: "A table for a paper or book (Word, Google Docs)" },
  { id: "print", label: "Print / PDF", hint: "The study as it looks in Sela" },
  { id: "slides", label: "Slides", hint: "A PowerPoint deck" },
];

export { exportFileName } from "./TablePanel";

const ExportDialog = ({ study: studyData, onClose }: { study: StudyData; onClose: () => void }) => {
  const [output, setOutput] = useState<Output>("table");
  const [tableOptions, setTableOptions] = useState<ExportOptions>(DEFAULT_EXPORT_OPTIONS);
  const [study, setStudy] = useState<StudyPanelState>(DEFAULT_STUDY_PANEL_STATE);
  const [status, setStatus] = useState<string>("");
  // Shared by all three outputs: the strophes left out of each layer, and the table's layer.
  const [exclude, setExclude] = useState<Exclude>({});
  const [tableLayer, setTableLayer] = useState<number | null>(null);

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
    <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="export-title" className="flex max-h-[90vh] w-full max-w-[1080px] flex-col overflow-hidden rounded-lg bg-white shadow-card dark:bg-boxdark">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stroke px-6 py-4 dark:border-strokedark">
          <div className="min-w-0">
            <h2 id="export-title" className="text-xl font-bold text-black dark:text-white">Export study</h2>
            <span aria-hidden="true" className="mt-1 block h-1 w-12 rounded bg-primary" />
          </div>
          <div className="flex items-center gap-3">
            <div role="tablist" aria-label="Output" className="flex overflow-hidden rounded-full border border-primary dark:border-strokedark">
              {OUTPUTS.map((o, i) => (
                <button
                  key={o.id}
                  type="button"
                  role="tab"
                  aria-selected={output === o.id}
                  title={o.hint}
                  onClick={() => setOutput(o.id)}
                  className={`whitespace-nowrap px-4 py-[6px] text-sm font-medium transition-colors ${i > 0 ? "border-l border-primary dark:border-strokedark" : ""} ${
                    output === o.id ? "bg-primary text-white" : "text-black hover:bg-primary hover:text-white dark:text-white"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <button type="button" aria-label="Close" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-2 text-body transition hover:bg-stroke hover:text-black dark:bg-meta-4 dark:text-bodydark dark:hover:text-white">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        </div>
        {output === "table" ? (
          <TablePanel
            options={tableOptions} setOptions={setTableOptions} status={status} setStatus={setStatus}
            layerId={tableLayer} setLayerId={setTableLayer} exclude={exclude} setExclude={setExclude}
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
