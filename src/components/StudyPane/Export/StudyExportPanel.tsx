import { hasLabels } from "@/lib/labels";
import { useContext, useEffect, useMemo, useState } from "react";

import { FormatContext } from "../index";
import type { StudyData } from "@/lib/data";
import { useUserPreferences } from "@/components/Settings/UserPreferencesProvider";
import { BoxDisplayStyle } from "@/lib/types";
import { DEFAULT_STUDY_EXPORT_OPTIONS, buildStudyView, type StudyExportOptions } from "@/lib/export/study";
import { printHtml, studyToPrintHtml } from "@/lib/export/print";
import { HEBREW_FONTS, PPTX_MIME, SBL_HEBREW_URL, SLIDE_W, buildSlides, slidesToHtml, slidesToPptx, type HebrewFont } from "@/lib/export/slides";
import { Checks, Group, PanelLayout, Section, Segmented, Toggle, downloadBlob, fileStem, primaryButton, secondaryButton, summaryOf, useAccordion } from "./controls";
import { ColoursGroup, LayoutGroup, ShowGroup } from "./OptionGroups";
import SlidePreview from "./SlidePreview";
import PrintPreview from "./PrintPreview";
import { LabelLayer } from "./LabelPicker";
import LayerPicker, { useContentSummary, type Exclude } from "./LayerPicker";
import ColourNames, { withDrafts, type Drafts } from "./ColourNames";

/*
  Print / PDF and Slides: the study as it looks in Sela, with the chosen
  layers and strophes, colours (or letters for them), highlights, titles and
  notes, and a key naming the colours. Colour names are saved with the study
  so every export uses them.
*/

export type StudyPanelState = Omit<StudyExportOptions, "layerIds" | "exclude" | "uniform"> & {
  /** null until the user picks: the layer open in Sela. */
  layerIds: number[] | null;
  /** Vowel points (as Sela shows them) or consonants only. */
  pointed: boolean;
  /** Uniform boxes and indents; null until the user picks: as the study is shown in Sela. */
  uniform: boolean | null;
  /** "Prepared with Sela." */
  credit: boolean;
  paper: "letter" | "a4";
  sideBySide: boolean;
  notesAt: "margin" | "below";
  per: "strophe" | "stanza";
  notes: "speaker" | "slide";
  /** The slides' Hebrew font: SBL Hebrew (Keynote, PowerPoint) or Noto Serif Hebrew (Google Slides). */
  hebrewFont: HebrewFont;
  slide: number;
};

