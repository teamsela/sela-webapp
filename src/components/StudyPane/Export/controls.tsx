import type { ReactNode } from "react";

/* Shared pieces of the export window's panels. */

export const labelClass = "text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]";

export const Toggle = ({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex cursor-pointer items-start gap-2.5 py-1.5 text-sm text-black">
    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span className="flex flex-col">
      <span>{label}</span>
      {hint && <span className="text-xs text-[#64748B]">{hint}</span>}
    </span>
  </label>
);

export const Segmented = <T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) => (
  <div role="radiogroup" aria-label={label} className="flex rounded-md border border-stroke bg-gray-2 p-0.5">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        role="radio"
        aria-checked={value === o.value}
        onClick={() => onChange(o.value)}
        className={`flex-1 rounded px-2 py-1 text-xs font-medium transition-colors ${
          value === o.value ? "bg-white text-black shadow-sm" : "text-[#64748B] hover:text-black"
        }`}
      >
        {o.label}
      </button>
    ))}
  </div>
);

export const Checks = ({ checks }: { checks: { ok: boolean; text: string }[] }) => (
  <div className="flex flex-col gap-1">
    <span className={labelClass}>Checks</span>
    <ul className="flex flex-col gap-1">
      {checks.map((c) => (
        <li key={c.text} className="flex gap-1.5 text-xs leading-snug text-[#475569]">
          <span aria-hidden="true" className={c.ok ? "text-[#219653]" : "text-[#D97706]"}>{c.ok ? "✓" : "!"}</span>
          <span>{c.text}</span>
        </li>
      ))}
    </ul>
  </div>
);

/** A panel's layout: options on the left, the preview on the right, actions along the bottom. */
export const PanelLayout = ({ options, preview, status, actions }: { options: ReactNode; preview: ReactNode; status: string; actions: ReactNode }) => (
  <>
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <div className="flex w-full shrink-0 flex-col gap-4 border-b border-stroke p-5 md:w-[280px] md:overflow-y-auto md:border-b-0 md:border-r">{options}</div>
      <div className="flex-1 bg-gray-2 p-3 sm:p-5 md:min-h-0 md:overflow-auto">{preview}</div>
    </div>
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stroke px-5 py-3">
      <span role="status" className="mr-auto w-full text-xs text-[#64748B] empty:hidden sm:w-auto">{status}</span>
      {actions}
    </div>
  </>
);

export const secondaryButton = "shrink-0 whitespace-nowrap rounded-md border border-stroke px-4 py-2 text-sm font-medium text-black hover:bg-gray-2 disabled:opacity-50";
export const primaryButton = "shrink-0 whitespace-nowrap rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-opacity-90 disabled:opacity-50";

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

