import { useContext, useMemo, useState } from "react";

import { FormatContext } from "../index";
import { readStropheNoteTitle } from "@/lib/counter";
import { buildExportModel, type ExportModel, type ExportOptions } from "@/lib/export/model";
import { passageForLayer } from "@/lib/export/study";
import { DOCX_MIME, modelToDocx } from "@/lib/export/docx";
import { copyModel, modelToHtml } from "@/lib/export/clipboard";
import { Checks, Group, LETTER_STYLES, PanelLayout, Section, Segmented, Toggle, downloadBlob, fileStem, primaryButton, secondaryButton, summaryOf, useAccordion } from "./controls";
import LayerPicker, { useContentSummary, type Exclude } from "./LayerPicker";
import ColourNames, { withDrafts, type Drafts } from "./ColourNames";

/*
  The table for a paper: one layer's stanzas, strophes and lines (all, or the
  strophes chosen), with references, Hebrew and (optionally) glosses. "Copy
  for Word" pastes as a real table into Word, Google Docs or Pages;
  "Download .docx" gives a Word file with named styles.
*/

/** The table as it will come out: the same HTML "Copy for Word" puts on the clipboard. */
const Preview = ({ model }: { model: ExportModel }) => (
  // modelToHtml escapes all text it writes.
  <div className="text-black" dangerouslySetInnerHTML={{ __html: modelToHtml(model) }} />
);

/** A file name from the passage reference: "Ps 1-1-6 structure.docx". */
export const exportFileName = (passageRef: string) => `${fileStem(passageRef)} structure.docx`;

