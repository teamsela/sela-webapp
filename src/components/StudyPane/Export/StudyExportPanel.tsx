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
import FigurePreview, { useFigureMeasure } from "./FigurePreview";
import { FIGURE_WIDTHS, buildFigure, figureToPrintHtml, figureToSvg } from "@/lib/export/figure";
import { copyDpi, embeddedFontFace, svgToPng } from "@/lib/export/figureFiles";
import LayerPicker, { useContentSummary, type Exclude } from "./LayerPicker";
import ColourNames, { withDrafts, type Drafts } from "./ColourNames";

/*
  Picture (pages or a figure) and Slides: the study as it looks in Sela, with the chosen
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
  /** A picture as pages (to print or save as PDF), or as one figure (SVG, PNG, PDF). */
  picture: "page" | "figure";
  /** The figure: its width (a journal column, a page, or wider), type size, and what it draws. */
  figWidth: keyof typeof FIGURE_WIDTHS;
  figSize: "small" | "medium" | "large";
  figBoxes: boolean;
  figRefs: boolean;
  figGrey: boolean;
  /** The caption; null until the user edits it ("Figure 1. The structure of …"). */
  figCaption: string | null;
  figDpi: 300 | 600;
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
  picture: "page",
  figWidth: "page",
  figSize: "medium",
  figBoxes: true,
  figRefs: true,
  figGrey: false,
  figCaption: null,
  figDpi: 600,
};

const FIG_SIZES = { small: 11, medium: 14, large: 18 } as const;

