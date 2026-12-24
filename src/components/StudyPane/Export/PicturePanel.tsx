import { useContext, useMemo, useState } from "react";

import { FormatContext } from "../index";
import type { StudyData } from "@/lib/data";
import { printHtml, studyToPrintHtml } from "@/lib/export/print";
import { FIGURE_WIDTHS, buildFigure, figureToPrintHtml, figureToSvg } from "@/lib/export/figure";
import { copyDpi, embeddedFontFace, svgToPng } from "@/lib/export/figureFiles";
import { Checks, PanelLayout, Section, Segmented, Toggle, downloadBlob, fileStem, primaryButton, secondaryButton, summaryOf, useAccordion } from "./controls";
import { LayoutGroup, SharedGroups } from "./OptionGroups";
import PrintPreview from "./PrintPreview";
import FigurePreview, { useFigureMeasure } from "./FigurePreview";
import { STUDY_DEFAULTS, setOwn, type ExportSettings, type Update } from "./settings";
import { useChoices, useLayers, useStudyOutput } from "./useExport";

/*
  The study as it looks in Sela, as a picture: pages (Letter or A4, to print
  or save as PDF) or one figure for a paper or book (SVG, PNG, PDF, or
  copied as an image), with the chosen layers and strophes, colours (or
  letters, or greys) and a key naming the colours.
*/

const FIG_SIZES = { small: 11, medium: 14, large: 18 } as const;

