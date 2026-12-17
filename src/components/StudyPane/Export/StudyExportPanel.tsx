import { useContext, useMemo, useState } from "react";

import { FormatContext } from "../index";
import type { StudyData, StudyMetadata } from "@/lib/data";
import { useUserPreferences } from "@/components/Settings/UserPreferencesProvider";
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { COLOUR_KIND_NAMES, DEFAULT_STUDY_EXPORT_OPTIONS, buildStudyView, type ColourInUse, type Shown, type StudyExportOptions } from "@/lib/export/study";
import { printHtml, studyToPrintHtml } from "@/lib/export/print";
import { PPTX_MIME, SLIDE_W, buildSlides, slidesToHtml, slidesToPptx } from "@/lib/export/slides";
import { Checks, PanelLayout, Segmented, Toggle, downloadBlob, fileStem, labelClass, primaryButton, secondaryButton } from "./controls";
import SlidePreview from "./SlidePreview";
import PrintPreview from "./PrintPreview";

/*
  Print / PDF and Slides: the study as it looks in Sela, with the chosen
  layers, colours, highlights, titles and notes, and a key naming the
  colours. Colour names are saved with the study so every export uses them.
*/

export type StudyPanelState = Omit<StudyExportOptions, "layerIds"> & {
  /** null until the user picks: the layer open in Sela. */
  layerIds: number[] | null;
  paper: "letter" | "a4";
  sideBySide: boolean;
  notesAt: "margin" | "below";
  per: "strophe" | "stanza";
  notes: "speaker" | "slide";
  slide: number;
};

export const DEFAULT_STUDY_PANEL_STATE: StudyPanelState = {
  ...DEFAULT_STUDY_EXPORT_OPTIONS,
  layerIds: null,
  paper: "letter",
  sideBySide: false,
  notesAt: "margin",
  per: "strophe",
  notes: "speaker",
  slide: 0,
};

const SHOW: { value: Shown; label: string }[] = [
  { value: "both", label: "Hebrew + gloss" },
  { value: "hebrew", label: "Hebrew" },
  { value: "gloss", label: "Gloss" },
];

const Swatch = ({ c }: { c: Pick<ColourInUse, "kind" | "hex"> }) =>
  c.kind === "text" ? (
    <span aria-hidden="true" className="w-7 shrink-0 text-center text-xs font-bold" style={{ color: c.hex }}>Aa</span>
  ) : c.kind === "border" || c.kind === "sborder" ? (
    <span aria-hidden="true" className="h-4 w-7 shrink-0 rounded-sm bg-white" style={{ border: `2px solid ${c.hex}` }} />
  ) : (
    <span aria-hidden="true" className="h-4 w-7 shrink-0 rounded-sm border border-bodydark2" style={{ background: c.hex }} />
  );