const StudyExportPanel = ({ study, output: kind, state, setState, status, setStatus, exclude, setExclude }: {
  study: StudyData;
  /** A picture of the study (pages to print, or a figure), or slides. */
  output: "picture" | "slides";
  state: StudyPanelState;
  setState: (f: (s: StudyPanelState) => StudyPanelState) => void;
  status: string;
  setStatus: (s: string) => void;
  exclude: Exclude;
  setExclude: (f: (e: Exclude) => Exclude) => void;
}) => {
  const {
    ctxBibleData, ctxStudyMetadata, ctxStudyNotes, ctxLayers, ctxActiveLayerId,
    ctxWordsColorMap, ctxStudyBook, ctxBoxDisplayConfig,
  } = useContext(FormatContext);
  const uniform = state.uniform ?? ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes;
  const output = kind === "slides" ? "slides" : state.picture === "page" ? "print" : "figure";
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
  // The figure, measured in its real fonts once they have loaded.
  const measure = useFigureMeasure(state.hebrewFont);
  const caption = state.figCaption ?? `Figure 1. The structure of ${passage}${view.layers.length === 1 && ctxLayers.length > 1 ? ` (${view.layers[0].name})` : ""}.`;
  const figure = useMemo(
    () =>
      output === "figure"
        ? buildFigure(view, {
            width: FIGURE_WIDTHS[state.figWidth], show: state.show, size: FIG_SIZES[state.figSize], refs: state.figRefs, boxes: state.figBoxes,
            titles: state.titles, uniform, grey: state.figGrey, sideBySide: state.sideBySide, letterStyle: state.letterStyle,
            caption, credit: state.credit, measure,
          })
        : null,
    [output, view, state.figWidth, state.show, state.figSize, state.figRefs, state.figBoxes, state.titles, uniform, state.figGrey, state.sideBySide, state.letterStyle, caption, state.credit, measure]
  );
  const figureSvg = useMemo(() => (figure ? figureToSvg(figure, { data: true, hebrewFont: state.hebrewFont }) : ""), [figure, state.hebrewFont]);
  /** The figure's file: the SVG carrying its Hebrew font. */
  const figureFile = async () => {
    const face = await embeddedFontFace(state.hebrewFont, window.location.origin);
    return figureToSvg(figure!, { fontFace: face, title, hebrewFont: state.hebrewFont });
  };
  const figureAction = async (what: "svg" | "png" | "pdf" | "copy") => {
    if (!figure) return;
    setBusy(true);
    if (what === "copy") {
      // Safari lets a page write to the clipboard only straight from the click: so the clipboard is
      // given the picture as a promise at once, and the picture is made while it waits.
      const fig = figure;
      const png = figureFile().then((svg) => svgToPng(svg, fig.width, fig.height, copyDpi(fig.width, fig.height)));
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
        setStatus("Copied. Paste it into Word, Pages or Google Docs.");
      } catch {
        setStatus("Couldn't copy the picture here. Try Download PNG.");
      }
      setBusy(false);
      return;
    }
    try {
      const svg = await figureFile();
      const stem = `${fileStem(title)} figure`;
      if (what === "svg") downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `${stem}.svg`);
      else if (what === "pdf") await printHtml(figureToPrintHtml(svg, figure, title));
      else downloadBlob(await svgToPng(svg, figure.width, figure.height, state.figDpi), `${stem} ${state.figDpi}dpi.png`);
      setStatus(what === "pdf" ? "" : "Downloaded.");
    } catch {
      setStatus("Couldn't make the figure. Please try again.");
    }
    setBusy(false);
  };

  const slideIndex = Math.min(state.slide, Math.max(0, slides.length - 1));
  // Naming a colour: show a slide it marks, if this one has none.
  useEffect(() => {
    if (!spot || output !== "slides") return;
    const has = (i: number) => slides[i]?.shapes.some((sh) => sh.type !== "text" && sh.marks?.includes(spot));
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
        stropheNotes={output === "figure" ? undefined : { value: state.stropheNotes, set: (v) => set("stropheNotes", v) }}
        layerNotes={output === "figure" ? undefined : { value: state.layerNotes, set: (v) => set("layerNotes", v) }}
        boxes={{ value: uniform, set: (v) => set("uniform", v), label: "Uniform boxes & indents" }}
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
          output === "figure"
            ? summaryOf(
                "A figure",
                { column: "Column width", page: "Page width", wide: "Wide" }[state.figWidth],
                { small: "Small type", medium: "Medium type", large: "Large type" }[state.figSize],
                state.figGrey && "Greys"
              )
            : output === "print"
            ? summaryOf("Pages", state.paper === "a4" ? "A4" : "Letter", view.layers.length > 1 && state.sideBySide && "Side by side", state.stropheNotes && (state.notesAt === "margin" ? "Notes in margin" : "Notes below"))
            : summaryOf(state.per === "strophe" ? "A slide per strophe" : "A slide per stanza", state.stropheNotes && (state.notes === "speaker" ? "Speaker notes" : "Notes on slide"), HEBREW_FONTS[state.hebrewFont].name)
        }
      >
        {kind === "picture" && (
          <Section label="Make">
            <Segmented label="Make" value={state.picture} onChange={(v) => set("picture", v)} options={[{ value: "page", label: "Pages" }, { value: "figure", label: "A figure" }]} />
            <span className="text-xs leading-snug text-body dark:text-bodydark">
              {state.picture === "page" ? "Letter or A4 pages, with notes, to print or save as PDF." : "One picture for a paper or book, with a caption: SVG, PNG or PDF."}
            </span>
          </Section>
        )}
        {output === "figure" ? (
          <>
            <Section label="Width">
              <Segmented label="Width" value={state.figWidth} onChange={(v) => set("figWidth", v)} options={[{ value: "column", label: "Column" }, { value: "page", label: "Page" }, { value: "wide", label: "Wide" }]} />
              <span className="text-xs leading-snug text-body dark:text-bodydark">
                {{ column: "3.5 in (8.9 cm): one column of a two-column journal", page: "6.5 in (16.5 cm): the text width of most journals and books", wide: "9 in (22.9 cm): landscape, or a poster" }[state.figWidth]}
              </span>
            </Section>
            <Section label="Type size">
              <Segmented label="Type size" value={state.figSize} onChange={(v) => set("figSize", v)} options={[{ value: "small", label: "Small" }, { value: "medium", label: "Medium" }, { value: "large", label: "Large" }]} />
            </Section>
            <div className="flex flex-col">
              <Toggle label="Strophe boxes" hint="Off: rules between strophes" checked={state.figBoxes} onChange={(v) => set("figBoxes", v)} />
              <Toggle label="Line references" checked={state.figRefs} onChange={(v) => set("figRefs", v)} />
              <Toggle label="Colours as greys" hint="For printing in black and white" checked={state.figGrey} onChange={(v) => set("figGrey", v)} />
              {view.layers.length > 1 && <Toggle label="Layers side by side" checked={state.sideBySide} onChange={(v) => set("sideBySide", v)} />}
            </div>
            <Section label="Caption">
              <textarea
                aria-label="Caption"
                rows={2}
                value={caption}
                onChange={(e) => set("figCaption", e.target.value)}
                placeholder="No caption"
                className="w-full resize-y rounded-lg bg-white px-2.5 py-1.5 text-sm text-black outline-none ring-1 ring-inset ring-stroke focus:ring-2 focus:ring-primary/50 dark:bg-meta-4 dark:text-white dark:ring-strokedark"
              />
              <span className="text-xs leading-snug text-body dark:text-bodydark">Clear it to leave the caption to the paper.</span>
            </Section>
            <Section label="Hebrew font">
              <Segmented label="Hebrew font" value={state.hebrewFont} onChange={(v) => set("hebrewFont", v)} options={[{ value: "sbl", label: "SBL Hebrew" }, { value: "noto", label: "Noto Serif Hebrew" }]} />
            </Section>
            <Section label="PNG resolution">
              <Segmented label="PNG resolution" value={String(state.figDpi) as "300" | "600"} onChange={(v) => set("figDpi", Number(v) as 300 | 600)} options={[{ value: "300", label: "300 dpi" }, { value: "600", label: "600 dpi" }]} />
            </Section>
          </>
        ) : output === "print" ? (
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

  const preview =
    output === "figure" ? (
      <FigurePreview svg={figureSvg} width={figure?.width ?? 468} spot={spot} />
    ) : output === "print" ? (
      <PrintPreview html={html} pageWidthIn={pageWidthIn} spot={spot} />
    ) : (
      <SlidePreview slides={slides} index={slideIndex} onPick={(i) => set("slide", i)} width={SLIDE_W} spot={spot} hebrewFont={state.hebrewFont} />
    );

  return (
    <PanelLayout
      status={status}
      options={options}
      preview={preview}
      actions={
        output === "figure" ? (
          <>
            <button type="button" onClick={() => figureAction("copy")} disabled={busy || !view.layers.length} className={secondaryButton} title="A picture to paste into Word, Pages or Google Docs">
              Copy image
            </button>
            <button type="button" onClick={() => figureAction("pdf")} disabled={busy || !view.layers.length} className={secondaryButton} title="Vector PDF at the figure's size (choose “Save as PDF”)">
              PDF
            </button>
            <button type="button" onClick={() => figureAction("png")} disabled={busy || !view.layers.length} className={secondaryButton}>
              PNG
            </button>
            <button type="button" onClick={() => figureAction("svg")} disabled={busy || !view.layers.length} className={primaryButton} title="Vector, editable in Illustrator, Inkscape or Affinity">
              {busy ? "Making figure…" : "Download SVG"}
            </button>
          </>
        ) : output === "print" ? (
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
