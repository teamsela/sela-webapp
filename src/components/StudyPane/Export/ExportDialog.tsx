'use client';

import { useContext, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import { FormatContext } from "../index";
import { readStropheNoteTitle } from "@/lib/counter";
import { DEFAULT_EXPORT_OPTIONS, buildExportModel, type ExportModel, type ExportOptions } from "@/lib/export/model";
import { DOCX_MIME, modelToDocx } from "@/lib/export/docx";
import { copyModel, modelToHtml } from "@/lib/export/clipboard";

/*
  Export the study as a table for a paper: the active layer's stanzas,
  strophes and lines, with references, Hebrew and (optionally) glosses.
  "Copy for Word" pastes as a real table into Word, Google Docs or Pages;
  "Download .docx" gives a Word file with named styles.
*/

const labelClass = "text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]";

const Toggle = ({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex cursor-pointer items-start gap-2.5 py-1.5 text-sm text-black">
    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span className="flex flex-col">
      <span>{label}</span>
      {hint && <span className="text-xs text-[#64748B]">{hint}</span>}
    </span>
  </label>
);

const Segmented = <T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) => (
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

/** The table as it will come out: the same HTML "Copy for Word" puts on the clipboard. */
const Preview = ({ model }: { model: ExportModel }) => (
  // modelToHtml escapes all text it writes.
  <div className="text-black" dangerouslySetInnerHTML={{ __html: modelToHtml(model) }} />
);

/** The style choices: a journal's reference style and plain table, or a styled handout. */
type Preset = "sbl" | "sage" | "handout";
const presetOf = (o: ExportOptions): Preset => (o.look === "handout" ? "handout" : o.style);
const applyPreset = (o: ExportOptions, p: Preset): ExportOptions =>
  p === "handout" ? { ...o, look: "handout", style: "sbl", credit: true } : { ...o, look: "journal", style: p, credit: false };

/** A file name from the passage reference: "Ps 1-1-6 structure.docx". */
export const exportFileName = (passageRef: string) =>
  `${passageRef.replace(/[:.]/g, "-").replace(/[–]/g, "-").replace(/[^\w\- ]+/g, "").replace(/\s+/g, " ").trim() || "Sela export"} structure.docx`;

const ExportDialog = ({ onClose }: { onClose: () => void }) => {
  const { ctxPassageProps, ctxStudyNotes, ctxActiveLayerId, ctxLayers, ctxStudyBook, ctxWordsColorMap, ctxStudyMetadata } = useContext(FormatContext);
  const [options, setOptions] = useState<ExportOptions>(DEFAULT_EXPORT_OPTIONS);
  const [status, setStatus] = useState<string>("");
  const set = <K extends keyof ExportOptions>(k: K, v: ExportOptions[K]) => setOptions((o) => ({ ...o, [k]: v }));

  const layerName = ctxLayers.length > 1 ? ctxLayers.find((l) => l.id === ctxActiveLayerId)?.name : undefined;

  const model = useMemo(
    () =>
      buildExportModel({
        passage: ctxPassageProps,
        book: ctxStudyBook,
        layerName,
        stropheTitle: (id) => readStropheNoteTitle(ctxStudyNotes, ctxActiveLayerId, id),
        // As the word blocks show them: highlights first, then the word's own colours.
        wordColor: (id) => ctxWordsColorMap.get(id) ?? ctxStudyMetadata.words[id]?.color,
        options,
      }),
    [ctxPassageProps, ctxStudyBook, layerName, ctxStudyNotes, ctxActiveLayerId, ctxWordsColorMap, ctxStudyMetadata, options]
  );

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

  const copy = async () => {
    try {
      await copyModel(model);
      setStatus("Copied. Paste into Word, Google Docs or Pages.");
    } catch {
      setStatus("Couldn't copy. Try Download .docx instead.");
    }
  };

  const download = () => {
    const blob = new Blob([modelToDocx(model) as Uint8Array<ArrayBuffer>], { type: DOCX_MIME });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = exportFileName(model.passageRef);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("Downloaded.");
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="export-title" className="flex max-h-[90vh] w-full max-w-[980px] flex-col overflow-hidden rounded-[10px] border border-stroke bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-stroke px-5 py-3.5">
          <div>
            <h2 id="export-title" className="text-base font-semibold text-black">Export as a table</h2>
            <p className="text-xs text-[#64748B]">For a paper or handout: a real table you can paste into Word or Google Docs.</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded p-1 text-[#64748B] hover:bg-gray-2 hover:text-black">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
          <div className="flex w-full shrink-0 flex-col gap-4 border-b border-stroke p-5 md:w-[280px] md:overflow-y-auto md:border-b-0 md:border-r">
            <div className="flex flex-col gap-1.5">
              <span className={labelClass}>Style</span>
              <Segmented
                label="Style"
                value={presetOf(options)}
                onChange={(v) => setOptions((o) => applyPreset(o, v))}
                options={[{ value: "sbl", label: "SBL" }, { value: "sage", label: "Sage" }, { value: "handout", label: "Handout" }]}
              />
              <span className="text-xs text-[#64748B]">
                {options.look === "handout"
                  ? "Shaded headings and ruled cells, with your colours if you like. References as Ps 1:1."
                  : `A plain table for a journal or book to restyle. References as ${options.style === "sage" ? "Ps. 1.1 (JSOT)" : "Ps 1:1 (JBL, CBQ, BBR…)"}.`}
              </span>
            </div>
            <div className="flex flex-col">
              <span className={labelClass}>Hebrew</span>
              <Toggle label="Vowel points" hint="Most journals print Hebrew unpointed" checked={options.pointed} onChange={(v) => set("pointed", v)} />
            </div>
            <div className="flex flex-col">
              <span className={labelClass}>Gloss</span>
              <Toggle label="English gloss column" hint="Discovery Bible, with your edits. A credit line is added." checked={options.gloss} onChange={(v) => set("gloss", v)} />
            </div>
            {options.look === "handout" && (
              <div className="flex flex-col gap-1.5">
                <span className={labelClass}>Colours</span>
                <Segmented label="Colours" value={options.colours} onChange={(v) => set("colours", v)} options={[{ value: "off", label: "Off" }, { value: "strophes", label: "Strophes" }, { value: "all", label: "+ Words" }]} />
                {options.colours === "all" && (
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-[#64748B]">Word borders as</span>
                    <Segmented label="Word borders" value={options.wordBorders} onChange={(v) => set("wordBorders", v)} options={[{ value: "box", label: "Boxes" }, { value: "underline", label: "Underlines" }]} />
                  </div>
                )}
              </div>
            )}
            <div className="flex flex-col">
              <span className={labelClass}>Headings</span>
              <Toggle label="Stanza titles" checked={options.stanzaTitles} onChange={(v) => set("stanzaTitles", v)} />
              {options.stanzaTitles && (
                <div className="mb-1 ml-6.5">
                  <Segmented label="Untitled stanzas" value={options.untitledStanzas} onChange={(v) => set("untitledStanzas", v)} options={[{ value: "numbered", label: "Number untitled" }, { value: "none", label: "Skip untitled" }]} />
                </div>
              )}
              <Toggle label="Strophe titles" checked={options.stropheTitles} onChange={(v) => set("stropheTitles", v)} />
            </div>
            <div className="flex flex-col">
              <span className={labelClass}>Notes</span>
              <Toggle label="“Made with Sela.” under the table" hint={options.look === "journal" ? "Usually left out of a submission" : undefined} checked={options.credit} onChange={(v) => set("credit", v)} />
            </div>
            {layerName && (
              <p className="text-xs text-[#64748B]">
                Exporting the <b className="text-black">{layerName}</b> layer. Switch layers to export another.
              </p>
            )}
            <div className="flex flex-col gap-1">
              <span className={labelClass}>Checks</span>
              <ul className="flex flex-col gap-1">
                {model.checks.map((c) => (
                  <li key={c.text} className="flex gap-1.5 text-xs leading-snug text-[#475569]">
                    <span aria-hidden="true" className={c.ok ? "text-[#219653]" : "text-[#D97706]"}>{c.ok ? "✓" : "!"}</span>
                    <span>{c.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex-1 bg-gray-2 p-3 sm:p-5 md:min-h-0 md:overflow-auto">
            <div className="mx-auto max-w-[640px] overflow-x-auto rounded border border-stroke bg-white p-4 sm:p-6">
              <Preview model={model} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stroke px-5 py-3">
          <span role="status" className="mr-auto w-full text-xs text-[#64748B] empty:hidden sm:w-auto">{status}</span>
          <button type="button" onClick={copy} className="shrink-0 whitespace-nowrap rounded-md border border-stroke px-4 py-2 text-sm font-medium text-black hover:bg-gray-2">
            Copy for Word
          </button>
          <button type="button" onClick={download} className="shrink-0 whitespace-nowrap rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-opacity-90">
            Download .docx
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ExportDialog;
