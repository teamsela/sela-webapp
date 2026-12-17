import { useContext, useMemo } from "react";

import { FormatContext } from "../index";
import { readStropheNoteTitle } from "@/lib/counter";
import { buildExportModel, type ExportModel, type ExportOptions } from "@/lib/export/model";
import { DOCX_MIME, modelToDocx } from "@/lib/export/docx";
import { copyModel, modelToHtml } from "@/lib/export/clipboard";
import { Checks, PanelLayout, Segmented, Toggle, downloadBlob, fileStem, labelClass, primaryButton, secondaryButton } from "./controls";

/*
  The table for a paper: the active layer's stanzas, strophes and lines, with
  references, Hebrew and (optionally) glosses. "Copy for Word" pastes as a
  real table into Word, Google Docs or Pages; "Download .docx" gives a Word
  file with named styles.
*/

/** The table as it will come out: the same HTML "Copy for Word" puts on the clipboard. */
const Preview = ({ model }: { model: ExportModel }) => (
  // modelToHtml escapes all text it writes.
  <div className="text-black" dangerouslySetInnerHTML={{ __html: modelToHtml(model) }} />
);

/** A file name from the passage reference: "Ps 1-1-6 structure.docx". */
export const exportFileName = (passageRef: string) => `${fileStem(passageRef)} structure.docx`;

const TablePanel = ({ options, setOptions, setStatus, status }: {
  options: ExportOptions;
  setOptions: (f: (o: ExportOptions) => ExportOptions) => void;
  setStatus: (s: string) => void;
  status: string;
}) => {
  const { ctxPassageProps, ctxStudyNotes, ctxActiveLayerId, ctxLayers, ctxStudyBook, ctxWordsColorMap, ctxStudyMetadata } = useContext(FormatContext);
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
      <div className="flex flex-col gap-1.5">
        <span className={labelClass}>Style</span>
        <Segmented label="Style" value={options.style} onChange={(v) => set("style", v)} options={[{ value: "sbl", label: "SBL" }, { value: "sage", label: "Sage" }]} />
        <span className="text-xs text-body dark:text-bodydark">
          {`A plain table for a journal or book to restyle. References as ${options.style === "sage" ? "Ps. 1.1 (JSOT)" : "Ps 1:1 (JBL, CBQ, BBR…)"}.`}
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
      <div className="flex flex-col gap-1.5">
        <span className={labelClass}>Colours</span>
        <Segmented label="Colours" value={options.colours} onChange={(v) => set("colours", v)} options={[{ value: "off", label: "Off" }, { value: "strophes", label: "Strophes" }, { value: "all", label: "+ Words" }]} />
        {options.colours === "all" && (
          <div className="flex flex-col gap-1">
            <span className="text-xs text-body dark:text-bodydark">Word borders as</span>
            <Segmented label="Word borders" value={options.wordBorders} onChange={(v) => set("wordBorders", v)} options={[{ value: "box", label: "Boxes" }, { value: "underline", label: "Underlines" }]} />
          </div>
        )}
      </div>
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
        <Toggle label="“Made with Sela.” under the table" hint="Usually left out of a submission" checked={options.credit} onChange={(v) => set("credit", v)} />
      </div>
      {layerName && (
        <p className="text-xs text-body dark:text-bodydark">
          Exporting the <b className="text-black">{layerName}</b> layer. Switch layers to export another.
        </p>
      )}
          <Checks checks={model.checks} />
        </>
      }
      preview={
        <div className="mx-auto max-w-[680px] overflow-x-auto rounded-sm border border-stroke bg-white p-4 shadow-default sm:p-8">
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
