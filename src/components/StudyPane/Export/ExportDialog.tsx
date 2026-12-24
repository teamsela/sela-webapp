'use client';

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

import type { StudyData } from "@/lib/data";

import TablePanel from "./TablePanel";
import PicturePanel from "./PicturePanel";
import SlidesPanel from "./SlidesPanel";
import { DEFAULT_SETTINGS, type ExportSettings, type Update } from "./settings";

/*
  The export window: a table for a paper, a picture of the study (pages to
  print or save as PDF, or a figure), or the study as a slide deck. What to
  show (layers and strophes, words, titles, notes, colours) is chosen once
  for all three (see settings.ts); each output keeps its own layout
  settings. All of it lasts while the window is open.
*/

type Output = "table" | "picture" | "slides";

const OUTPUTS: { id: Output; label: string; hint: string }[] = [
  { id: "table", label: "Table", hint: "A table for a paper or book (Word, Google Docs)" },
  { id: "picture", label: "Picture", hint: "The study as it looks in Sela: pages to print or save as PDF, or a figure (SVG, PNG, PDF)" },
  { id: "slides", label: "Slides", hint: "A PowerPoint deck" },
];

const TAB_ICONS: Record<Output, React.ReactNode> = {
  table: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M9 10v10" /></>,
  picture: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 8h4M7 12h10M7 16h7" /></>,
  slides: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M12 16v4M8 20h8" /></>,
};

export { exportFileName } from "./TablePanel";

const ExportDialog = ({ study: studyData, onClose }: { study: StudyData; onClose: () => void }) => {
  const [output, setOutput] = useState<Output>("table");
  const [settings, setSettings] = useState<ExportSettings>(DEFAULT_SETTINGS);
  const update: Update = useCallback((f) => setSettings(f), []);
  const [status, setStatus] = useState<string>("");

  useEffect(() => {
    // Escape closes the window, but first only leaves a box being typed in (so a caption or a colour's name isn't lost by reflex).
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const el = document.activeElement as HTMLElement | null;
      if (el && el.closest('[role="dialog"]') && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) {
        el.blur();
        return;
      }
      onClose();
    };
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
                    id={`export-tab-${o.id}`}
                    aria-controls="export-panel"
                    aria-selected={on}
                    tabIndex={on ? 0 : -1}
                    onKeyDown={(e) => {
                      // Left and right arrows move between the tabs.
                      const i = OUTPUTS.findIndex((x) => x.id === o.id);
                      const to = e.key === "ArrowRight" ? OUTPUTS[(i + 1) % OUTPUTS.length] : e.key === "ArrowLeft" ? OUTPUTS[(i + OUTPUTS.length - 1) % OUTPUTS.length] : null;
                      if (!to) return;
                      e.preventDefault();
                      setOutput(to.id);
                      document.getElementById(`export-tab-${to.id}`)?.focus();
                    }}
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
        <div id="export-panel" role="tabpanel" aria-labelledby={`export-tab-${output}`} className="flex min-h-0 flex-1 flex-col">
          {output === "table" ? (
            <TablePanel settings={settings} update={update} status={status} setStatus={setStatus} />
          ) : output === "picture" ? (
            <PicturePanel study={studyData} settings={settings} update={update} status={status} setStatus={setStatus} />
          ) : (
            <SlidesPanel study={studyData} settings={settings} update={update} status={status} setStatus={setStatus} />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ExportDialog;
