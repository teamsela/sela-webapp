import { useEffect, useMemo, useState } from "react";

import type { StudyData } from "@/lib/data";
import { printHtml } from "@/lib/export/print";
import { PPTX_MIME, SLIDE_W, buildSlides, slidesToHtml, slidesToPptx } from "@/lib/export/slides";
import { HEBREW_FONTS, SBL_HEBREW_URL } from "@/lib/export/fonts";
import { Checks, PanelLayout, Section, Segmented, downloadBlob, fileStem, primaryButton, secondaryButton, summaryOf, useAccordion } from "./controls";
import { LayoutGroup, SharedGroups } from "./OptionGroups";
import SlidePreview from "./SlidePreview";
import { STUDY_DEFAULTS, setOwn, type ExportSettings, type Update } from "./settings";
import { useChoices, useLayers, useStudyOutput } from "./useExport";

/*
  The study as a slide deck: a title slide, a slide per strophe or stanza
  (long strophes carried over several), and a slide for each layer's note,
  as a PowerPoint file (Keynote and Google Slides open it too) or a PDF.
*/

const SlidesPanel = ({ study, settings, update, status, setStatus }: {
  study: StudyData;
  settings: ExportSettings;
  update: Update;
  status: string;
  setStatus: (s: string) => void;
}) => {
  const own = settings.slides;
  const set = setOwn(update, "slides");
  const layers = useLayers(settings, update);
  const { choices, set: setChoice } = useChoices(settings, update, STUDY_DEFAULTS);
  const { view, title, spot, checks, names, keyed } = useStudyOutput(study, choices, layers);
  const group = useAccordion("layers");
  const [busy, setBusy] = useState(false);

  const slides = useMemo(
    () => buildSlides(view, { per: own.per, show: choices.show, title, letterStyle: choices.letterStyle, uniform: choices.uniform, credit: own.credit }),
    [view, own.per, choices.show, title, choices.letterStyle, choices.uniform, own.credit]
  );
  const index = Math.min(own.slide, Math.max(0, slides.length - 1));
  // Naming a colour: show a slide it marks, if this one has none.
  useEffect(() => {
    if (!spot) return;
    const has = (i: number) => slides[i]?.shapes.some((sh) => sh.type !== "text" && sh.marks?.includes(spot));
    if (has(index)) return;
    const i = slides.findIndex((_, k) => has(k));
    if (i >= 0) update((s) => ({ ...s, slides: { ...s.slides, slide: i } }));
  }, [spot, slides, index, update]);

  const small = slides.filter((s) => s.scale !== undefined && s.scale < 0.55);
  const allChecks = small.length ? [...checks, { ok: false, text: `Shrunk to fit: ${small.map((s) => s.label).join(", ")}` }] : checks;

  const printSlides = async () => {
    setBusy(true);
    await printHtml(slidesToHtml(slides, title, window.location.origin, own.hebrewFont));
    setBusy(false);
  };
  const downloadPptx = async () => {
    setBusy(true);
    try {
      const blob = (await slidesToPptx(slides, title, "blob", own.hebrewFont)) as Blob;
      downloadBlob(new Blob([blob], { type: PPTX_MIME }), `${fileStem(title)}.pptx`);
      setStatus("Downloaded.");
    } catch {
      setStatus("Couldn't make the slides. Please try again.");
    }
    setBusy(false);
  };

  const none = busy || !view.layers.length;
  return (
    <PanelLayout
      status={status}
      options={
        <>
          <SharedGroups group={group} layers={layers} choices={choices} set={setChoice} boxes="Uniform boxes & indents" names={names} keyed={keyed} />
          <LayoutGroup
            group={group("layout")}
            credit={{ value: own.credit, set: (v) => set("credit", v) }}
            summary={summaryOf(own.per === "strophe" ? "A slide per strophe" : "A slide per stanza", HEBREW_FONTS[own.hebrewFont].name)}
          >
            <Section label="A slide per">
              <Segmented label="A slide per" value={own.per} onChange={(v) => update((s) => ({ ...s, slides: { ...s.slides, per: v, slide: 0 } }))} options={[{ value: "strophe", label: "Strophe" }, { value: "stanza", label: "Stanza" }]} />
            </Section>
            <Section label="Hebrew font">
              <Segmented label="Hebrew font" value={own.hebrewFont} onChange={(v) => set("hebrewFont", v)} options={[{ value: "sbl", label: "SBL Hebrew" }, { value: "noto", label: "Noto Serif Hebrew" }]} />
              <span className="text-xs leading-snug text-body dark:text-bodydark">
                {own.hebrewFont === "sbl" ? (
                  <>
                    For Keynote and PowerPoint. Install the font on the computer that opens the deck:{" "}
                    <a href={SBL_HEBREW_URL} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">get SBL Hebrew</a> (free).
                  </>
                ) : (
                  "For Google Slides, which has this font built in (it can't use SBL Hebrew)."
                )}
              </span>
            </Section>
          </LayoutGroup>
          <Checks checks={allChecks} />
        </>
      }
      preview={<SlidePreview slides={slides} index={index} onPick={(i) => set("slide", i)} width={SLIDE_W} spot={spot} hebrewFont={own.hebrewFont} />}
      actions={
        <>
          <button type="button" onClick={printSlides} disabled={none} className={secondaryButton} title="One slide a page, the same in every viewer (choose “Save as PDF”)">
            Slides as PDF
          </button>
          <button type="button" onClick={downloadPptx} disabled={none} className={primaryButton}>
            {busy ? "Making slides…" : "Download .pptx"}
          </button>
        </>
      }
    />
  );
};

export default SlidesPanel;
