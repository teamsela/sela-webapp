import { useContext, useMemo, useState } from "react";

import { FormatContext } from "../index";
import type { StudyData } from "@/lib/data";
import { useUserPreferences } from "@/components/Settings/UserPreferencesProvider";
import { DEFAULT_STUDY_EXPORT_OPTIONS, buildStudyView, type Shown, type StudyExportOptions } from "@/lib/export/study";
import { printHtml, studyToPrintHtml } from "@/lib/export/print";
import { PPTX_MIME, SLIDE_W, buildSlides, slidesToHtml, slidesToPptx } from "@/lib/export/slides";
import { Checks, Group, LETTER_STYLES, PanelLayout, Section, Segmented, Toggle, downloadBlob, fileStem, primaryButton, secondaryButton, summaryOf, useAccordion } from "./controls";
import SlidePreview from "./SlidePreview";
import PrintPreview from "./PrintPreview";
import LayerPicker, { useContentSummary, type Exclude } from "./LayerPicker";
import ColourNames, { withDrafts, type Drafts } from "./ColourNames";

/*
  Print / PDF and Slides: the study as it looks in Sela, with the chosen
  layers and strophes, colours (or letters for them), highlights, titles and
  notes, and a key naming the colours. Colour names are saved with the study
  so every export uses them.
*/

