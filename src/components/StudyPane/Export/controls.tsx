import { useState, type ReactNode } from "react";

import type { LetterStyle } from "@/lib/export/letters";

/* Shared pieces of the export window's panels. */

/*
  A quiet, modern look on Sela's palette: neutral surfaces (white, gray-2,
  stroke), dark text, and the theme's blue kept for what is on or chosen —
  switches, focus, the open group, the main button. Choices sit on a soft
  track with the chosen one raised in white, rather than filled in blue.
*/

export const labelClass = "text-[11px] font-semibold uppercase tracking-[0.08em] text-body dark:text-bodydark";

const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-boxdark";

/** An on/off setting: a label and a switch. */
export const Toggle = ({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="group flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 -mx-2 text-sm text-black transition-colors hover:bg-gray-2 dark:text-white dark:hover:bg-meta-4">
    <span className="flex min-w-0 flex-col">
      <span>{label}</span>
      {hint && <span className="text-xs text-body dark:text-bodydark">{hint}</span>}
    </span>
    <span className="relative inline-flex shrink-0 items-center">
      <input type="checkbox" role="switch" className={`peer sr-only`} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden="true"
        className="h-5 w-9 rounded-full bg-stroke transition-colors duration-200 peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40 dark:bg-strokedark"
      />
      <span
        aria-hidden="true"
        className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-[0_1px_2px_rgba(16,24,40,0.2)] transition-transform duration-200 peer-checked:translate-x-4"
      />
    </span>
  </label>
);

/** One choice from a few: a soft track, the chosen option raised in white. */
export const Segmented = <T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) => (
  <div role="radiogroup" aria-label={label} className="flex gap-0.5 rounded-lg bg-gray-2 p-0.5 ring-1 ring-inset ring-stroke/70 dark:bg-meta-4 dark:ring-strokedark">
    {options.map((o) => {
      const on = value === o.value;
      return (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={on}
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-md px-2 py-1.5 text-xs leading-tight transition-all duration-150 ${FOCUS} ${
            on
              ? "bg-white font-semibold text-black shadow-[0_1px_2px_rgba(16,24,40,0.08),0_1px_3px_rgba(16,24,40,0.06)] dark:bg-boxdark dark:text-white"
              : "font-medium text-body hover:text-black dark:text-bodydark dark:hover:text-white"
          }`}
        >
          {o.label}
        </button>
      );
    })}
  </div>
);

/** Things to look at before exporting (warnings only; nothing shows when all is well). */
export const Checks = ({ checks }: { checks: { ok: boolean; text: string }[] }) => {
  const warnings = checks.filter((c) => !c.ok);
  if (!warnings.length) return null;
  return (
    <ul className="mb-4 mt-auto flex flex-col gap-1.5 rounded-lg bg-warning/10 px-3 py-2.5 ring-1 ring-inset ring-warning/25">
      {warnings.map((c) => (
        <li key={c.text} className="flex gap-2 text-xs leading-snug text-black dark:text-white">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-px shrink-0 text-warning">
            <path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          </svg>
          <span>{c.text}</span>
        </li>
      ))}
    </ul>
  );
};

/** How colour letters are set: raised, lowered or in brackets. */
export const LETTER_STYLES: { value: LetterStyle; label: string }[] = [
  { value: "sup", label: "wordᵃ" },
  { value: "sub", label: "wordₐ" },
  { value: "paren", label: "word (a)" },
];

export type GroupIcon = "content" | "text" | "show" | "colours" | "layout";

const ICON_PATHS: Record<GroupIcon, ReactNode> = {
  content: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></>,
  text: <><path d="M4 7V5h16v2" /><path d="M12 5v14" /><path d="M9 19h6" /></>,
  show: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  colours: <><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.8 1.5-1.6 0-1.2-.9-1.6-.9-2.6 0-.9.7-1.4 1.6-1.4H17a4 4 0 0 0 4-4c0-4.7-4-8.4-9-8.4Z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7.5" r="1" /><circle cx="15" cy="8" r="1" /></>,
  layout: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M10 10v10" /></>,
};

/**
  One group of options in an accordion: an icon, the group's name and,
  while it's closed, a one-line summary of what's set, so every choice can
  be read at a glance and only one group's controls are on screen at a time.
*/
export const Group = ({ id, icon, label, summary, open, onToggle, children }: {
  id: string;
  icon: GroupIcon;
  label: string;
  summary: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) => (
  <div className={`rounded-xl transition-colors ${open ? "bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] ring-1 ring-stroke dark:bg-boxdark dark:ring-strokedark" : ""}`}>
    <button
      type="button"
      aria-expanded={open}
      aria-controls={`export-group-${id}`}
      onClick={onToggle}
      className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${open ? "" : "hover:bg-white/70 dark:hover:bg-boxdark/60"} ${FOCUS}`}
    >
      <span
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${open ? "bg-primary/10 text-primary" : "bg-white text-body ring-1 ring-stroke group-hover:text-black dark:bg-boxdark dark:text-bodydark dark:ring-strokedark"}`}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{ICON_PATHS[icon]}</svg>
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold text-black dark:text-white">{label}</span>
        {!open && <span className="truncate text-xs text-body dark:text-bodydark">{summary}</span>}
      </span>
      <svg
        aria-hidden="true"
        width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        className={`shrink-0 text-bodydark2 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>
    {open && (
      <div id={`export-group-${id}`} className="flex flex-col gap-4 px-3 pb-4 pt-1">
        {children}
      </div>
    )}
  </div>
);

/** Which accordion group is open (one at a time; the first by default). */
export const useAccordion = (first: string) => {
  const [open, setOpen] = useState<string | null>(first);
  return (id: string) => ({ id, open: open === id, onToggle: () => setOpen((o) => (o === id ? null : id)) });
};

/** A summary's parts, joined with dots (empty parts dropped). */
export const summaryOf = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" · ");

/** A labelled group of options. */
export const Section = ({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) => (
  <div className={`flex flex-col gap-2 ${className}`}>
    <span className={labelClass}>{label}</span>
    {children}
  </div>
);

/** A panel's layout: options on the left, the preview on the right (on a dotted canvas), actions along the bottom. */
export const PanelLayout = ({ options, preview, status, actions }: { options: ReactNode; preview: ReactNode; status: string; actions: ReactNode }) => (
  <>
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <div className="flex w-full shrink-0 flex-col gap-1 border-b border-stroke bg-gray-2/60 p-3 dark:border-strokedark dark:bg-boxdark-2 md:w-[312px] md:overflow-y-auto md:border-b-0 md:border-r">{options}</div>
      <div
        className="flex-1 bg-[#F4F6FA] p-3 dark:bg-boxdark-2 sm:p-6 md:min-h-0 md:overflow-auto"
        style={{ backgroundImage: "radial-gradient(rgba(100,116,139,0.16) 1px, transparent 1px)", backgroundSize: "16px 16px" }}
      >
        {preview}
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-stroke bg-white px-6 py-3.5 dark:border-strokedark dark:bg-boxdark">
      <span role="status" className="mr-auto w-full text-sm text-body empty:hidden dark:text-bodydark sm:w-auto">{status}</span>
      {actions}
    </div>
  </>
);

/* Buttons: white with a hairline, and the theme's blue for the one main action. */
export const secondaryButton = `inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-white px-4 py-2 text-sm font-medium text-black shadow-[0_1px_2px_rgba(16,24,40,0.05)] ring-1 ring-inset ring-stroke transition hover:bg-gray-2 disabled:opacity-50 dark:bg-meta-4 dark:text-white dark:ring-strokedark ${FOCUS}`;
export const primaryButton = `inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(16,24,40,0.1),inset_0_1px_0_rgba(255,255,255,0.15)] transition hover:bg-[#3446C9] disabled:opacity-50 ${FOCUS}`;

/** Saves a file the browser has in memory. */
export const downloadBlob = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** A safe file name from a passage reference: "Ps 1:1–6" → "Ps 1-1-6". */
export const fileStem = (passageRef: string) =>
  passageRef.replace(/[:.]/g, "-").replace(/[–]/g, "-").replace(/[^\w\- ]+/g, "").replace(/\s+/g, " ").trim() || "Sela export";