export const DEFAULT_STUDY_PANEL_STATE: StudyPanelState = {
  ...DEFAULT_STUDY_EXPORT_OPTIONS,
  layerIds: null,
  pointed: true,
  uniform: null,
  credit: true,
  paper: "letter",
  sideBySide: false,
  notesAt: "margin",
  per: "strophe",
  notes: "speaker",
  hebrewFont: "sbl",
  slide: 0,
};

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
    ctxWordsColorMap, ctxStudyBook, ctxBoxDisplayConfig, ctxInViewMode,
  } = useContext(FormatContext);
  const uniform = state.uniform ?? ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes;
  // The colour being named, lit up in the preview.
  const [spot, setSpot] = useState<string | null>(null);
  const { vocalization: preferred } = useUserPreferences();
  const vocalization = state.pointed ? (preferred === "consonants" ? "full" : preferred) : "consonants";
  const set = <K extends keyof StudyPanelState>(k: K, v: StudyPanelState[K]) => setState((s) => ({ ...s, [k]: v, ...(k === "per" ? { slide: 0 } : {}) }));
  const [drafts, setDrafts] = useState<Drafts>({});
  const [busy, setBusy] = useState(false);
  const group = useAccordion("layers");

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
        // The key holds every named colour (no switch: naming a colour is what puts it in the key).
        options: { ...state, colourKey: true, uniform, exclude, layerIds: ctxLayers.map((l) => l.id).filter((id) => layerIds.includes(id)) },
      }),
    [ctxBibleData, metadata, ctxStudyNotes, ctxLayers, ctxActiveLayerId, ctxWordsColorMap, ctxStudyBook, passage, vocalization, state, uniform, layerIds, exclude]
  );

  const html = useMemo(
    () =>
      output === "print"
        ? studyToPrintHtml(view, {
            paper: state.paper, sideBySide: state.sideBySide, notesAt: state.notesAt, show: state.show, title, letterStyle: state.letterStyle,
            uniform, credit: state.credit,
            hebrewFontUrl: typeof window !== "undefined" ? `${window.location.origin}/fonts/SBL_BLit.ttf` : undefined,
          })
        : "",
    [output, view, state.paper, state.sideBySide, state.notesAt, state.show, state.letterStyle, uniform, state.credit, title]
  );
  const landscape = state.sideBySide && view.layers.length > 1;
  const pageWidthIn = state.paper === "a4" ? (landscape ? 11.69 : 8.27) : landscape ? 11 : 8.5;
  const slides = useMemo(
    () => (output === "slides" ? buildSlides(view, { per: state.per, notes: state.notes, show: state.show, title, letterStyle: state.letterStyle, uniform, credit: state.credit }) : []),
    [output, view, state.per, state.notes, state.show, state.letterStyle, uniform, state.credit, title]
  );
  const slideIndex = Math.min(state.slide, Math.max(0, slides.length - 1));
  // Naming a colour: show a slide it marks, if this one has none.
  useEffect(() => {
    if (!spot || output !== "slides") return;
    const has = (i: number) => slides[i]?.shapes.some((sh) => (sh.type === "box" || sh.type === "word") && sh.marks?.includes(spot));
    if (has(slideIndex)) return;
    const i = slides.findIndex((_, k) => has(k));
    if (i >= 0) setState((s) => ({ ...s, slide: i }));
  }, [spot, output, slides, slideIndex, setState]);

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
  if (coloured && unnamed)
    checks.push({ ok: false, text: `${unnamed} ${unnamed === 1 ? "colour has" : "colours have"} no name, so ${unnamed === 1 ? "it stays" : "they stay"} out of the key` });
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
    await printHtml(slidesToHtml(slides, title, window.location.origin, state.hebrewFont));
    setBusy(false);
  };
  const downloadPptx = async () => {
    setBusy(true);
    try {
      const blob = (await slidesToPptx(slides, title, "blob", state.hebrewFont)) as Blob;
      downloadBlob(new Blob([blob], { type: PPTX_MIME }), `${fileStem(title)}.pptx`);
      setStatus("Downloaded.");
    } catch {
      setStatus("Couldn't make the slides. Please try again.");
    }
    setBusy(false);
  };

  const options = (
    <>
      <Group {...group("layers")} icon="content" label="Layers" summary={contentSummary}>
        <LayerPicker multiple selected={layerIds} onToggle={toggleLayer} exclude={exclude} setExclude={setExclude} />
      </Group>
      <ShowGroup
        group={group("show")}
        words={{ value: state.show, set: (v) => set("show", v) }}
        pointed={{ value: state.pointed, set: (v) => set("pointed", v) }}
        titles={{ value: state.titles, set: (v) => set("titles", v) }}
        stropheNotes={{ value: state.stropheNotes, set: (v) => set("stropheNotes", v) }}
        layerNotes={{ value: state.layerNotes, set: (v) => set("layerNotes", v) }}
        boxes={{ value: uniform, set: (v) => set("uniform", v), label: "Uniform boxes & indents" }}
        labels={hasLabels(metadata) ? { value: state.labels !== false, set: (v) => set("labels", v) } : undefined}
      />
      <ColoursGroup
        group={group("colours")}
        colours={{ value: state.colours, set: (v) => set("colours", v) }}
        highlights={{ value: state.highlights, set: (v) => set("highlights", v) }}
        marks={{ value: state.marks, set: (v) => set("marks", v) }}
        letterStyle={{ value: state.letterStyle, set: (v) => set("letterStyle", v) }}
        names={{ colours: toName, drafts, setDrafts, onSpot: setSpot }}
        keyed={view.colours.length > unnamed}
      />
      <LayoutGroup
        group={group("layout")}
        credit={{ value: state.credit, set: (v) => set("credit", v) }}
        summary={
          output === "print"
            ? summaryOf(state.paper === "a4" ? "A4" : "Letter", view.layers.length > 1 && state.sideBySide && "Side by side", state.stropheNotes && (state.notesAt === "margin" ? "Notes in margin" : "Notes below"))
            : summaryOf(state.per === "strophe" ? "A slide per strophe" : "A slide per stanza", state.stropheNotes && (state.notes === "speaker" ? "Speaker notes" : "Notes on slide"), HEBREW_FONTS[state.hebrewFont].name)
        }
      >
        {output === "print" ? (
          <>
            <Section label="Paper">
              <Segmented label="Paper" value={state.paper} onChange={(v) => set("paper", v)} options={[{ value: "letter", label: "Letter" }, { value: "a4", label: "A4" }]} />
            </Section>
            {state.stropheNotes && (
              <Section label="Strophe notes">
                <Segmented label="Strophe notes" value={state.notesAt} onChange={(v) => set("notesAt", v)} options={[{ value: "margin", label: "Margin" }, { value: "below", label: "Below" }]} />
              </Section>
            )}
            {view.layers.length > 1 && <Toggle label="Layers side by side (landscape)" checked={state.sideBySide} onChange={(v) => set("sideBySide", v)} />}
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
            <Section label="Hebrew font">
              <Segmented label="Hebrew font" value={state.hebrewFont} onChange={(v) => set("hebrewFont", v)} options={[{ value: "sbl", label: "SBL Hebrew" }, { value: "noto", label: "Noto Serif Hebrew" }]} />
              <span className="text-xs leading-snug text-body dark:text-bodydark">
                {state.hebrewFont === "sbl" ? (
                  <>
                    For Keynote and PowerPoint. Install the font on the computer that opens the deck:{" "}
                    <a href={SBL_HEBREW_URL} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">get SBL Hebrew</a> (free).
                  </>
                ) : (
                  "For Google Slides, which has this font built in (it can't use SBL Hebrew)."
                )}
              </span>
            </Section>
          </>
        )}
      </LayoutGroup>
      <Checks checks={checks} />
    </>
  );

  const preview = (
    <LabelLayer editable={!ctxInViewMode && view.layers.length > 0}>
      {(labelling, onLabel) =>
        output === "print" ? (
          <PrintPreview html={html} pageWidthIn={pageWidthIn} spot={spot} labelling={labelling} onPick={onLabel} />
        ) : (
          <SlidePreview slides={slides} index={slideIndex} onPick={(i) => set("slide", i)} width={SLIDE_W} spot={spot} hebrewFont={state.hebrewFont} labelling={labelling} onLabel={onLabel} />
        )
      }
    </LabelLayer>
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