const TablePanel = ({ options, setOptions, setStatus, status, layerId: chosen, setLayerId, exclude, setExclude }: {
  options: ExportOptions;
  setOptions: (f: (o: ExportOptions) => ExportOptions) => void;
  setStatus: (s: string) => void;
  status: string;
  /** null until the user picks: the layer open in Sela. */
  layerId: number | null;
  setLayerId: (id: number) => void;
  exclude: Exclude;
  setExclude: (f: (e: Exclude) => Exclude) => void;
}) => {
  const { ctxBibleData, ctxStudyNotes, ctxActiveLayerId, ctxLayers, ctxStudyBook, ctxWordsColorMap, ctxStudyMetadata } = useContext(FormatContext);
  const set = <K extends keyof ExportOptions>(k: K, v: ExportOptions[K]) => setOptions((o) => ({ ...o, [k]: v }));
  const layerId = chosen !== null && ctxLayers.some((l) => l.id === chosen) ? chosen : ctxActiveLayerId;
  const layerName = ctxLayers.length > 1 ? ctxLayers.find((l) => l.id === layerId)?.name : undefined;
  const [drafts, setDrafts] = useState<Drafts>({});
  const group = useAccordion("content");
  const contentSummary = useContentSummary([layerId], exclude);
  const labels = useMemo(() => withDrafts(ctxStudyMetadata, drafts).colorLabels, [ctxStudyMetadata, drafts]);

  const model = useMemo(
    () =>
      buildExportModel({
        passage: passageForLayer(ctxBibleData, ctxStudyMetadata, layerId, ctxActiveLayerId),
        book: ctxStudyBook,
        layerName,
        stropheTitle: (id) => readStropheNoteTitle(ctxStudyNotes, layerId, id),
        // As the word blocks show them: highlights first, then the layer's own colours.
        wordColor: (id) => ctxWordsColorMap.get(id),
        highlights: ctxWordsColorMap,
        scope: String(layerId),
        labels,
        exclude: exclude[String(layerId)],
        options,
      }),
    [ctxBibleData, ctxStudyMetadata, layerId, ctxActiveLayerId, ctxStudyBook, layerName, ctxStudyNotes, ctxWordsColorMap, labels, exclude, options]
  );

  const copy = async () => {
    try {
      await copyModel(model);
      setStatus("Copied. Paste into Word, Google Docs or Pages.");
    } catch {
      setStatus("Couldn't copy. Try Download .docx instead.");
    }
  };

  const download = () => {
    downloadBlob(new Blob([modelToDocx(model) as Uint8Array<ArrayBuffer>], { type: DOCX_MIME }), exportFileName(model.passageRef));
    setStatus("Downloaded.");
  };

  return (
    <PanelLayout
      status={status}
      options={
        <>
          <Group {...group("content")} icon="content" label="Content" summary={contentSummary}>
            <LayerPicker multiple={false} selected={[layerId]} onToggle={setLayerId} exclude={exclude} setExclude={setExclude} />
          </Group>
          <Group
            {...group("text")}
            icon="text"
            label="Text"
            summary={summaryOf(
              options.style === "sbl" ? "SBL" : "Sage",
              options.pointed ? "Pointed" : "Unpointed",
              options.gloss && "Gloss",
              (options.stanzaTitles || options.stropheTitles) && "Titles"
            )}
          >
            <Section label="References">
              <Segmented label="References" value={options.style} onChange={(v) => set("style", v)} options={[{ value: "sbl", label: "SBL  Ps 1:1" }, { value: "sage", label: "Sage  Ps. 1.1" }]} />
            </Section>
            <div className="flex flex-col">
              <Toggle label="Vowel points" checked={options.pointed} onChange={(v) => set("pointed", v)} />
              <Toggle label="Gloss column" checked={options.gloss} onChange={(v) => set("gloss", v)} />
              <Toggle label="Stanza titles" checked={options.stanzaTitles} onChange={(v) => set("stanzaTitles", v)} />
              {options.stanzaTitles && (
                <div className="ml-6.5">
                  <Toggle label="Number untitled stanzas" checked={options.untitledStanzas === "numbered"} onChange={(v) => set("untitledStanzas", v ? "numbered" : "none")} />
                </div>
              )}
              <Toggle label="Strophe titles" checked={options.stropheTitles} onChange={(v) => set("stropheTitles", v)} />
              <Toggle label="“Made with Sela.” line" checked={options.credit} onChange={(v) => set("credit", v)} />
            </div>
          </Group>
          <Group
            {...group("colours")}
            icon="colours"
            label="Colours"
            summary={
              options.colours === "off"
                ? "Off"
                : summaryOf(options.colours === "all" ? "Strophes and words" : "Strophes", options.marks === "letters" ? "as letters" : "in colour")
            }
          >
            <Segmented label="Colours" value={options.colours} onChange={(v) => set("colours", v)} options={[{ value: "off", label: "Off" }, { value: "strophes", label: "Strophes" }, { value: "all", label: "+ Words" }]} />
            {options.colours !== "off" && (
              <Section label="Show as">
                <Segmented label="Show colours as" value={options.marks} onChange={(v) => set("marks", v)} options={[{ value: "colour", label: "Colour" }, { value: "letters", label: "Letters" }]} />
              </Section>
            )}
            {options.colours !== "off" && options.marks === "letters" && (
              <>
                <Segmented label="Letters" value={options.letterStyle} onChange={(v) => set("letterStyle", v)} options={LETTER_STYLES} />
                <Section label="Key">
                  <ColourNames colours={model.lettered} drafts={drafts} setDrafts={setDrafts} />
                  <span className="text-xs text-body dark:text-bodydark">Named letters go in the key under the table.</span>
                </Section>
              </>
            )}
            {options.colours === "all" && options.marks === "colour" && (
              <Section label="Word outlines">
                <Segmented label="Word outlines" value={options.wordBorders} onChange={(v) => set("wordBorders", v)} options={[{ value: "box", label: "Boxes" }, { value: "underline", label: "Underlines" }]} />
              </Section>
            )}
          </Group>
          <Checks checks={model.checks} />
        </>
      }
      preview={
        <div className="mx-auto max-w-[680px] overflow-x-auto rounded-lg bg-white p-4 shadow-[0_8px_24px_-8px_rgba(16,24,40,0.18)] ring-1 ring-black/5 sm:p-8">
          <Preview model={model} />
        </div>
      }
      actions={
        <>
          <button type="button" onClick={copy} className={secondaryButton}>
            Copy for Word
          </button>
          <button type="button" onClick={download} className={primaryButton}>
            Download .docx
          </button>
        </>
      }
    />
  );
};

export default TablePanel;