const PicturePanel = ({ study, settings, update, status, setStatus }: {
  study: StudyData;
  settings: ExportSettings;
  update: Update;
  status: string;
  setStatus: (s: string) => void;
}) => {
  const { ctxLayers } = useContext(FormatContext);
  const own = settings.picture;
  const set = setOwn(update, "picture");
  const layers = useLayers(settings, update);
  const { choices, set: setChoice } = useChoices(settings, update, STUDY_DEFAULTS);
  const { view, title, passage, spot, checks, names, keyed } = useStudyOutput(study, choices, layers);
  const group = useAccordion("layers");
  const [busy, setBusy] = useState(false);
  const figure = own.make === "figure";

  // Pages.
  const html = useMemo(
    () =>
      figure
        ? ""
        : studyToPrintHtml(view, {
            paper: own.paper, sideBySide: own.sideBySide, show: choices.show, title, letterStyle: choices.letterStyle, uniform: choices.uniform, credit: own.credit,
            fontOrigin: typeof window !== "undefined" ? window.location.origin : undefined,
          }),
    [figure, view, own.paper, own.sideBySide, choices.show, choices.letterStyle, choices.uniform, own.credit, title]
  );
  const landscape = own.sideBySide && view.layers.length > 1;
  const pageWidthIn = own.paper === "a4" ? (landscape ? 11.69 : 8.27) : landscape ? 11 : 8.5;

  // A figure, measured in its real fonts once they have loaded.
  const measure = useFigureMeasure(own.hebrewFont);
  const caption = own.figCaption ?? `Figure 1. The structure of ${passage}${view.layers.length === 1 && ctxLayers.length > 1 ? ` (${view.layers[0].name})` : ""}.`;
  const fig = useMemo(
    () =>
      figure
        ? buildFigure(view, {
            width: FIGURE_WIDTHS[own.figWidth], show: choices.show, size: FIG_SIZES[own.figSize], refs: own.figRefs, boxes: own.figBoxes, titles: choices.titles,
            uniform: choices.uniform, grey: own.figGrey, sideBySide: own.sideBySide, letterStyle: choices.letterStyle, caption, credit: own.credit, measure,
          })
        : null,
    [figure, view, own.figWidth, choices.show, own.figSize, own.figRefs, own.figBoxes, choices.titles, choices.uniform, own.figGrey, own.sideBySide, choices.letterStyle, caption, own.credit, measure]
  );
  const figureSvg = useMemo(() => (fig ? figureToSvg(fig, { data: true, hebrewFont: own.hebrewFont }) : ""), [fig, own.hebrewFont]);
  /** The figure's file: the SVG carrying its Hebrew font. */
  const figureFile = async () => figureToSvg(fig!, { fontFace: await embeddedFontFace(own.hebrewFont, window.location.origin), title, hebrewFont: own.hebrewFont });

  const print = async () => {
    setBusy(true);
    await printHtml(html);
    setBusy(false);
  };
  const figureAction = async (what: "svg" | "png" | "pdf" | "copy") => {
    if (!fig) return;
    setBusy(true);
    if (what === "copy") {
      // Safari lets a page write to the clipboard only straight from the click: so the clipboard is
      // given the picture as a promise at once, and the picture is made while it waits.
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
      else if (what === "pdf") await printHtml(figureToPrintHtml(svg, fig, title));
      else downloadBlob(await svgToPng(svg, fig.width, fig.height, own.figDpi), `${stem} ${own.figDpi}dpi.png`);
      setStatus(what === "pdf" ? "" : "Downloaded.");
    } catch {
      setStatus("Couldn't make the figure. Please try again.");
    }
    setBusy(false);
  };

  const none = busy || !view.layers.length;
  const options = (
    <>
      <SharedGroups
        group={group} layers={layers} choices={choices} set={setChoice} boxes="Uniform boxes & indents"
        // A figure has no notes: they belong in the paper's text.
        layerNotes={!figure} names={names} keyed={keyed}
      />
      <LayoutGroup
        group={group("layout")}
        credit={{ value: own.credit, set: (v) => set("credit", v) }}
        summary={
          figure
            ? summaryOf("A figure", { column: "Column width", page: "Page width", wide: "Wide" }[own.figWidth], { small: "Small type", medium: "Medium type", large: "Large type" }[own.figSize], own.figGrey && "Greys")
            : summaryOf("Pages", own.paper === "a4" ? "A4" : "Letter", view.layers.length > 1 && own.sideBySide && "Side by side")
        }
      >
        <Section label="Make">
          <Segmented label="Make" value={own.make} onChange={(v) => set("make", v)} options={[{ value: "page", label: "Pages" }, { value: "figure", label: "A figure" }]} />
          <span className="text-xs leading-snug text-body dark:text-bodydark">
            {figure ? "One picture for a paper or book, with a caption: SVG, PNG or PDF." : "Letter or A4 pages, with notes, to print or save as PDF."}
          </span>
        </Section>
        {figure ? (
          <>
            <Section label="Width">
              <Segmented label="Width" value={own.figWidth} onChange={(v) => set("figWidth", v)} options={[{ value: "column", label: "Column" }, { value: "page", label: "Page" }, { value: "wide", label: "Wide" }]} />
              <span className="text-xs leading-snug text-body dark:text-bodydark">
                {{ column: "3.5 in (8.9 cm): one column of a two-column journal", page: "6.5 in (16.5 cm): the text width of most journals and books", wide: "9 in (22.9 cm): landscape, or a poster" }[own.figWidth]}
              </span>
            </Section>
            <Section label="Type size">
              <Segmented label="Type size" value={own.figSize} onChange={(v) => set("figSize", v)} options={[{ value: "small", label: "Small" }, { value: "medium", label: "Medium" }, { value: "large", label: "Large" }]} />
            </Section>
            <div className="flex flex-col">
              <Toggle label="Strophe boxes" hint="Off: rules between strophes" checked={own.figBoxes} onChange={(v) => set("figBoxes", v)} />
              <Toggle label="Line references" checked={own.figRefs} onChange={(v) => set("figRefs", v)} />
              <Toggle label="Colours as greys" hint="For printing in black and white" checked={own.figGrey} onChange={(v) => set("figGrey", v)} />
              {view.layers.length > 1 && <Toggle label="Layers side by side" checked={own.sideBySide} onChange={(v) => set("sideBySide", v)} />}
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
              <Segmented label="Hebrew font" value={own.hebrewFont} onChange={(v) => set("hebrewFont", v)} options={[{ value: "sbl", label: "SBL Hebrew" }, { value: "noto", label: "Noto Serif Hebrew" }]} />
            </Section>
            <Section label="PNG resolution">
              <Segmented label="PNG resolution" value={String(own.figDpi) as "300" | "600"} onChange={(v) => set("figDpi", Number(v) as 300 | 600)} options={[{ value: "300", label: "300 dpi" }, { value: "600", label: "600 dpi" }]} />
            </Section>
          </>
        ) : (
          <>
            <Section label="Paper">
              <Segmented label="Paper" value={own.paper} onChange={(v) => set("paper", v)} options={[{ value: "letter", label: "Letter" }, { value: "a4", label: "A4" }]} />
            </Section>
            {view.layers.length > 1 && <Toggle label="Layers side by side (landscape)" checked={own.sideBySide} onChange={(v) => set("sideBySide", v)} />}
          </>
        )}
      </LayoutGroup>
      <Checks checks={checks} />
    </>
  );

  return (
    <PanelLayout
      status={status}
      options={options}
      preview={figure ? <FigurePreview svg={figureSvg} width={fig?.width ?? 468} spot={spot} /> : <PrintPreview html={html} pageWidthIn={pageWidthIn} spot={spot} />}
      actions={
        figure ? (
          <>
            <button type="button" onClick={() => figureAction("copy")} disabled={none} className={secondaryButton} title="A picture to paste into Word, Pages or Google Docs">
              Copy image
            </button>
            <button type="button" onClick={() => figureAction("pdf")} disabled={none} className={secondaryButton} title="Vector PDF at the figure's size (choose “Save as PDF”)">
              PDF
            </button>
            <button type="button" onClick={() => figureAction("png")} disabled={none} className={secondaryButton}>
              PNG
            </button>
            <button type="button" onClick={() => figureAction("svg")} disabled={none} className={primaryButton} title="Vector, editable in Illustrator, Inkscape or Affinity">
              {busy ? "Making figure…" : "Download SVG"}
            </button>
          </>
        ) : (
          <button type="button" onClick={print} disabled={none} className={primaryButton} title="Choose “Save as PDF” in the print window for a PDF">
            Print or save as PDF
          </button>
        )
      }
    />
  );
};

export default PicturePanel;