export type StudyPanelState = Omit<StudyExportOptions, "layerIds" | "exclude"> & {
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

const StudyExportPanel = ({ study, output, state, setState, status, setStatus, exclude, setExclude }: {
  study: StudyData;
  output: "print" | "slides";
  state: StudyPanelState;
  setState: (f: (s: StudyPanelState) => StudyPanelState) => void;
  status: string;
  setStatus: (s: string) => void;
  exclude: Exclude;
  setExclude: (f: (e: Exclude) => Exclude) => void;
}) => {
  const {
    ctxBibleData, ctxStudyMetadata, ctxStudyNotes, ctxLayers, ctxActiveLayerId,
    ctxWordsColorMap, ctxStudyBook,
  } = useContext(FormatContext);
  const { vocalization } = useUserPreferences();
  const set = <K extends keyof StudyPanelState>(k: K, v: StudyPanelState[K]) => setState((s) => ({ ...s, [k]: v, ...(k === "per" ? { slide: 0 } : {}) }));
  const [drafts, setDrafts] = useState<Drafts>({});
  const [busy, setBusy] = useState(false);
  const group = useAccordion("content");

  const layerIds = useMemo(() => state.layerIds ?? [ctxActiveLayerId], [state.layerIds, ctxActiveLayerId]);
  const book = ctxStudyBook.charAt(0).toUpperCase() + ctxStudyBook.slice(1);
  const passage = `${book} ${study.passage}`;
  const title = study.name || passage;

  // Names as typed so far, over the saved ones, so the preview follows the typing.
  const metadata = useMemo(() => withDrafts(ctxStudyMetadata, drafts), [ctxStudyMetadata, drafts]);

  const view = useMemo(
    () =>
      buildStudyView({
        bibleData: ctxBibleData, metadata, notes: ctxStudyNotes, layers: ctxLayers, activeLayerId: ctxActiveLayerId,
        highlights: ctxWordsColorMap, book: ctxStudyBook, passage, vocalization,
        options: { ...state, exclude, layerIds: ctxLayers.map((l) => l.id).filter((id) => layerIds.includes(id)) },
      }),
    [ctxBibleData, metadata, ctxStudyNotes, ctxLayers, ctxActiveLayerId, ctxWordsColorMap, ctxStudyBook, passage, vocalization, state, layerIds, exclude]
  );

  const html = useMemo(
    () =>
      output === "print"
        ? studyToPrintHtml(view, {
            paper: state.paper, sideBySide: state.sideBySide, notesAt: state.notesAt, show: state.show, title, letterStyle: state.letterStyle,
            hebrewFontUrl: typeof window !== "undefined" ? `${window.location.origin}/fonts/SBL_BLit.ttf` : undefined,
          })
        : "",
    [output, view, state.paper, state.sideBySide, state.notesAt, state.show, state.letterStyle, title]
  );
  const landscape = state.sideBySide && view.layers.length > 1;
  const pageWidthIn = state.paper === "a4" ? (landscape ? 11.69 : 8.27) : landscape ? 11 : 8.5;
  const slides = useMemo(
    () => (output === "slides" ? buildSlides(view, { per: state.per, notes: state.notes, show: state.show, title, letterStyle: state.letterStyle }) : []),
    [output, view, state.per, state.notes, state.show, state.letterStyle, title]
  );
  const slideIndex = Math.min(state.slide, Math.max(0, slides.length - 1));

  const toggleLayer = (id: number) =>
    setState((s) => {
      const cur = s.layerIds ?? [ctxActiveLayerId];
      return { ...s, slide: 0, layerIds: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
    });

  const letters = state.marks === "letters";
  const contentSummary = useContentSummary(layerIds, exclude);
  const coloured = state.colours || state.highlights;
  // The colours to name, with their letters when colours are letters.
  const toName = view.colours.map((c) => ({ ...c, letter: view.letters[`${c.scope}/${c.key}`] }));
  if (letters) toName.sort((a, b) => (a.letter ?? "").length - (b.letter ?? "").length || (a.letter ?? "").localeCompare(b.letter ?? ""));
  const unnamed = view.colours.filter((c) => !(metadata.colorLabels?.[c.scope]?.[c.key] ?? "").trim()).length;

  const checks: { ok: boolean; text: string }[] = [];
  if (!view.layers.length) checks.push({ ok: false, text: "Choose a layer" });
  if (coloured && (letters || state.colourKey) && unnamed)
    checks.push({ ok: false, text: letters ? `${unnamed} unnamed ${unnamed === 1 ? "letter is" : "letters are"} left out of the key` : `${unnamed} unnamed ${unnamed === 1 ? "colour stays" : "colours stay"} out of the key` });
  if (output === "slides") {
    const small = slides.filter((s) => s.scale !== undefined && s.scale < 0.55);
    if (small.length) checks.push({ ok: false, text: `Shrunk to fit: ${small.map((s) => s.label).join(", ")}` });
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
      <Group {...group("content")} icon="content" label="Content" summary={contentSummary}>
        <LayerPicker multiple selected={layerIds} onToggle={toggleLayer} exclude={exclude} setExclude={setExclude} />
      </Group>
      <Group
        {...group("show")}
        icon="show"
        label="Show"
        summary={summaryOf(
          SHOW.find((o) => o.value === state.show)?.label,
          state.titles && "Titles",
          (state.stropheNotes || state.layerNotes) && "Notes"
        )}
      >
        <Segmented label="Words" value={state.show} onChange={(v) => set("show", v)} options={SHOW} />
        <div className="flex flex-col">
          <Toggle label="Titles" checked={state.titles} onChange={(v) => set("titles", v)} />
          <Toggle label="Strophe notes" checked={state.stropheNotes} onChange={(v) => set("stropheNotes", v)} />
          <Toggle label="Layer notes" checked={state.layerNotes} onChange={(v) => set("layerNotes", v)} />
        </div>
      </Group>
      <Group
        {...group("colours")}
        icon="colours"
        label="Colours"
        summary={
          coloured
            ? summaryOf(
                state.colours && state.highlights ? "Colours and highlights" : state.colours ? "Colours" : "Highlights",
                letters ? "as letters" : state.colourKey ? "with key" : "no key"
              )
            : "Off"
        }
      >
        <div className="flex flex-col">
          <Toggle label="Colours" checked={state.colours} onChange={(v) => set("colours", v)} />
          <Toggle label="Motif & syntax highlights" checked={state.highlights} onChange={(v) => set("highlights", v)} />
        </div>
        {coloured && (
          <>
            <Section label="Show as">
              <Segmented label="Show colours as" value={state.marks} onChange={(v) => set("marks", v)} options={[{ value: "colour", label: "Colour" }, { value: "letters", label: "Letters" }]} />
              {letters && <Segmented label="Letters" value={state.letterStyle} onChange={(v) => set("letterStyle", v)} options={LETTER_STYLES} />}
            </Section>
            <Section label="Key">
              {!letters && <Toggle label="Show a key" checked={state.colourKey} onChange={(v) => set("colourKey", v)} />}
              {(letters || state.colourKey) && (
                <>
                  <ColourNames colours={toName} drafts={drafts} setDrafts={setDrafts} />
                  <span className="text-xs text-body dark:text-bodydark">Only named colours go in the key.</span>
                </>
              )}
            </Section>
          </>
        )}
      </Group>
      <Group
        {...group("layout")}
        icon="layout"
        label="Layout"
        summary={
          output === "print"
            ? summaryOf(state.paper === "a4" ? "A4" : "Letter", view.layers.length > 1 && state.sideBySide && "Side by side", state.stropheNotes && (state.notesAt === "margin" ? "Notes in margin" : "Notes below"))
            : summaryOf(state.per === "strophe" ? "A slide per strophe" : "A slide per stanza", state.stropheNotes && (state.notes === "speaker" ? "Speaker notes" : "Notes on slide"))
        }
      >
        {output === "print" ? (
          <>
            <Section label="Paper">
              <Segmented label="Paper" value={state.paper} onChange={(v) => set("paper", v)} options={[{ value: "letter", label: "Letter" }, { value: "a4", label: "A4" }]} />
            </Section>
            {view.layers.length > 1 && <Toggle label="Layers side by side (landscape)" checked={state.sideBySide} onChange={(v) => set("sideBySide", v)} />}
            {state.stropheNotes && (
              <Section label="Strophe notes">
                <Segmented label="Strophe notes" value={state.notesAt} onChange={(v) => set("notesAt", v)} options={[{ value: "margin", label: "Margin" }, { value: "below", label: "Below" }]} />
              </Section>
            )}
          </>
        ) : (
          <>
            <Section label="A slide per">
              <Segmented label="A slide per" value={state.per} onChange={(v) => set("per", v)} options={[{ value: "strophe", label: "Strophe" }, { value: "stanza", label: "Stanza" }]} />
            </Section>
            {state.stropheNotes && (
              <Section label="Strophe notes">
                <Segmented label="Strophe notes" value={state.notes} onChange={(v) => set("notes", v)} options={[{ value: "speaker", label: "Speaker notes" }, { value: "slide", label: "On the slide" }]} />
              </Section>
            )}
          </>
        )}
      </Group>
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
          <button type="button" onClick={print} disabled={busy || !view.layers.length} className={primaryButton} title="Choose “Save as PDF” in the print window for a PDF">
            Print or save as PDF
          </button>
        ) : (
          <>
            <button type="button" onClick={printSlides} disabled={busy || !view.layers.length} className={secondaryButton} title="One slide a page, the same in every viewer (choose “Save as PDF”)">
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