const StudyExportPanel = ({ study, output, state, setState, status, setStatus }: {
  study: StudyData;
  output: "print" | "slides";
  state: StudyPanelState;
  setState: (f: (s: StudyPanelState) => StudyPanelState) => void;
  status: string;
  setStatus: (s: string) => void;
}) => {
  const {
    ctxBibleData, ctxStudyMetadata, ctxSetStudyMetadata, ctxStudyNotes, ctxLayers, ctxActiveLayerId,
    ctxWordsColorMap, ctxStudyBook, ctxStudyId, ctxInViewMode,
  } = useContext(FormatContext);
  const { vocalization } = useUserPreferences();
  const set = <K extends keyof StudyPanelState>(k: K, v: StudyPanelState[K]) => setState((s) => ({ ...s, [k]: v, ...(k === "per" ? { slide: 0 } : {}) }));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const layerIds = useMemo(() => state.layerIds ?? [ctxActiveLayerId], [state.layerIds, ctxActiveLayerId]);
  const book = ctxStudyBook.charAt(0).toUpperCase() + ctxStudyBook.slice(1);
  const passage = `${book} ${study.passage}`;
  const title = study.name || passage;

  // Names as typed so far, over the saved ones, so the preview follows the typing.
  const metadata: StudyMetadata = useMemo(() => {
    const labels = { ...(ctxStudyMetadata.colorLabels ?? {}) };
    Object.entries(drafts).forEach(([id, value]) => {
      const [scope, key] = id.split("/");
      labels[scope] = { ...(labels[scope] ?? {}), [key]: value };
    });
    return { ...ctxStudyMetadata, colorLabels: labels };
  }, [ctxStudyMetadata, drafts]);

  const view = useMemo(
    () =>
      buildStudyView({
        bibleData: ctxBibleData, metadata, notes: ctxStudyNotes, layers: ctxLayers, activeLayerId: ctxActiveLayerId,
        highlights: ctxWordsColorMap, book: ctxStudyBook, passage, vocalization,
        options: { ...state, layerIds: ctxLayers.map((l) => l.id).filter((id) => layerIds.includes(id)) },
      }),
    [ctxBibleData, metadata, ctxStudyNotes, ctxLayers, ctxActiveLayerId, ctxWordsColorMap, ctxStudyBook, passage, vocalization, state, layerIds]
  );

  const html = useMemo(
    () =>
      output === "print"
        ? studyToPrintHtml(view, {
            paper: state.paper, sideBySide: state.sideBySide, notesAt: state.notesAt, show: state.show, title,
            hebrewFontUrl: typeof window !== "undefined" ? `${window.location.origin}/fonts/SBL_BLit.ttf` : undefined,
          })
        : "",
    [output, view, state.paper, state.sideBySide, state.notesAt, state.show, title]
  );
  const landscape = state.sideBySide && view.layers.length > 1;
  const pageWidthIn = state.paper === "a4" ? (landscape ? 11.69 : 8.27) : landscape ? 11 : 8.5;
  const slides = useMemo(
    () => (output === "slides" ? buildSlides(view, { per: state.per, notes: state.notes, show: state.show, title }) : []),
    [output, view, state.per, state.notes, state.show, title]
  );
  const slideIndex = Math.min(state.slide, Math.max(0, slides.length - 1));

  const saveName = (c: ColourInUse) => {
    const id = `${c.scope}/${c.key}`;
    if (!(id in drafts)) return;
    const value = drafts[id].trim();
    const labels = { ...(ctxStudyMetadata.colorLabels ?? {}) };
    const scoped = { ...(labels[c.scope] ?? {}) };
    if (value) scoped[c.key] = value;
    else delete scoped[c.key];
    labels[c.scope] = scoped;
    const next = { ...ctxStudyMetadata, colorLabels: labels };
    ctxSetStudyMetadata(next);
    if (!ctxInViewMode) updateMetadataInDb(ctxStudyId, next);
    setDrafts(({ [id]: _, ...rest }) => rest);
  };

  const toggleLayer = (id: number) =>
    setState((s) => {
      const cur = s.layerIds ?? [ctxActiveLayerId];
      return { ...s, slide: 0, layerIds: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
    });

  // The colours to name, grouped by layer, then Smart Highlights.
  const groups = useMemo(() => {
    const byScope = new Map<string, ColourInUse[]>();
    view.colours.forEach((c) => byScope.set(c.scope, [...(byScope.get(c.scope) ?? []), c]));
    const name = (scope: string) => (scope === "highlights" ? "Smart Highlights" : ctxLayers.find((l) => String(l.id) === scope)?.name ?? "Layer");
    return [...byScope.entries()].sort(([a], [b]) => (a === "highlights" ? 1 : b === "highlights" ? -1 : 0)).map(([scope, colours]) => ({ scope, name: name(scope), colours }));
  }, [view.colours, ctxLayers]);
  const labelOf = (c: ColourInUse) => drafts[`${c.scope}/${c.key}`] ?? metadata.colorLabels?.[c.scope]?.[c.key] ?? "";
  const unnamed = view.colours.filter((c) => !labelOf(c).trim()).length;

  const checks: { ok: boolean; text: string }[] = [];
  if (!view.layers.length) checks.push({ ok: false, text: "Choose at least one layer" });
  if (state.colourKey && (state.colours || state.highlights) && unnamed)
    checks.push({ ok: false, text: `${unnamed} ${unnamed === 1 ? "colour has" : "colours have"} no name and ${unnamed === 1 ? "stays" : "stay"} out of the key` });
  if (output === "print") {
    if (state.colours || state.highlights) checks.push({ ok: false, text: "On a black-and-white printer, colours print as greys" });
    checks.push({ ok: true, text: "Hebrew stays text in the PDF (SBL BibLit, the font Sela shows)" });
    checks.push({ ok: true, text: "Choose “Save as PDF” in the print window for a PDF" });
  } else {
    const small = slides.filter((s) => s.scale !== undefined && s.scale < 0.55);
    if (small.length) checks.push({ ok: false, text: `${small.map((s) => s.label).join(", ")}: long, so the words are shrunk to fit` });
    const continued = new Set(slides.filter((s) => / \(\d+ of \d+\)$/.test(s.label)).map((s) => s.label.replace(/ \(\d+ of \d+\)$/, "")));
    if (continued.size) checks.push({ ok: true, text: `Long ${continued.size === 1 ? "strophe goes" : "strophes go"} on over more than one slide, so the words stay readable` });
    checks.push({ ok: true, text: "Hebrew is editable text on every slide" });
    checks.push({ ok: true, text: "“Slides as PDF” opens the print window: choose “Save as PDF” for a copy that looks the same in any viewer (without speaker notes)" });
    checks.push({ ok: false, text: "PowerPoint shows the Hebrew in SBL Hebrew if it is installed, otherwise in a substitute font" });
  }

  const print = async () => {
    setBusy(true);
    await printHtml(html);
    setBusy(false);
  };
  const printSlides = async () => {
    setBusy(true);
    await printHtml(slidesToHtml(slides, title, `${window.location.origin}/fonts/SBL_BLit.ttf`));
    setBusy(false);
  };
  const downloadPptx = async () => {
    setBusy(true);
    try {
      const blob = (await slidesToPptx(slides, title)) as Blob;
      downloadBlob(new Blob([blob], { type: PPTX_MIME }), `${fileStem(title)}.pptx`);
      setStatus("Downloaded.");
    } catch {
      setStatus("Couldn't make the slides. Please try again.");
    }
    setBusy(false);
  };

  const options = (
    <>
      <div className="flex flex-col">
        <span className={labelClass}>Layers</span>
        {ctxLayers.map((l) => (
          <label key={l.id} className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm font-medium text-black dark:text-white">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={layerIds.includes(l.id)} onChange={() => toggleLayer(l.id)} />
            <span aria-hidden="true" className="h-3 w-3 rounded-full" style={{ background: l.fill }} />
            <span>{l.name}</span>
          </label>
        ))}
        {output === "print" && view.layers.length > 1 && (
          <Toggle label="Side by side" hint="On a landscape page" checked={state.sideBySide} onChange={(v) => set("sideBySide", v)} />
        )}
      </div>
      <div className="flex flex-col">
        <span className={labelClass}>Include</span>
        <Toggle label="Stanza and strophe titles" checked={state.titles} onChange={(v) => set("titles", v)} />
        <Toggle label="Colours" checked={state.colours} onChange={(v) => set("colours", v)} />
        <Toggle label="Motif and syntax highlights" hint="The Smart Highlights shown now" checked={state.highlights} onChange={(v) => set("highlights", v)} />
        <Toggle label="Strophe notes" checked={state.stropheNotes} onChange={(v) => set("stropheNotes", v)} />
        <Toggle label="Layer notes" checked={state.layerNotes} onChange={(v) => set("layerNotes", v)} />
      </div>
      {(state.colours || state.highlights) && (
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Colour key</span>
          <Toggle label="Name the colours in a key" checked={state.colourKey} onChange={(v) => set("colourKey", v)} />
          {state.colourKey && (
            <>
              {groups.map((g) => (
                <div key={g.scope} className="flex flex-col gap-1.5">
                  {groups.length > 1 && <span className="pt-1 text-xs font-semibold text-black dark:text-white">{g.name}</span>}
                  {g.colours.map((c) => (
                    <div key={c.key} className="flex items-center gap-2">
                      <Swatch c={c} />
                      <input
                        type="text"
                        value={labelOf(c)}
                        placeholder={`${COLOUR_KIND_NAMES[c.kind]} colour`}
                        aria-label={`Name for the ${COLOUR_KIND_NAMES[c.kind].toLowerCase()} colour ${c.hex} (${g.name})`}
                        readOnly={ctxInViewMode}
                        onChange={(e) => setDrafts((d) => ({ ...d, [`${c.scope}/${c.key}`]: e.target.value }))}
                        onBlur={() => saveName(c)}
                        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                        className="h-9 min-w-0 flex-1 rounded border border-stroke bg-transparent px-3 text-sm text-black outline-none transition focus:border-primary dark:border-form-strokedark dark:bg-form-input dark:text-white"
                      />
                    </div>
                  ))}
                </div>
              ))}
              {!groups.length && <span className="text-xs text-body dark:text-bodydark">No colours in the chosen layers yet.</span>}
              <span className="text-xs leading-snug text-body dark:text-bodydark">
                {ctxInViewMode ? "Only the study's owner can name colours." : "Names are saved with the study, so every export uses them. Unnamed colours stay out of the key."}
              </span>
            </>
          )}
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <span className={labelClass}>Words</span>
        <Segmented label="Words" value={state.show} onChange={(v) => set("show", v)} options={SHOW} />
      </div>
      {output === "print" ? (
        <>
          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Paper</span>
            <Segmented label="Paper" value={state.paper} onChange={(v) => set("paper", v)} options={[{ value: "letter", label: "Letter" }, { value: "a4", label: "A4" }]} />
          </div>
          {state.stropheNotes && (
            <div className="flex flex-col gap-1.5">
              <span className={labelClass}>Strophe notes</span>
              <Segmented label="Strophe notes" value={state.notesAt} onChange={(v) => set("notesAt", v)} options={[{ value: "margin", label: "In the margin" }, { value: "below", label: "Below" }]} />
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>One slide per</span>
            <Segmented label="One slide per" value={state.per} onChange={(v) => set("per", v)} options={[{ value: "strophe", label: "Strophe" }, { value: "stanza", label: "Stanza" }]} />
          </div>
          {state.stropheNotes && (
            <div className="flex flex-col gap-1.5">
              <span className={labelClass}>Strophe notes</span>
              <Segmented label="Strophe notes" value={state.notes} onChange={(v) => set("notes", v)} options={[{ value: "speaker", label: "Speaker notes" }, { value: "slide", label: "On the slide" }]} />
            </div>
          )}
        </>
      )}
      <Checks checks={checks} />
    </>
  );

  const preview =
    output === "print" ? (
      <PrintPreview html={html} pageWidthIn={pageWidthIn} />
    ) : (
      <SlidePreview slides={slides} index={slideIndex} onPick={(i) => set("slide", i)} width={SLIDE_W} />
    );

  return (
    <PanelLayout
      status={status}
      options={options}
      preview={preview}
      actions={
        output === "print" ? (
          <button type="button" onClick={print} disabled={busy || !view.layers.length} className={primaryButton}>
            Print or save as PDF
          </button>
        ) : (
          <>
            <button type="button" onClick={printSlides} disabled={busy || !view.layers.length} className={secondaryButton} title="One slide a page; looks the same in every viewer">
              Slides as PDF
            </button>
            <button type="button" onClick={downloadPptx} disabled={busy || !view.layers.length} className={primaryButton}>
              {busy ? "Making slides…" : "Download .pptx"}
            </button>
          </>
        )
      }
    />
  );
};

export default StudyExportPanel;
