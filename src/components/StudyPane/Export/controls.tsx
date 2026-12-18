import { useState, type ReactNode } from "react";

import type { LetterStyle } from "@/lib/export/letters";

/* Shared pieces of the export window's panels. */

/*
  Styled like the rest of Sela: the theme's tokens (primary, stroke, body,
  gray-2) and the pill tab group of the study header (Layer | Structure | …).
*/

export const labelClass = "text-xs font-semibold uppercase tracking-wider text-body dark:text-bodydark";

export const Toggle = ({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex cursor-pointer items-start gap-2.5 py-1 text-sm text-black dark:text-white">
    <input type="checkbox" className="mt-0.5 h-4 w-4 cursor-pointer accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span className="flex flex-col">
      <span className="font-medium">{label}</span>
      {hint && <span className="text-xs text-body dark:text-bodydark">{hint}</span>}
    </span>
  </label>
);

/** One choice from a few: the header's pill tab group, full width. */
export const Segmented = <T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) => (
  <div role="radiogroup" aria-label={label} className="flex overflow-hidden rounded-full border border-primary dark:border-strokedark">
    {options.map((o, i) => (
      <button
        key={o.value}
        type="button"
        role="radio"
        aria-checked={value === o.value}
        onClick={() => onChange(o.value)}
        className={`flex-1 px-2 py-1.5 text-xs font-medium leading-tight transition-colors ${i > 0 ? "border-l border-primary dark:border-strokedark" : ""} ${
          value === o.value ? "bg-primary text-white" : "text-black hover:bg-primary/10 dark:text-white"
        }`}
      >
        {o.label}
      </button>
    ))}
  </div>
);

/** Things to look at before exporting (warnings only; nothing shows when all is well). */
export const Checks = ({ checks }: { checks: { ok: boolean; text: string }[] }) => {
  const warnings = checks.filter((c) => !c.ok);
  if (!warnings.length) return null;
  return (
    <ul className="mt-auto flex flex-col gap-1.5 pb-4 pt-4">
      {warnings.map((c) => (
        <li key={c.text} className="flex gap-2 text-xs leading-snug text-body dark:text-bodydark">
          <span aria-hidden="true" className="mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-warning text-[10px] font-bold text-white">!</span>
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

/**
  One group of options in an accordion: a header naming the group and, while
  it's closed, a one-line summary of what's set, so every choice can be read
  at a glance and only one group's controls are on screen at a time.
*/
export const Group = ({ id, label, summary, open, onToggle, children }: {
  id: string;
  label: string;
  summary: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) => (
  <div className="border-b border-stroke last:border-b-0 dark:border-strokedark">
    <button
      type="button"
      aria-expanded={open}
      aria-controls={`export-group-${id}`}
      onClick={onToggle}
      className="group flex w-full items-center gap-3 py-3.5 text-left"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`${labelClass} ${open ? "text-primary dark:text-primary" : "group-hover:text-black dark:group-hover:text-white"}`}>{label}</span>
        {!open && <span className="truncate text-sm text-black dark:text-white">{summary}</span>}
      </span>
      <svg
        aria-hidden="true"
        width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        className={`shrink-0 text-body transition-transform duration-200 dark:text-bodydark ${open ? "rotate-180 text-primary" : ""}`}
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>
    {open && (
      <div id={`export-group-${id}`} className="flex flex-col gap-3 pb-5">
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
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <span className={labelClass}>{label}</span>
    {children}
  </div>
);

/** A panel's layout: options on the left, the preview on the right, actions along the bottom. */
export const PanelLayout = ({ options, preview, status, actions }: { options: ReactNode; preview: ReactNode; status: string; actions: ReactNode }) => (
  <>
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <div className="flex w-full shrink-0 flex-col border-b border-stroke px-6 py-2 dark:border-strokedark md:w-[300px] md:overflow-y-auto md:border-b-0 md:border-r">{options}</div>
      <div className="flex-1 bg-gray-2 p-3 dark:bg-boxdark-2 sm:p-6 md:min-h-0 md:overflow-auto">{preview}</div>
    </div>
    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-stroke px-6 py-4 dark:border-strokedark">
      <span role="status" className="mr-auto w-full text-sm text-body empty:hidden dark:text-bodydark sm:w-auto">{status}</span>
      {actions}
    </div>
  </>
);

/* The buttons of Sela's other dialogs (Clone, Share): grey with a stroke, and solid primary. */
export const secondaryButton = "shrink-0 whitespace-nowrap rounded border border-stroke bg-gray px-5 py-2.5 text-sm font-medium text-black transition hover:border-primary hover:text-primary disabled:opacity-50 dark:border-strokedark dark:bg-meta-4 dark:text-white";
export const primaryButton = "shrink-0 whitespace-nowrap rounded border border-primary bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:bg-opacity-90 disabled:opacity-50";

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

