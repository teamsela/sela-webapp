import { useContext, useEffect, useMemo, useRef, useState } from "react";

import { FormatContext } from "../index";
import { readStropheHeading } from "@/lib/counter";
import { buildExportModel, type ExportModel, type ExportOptions } from "@/lib/export/model";
import { layerNote, passageForLayer } from "@/lib/export/study";
import { DOCX_MIME, modelToDocx } from "@/lib/export/docx";
import { copyModel, modelToHtml } from "@/lib/export/clipboard";
import { Checks, PanelLayout, Section, Segmented, Toggle, downloadBlob, fileStem, primaryButton, secondaryButton, summaryOf, useAccordion } from "./controls";
import { withDrafts, type Drafts } from "./ColourNames";
import { LayoutGroup, SharedGroups } from "./OptionGroups";
import { TABLE_DEFAULTS, setOwn, type ExportSettings, type Update } from "./settings";
import { useChoices, useLayers } from "./useExport";
import { revealSpot, spotStyle } from "./spotlight";
import { SBL_HEBREW_URL, hebrewFontFace } from "@/lib/export/fonts";

/*
  Tables for a paper: one per chosen layer, with its stanzas, strophes and
  lines (all, or the strophes chosen), references, Hebrew and glosses, and
  (when asked) notes and a key. "Copy for Word" pastes real tables into Word,
  Google Docs or Pages; "Download .docx" gives a Word file with named styles.
  The menu matches Picture and Slides: Layers, Show, Colours, Layout.
*/

// While a colour is named: the rest of the table fades, and what it marks gets a yellow ring.
const spotCss = (spot: string | null) =>
  ".sela-tp [data-c]{transition:opacity .15s}" +
  spotStyle(spot, (m, kind) =>
    ".sela-tp table{color:#CBD5E1}" +
    // (Only the other coloured words fade: a strophe's coloured rows hold the lit words, so they stay.)
    (kind === "word" ? `.sela-tp span[data-c]:not(${m}){opacity:.35}` : "") +
    `.sela-tp span${m}{color:#1C2434;box-shadow:0 0 0 2px #FFC300,0 0 0 5px rgba(255,195,0,.35);border-radius:2px}` +
    `.sela-tp tr${m} td{color:#1C2434;background-image:linear-gradient(rgba(255,195,0,.22),rgba(255,195,0,.22))}`
  );

/** The tables as they will come out: the same HTML "Copy for Word" puts on the clipboard. */
const Preview = ({ models, spot }: { models: ExportModel[]; spot: string | null }) => {
  const root = useRef<HTMLDivElement>(null);
  const html = models.length ? modelToHtml(models) : "";
  useEffect(() => revealSpot(root.current, spot), [spot]);
  return models.length ? (
    <>
      <style>{spotCss(spot) + (typeof window !== "undefined" ? hebrewFontFace(models[0]?.options.app === "gdocs" ? "noto" : "sbl", window.location.origin) : "")}</style>
      {/* modelToHtml escapes all text it writes. */}
      <div ref={root} className="sela-tp text-black" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  ) : (
    <p className="text-sm text-body">Choose a layer to see its table.</p>
  );
};

/** A file name from the passage reference: "Ps 1-1-6 structure.docx". */
export const exportFileName = (passageRef: string) => `${fileStem(passageRef)} structure.docx`;

const TablePanel = ({ settings, update, status, setStatus }: {
  settings: ExportSettings;
  update: Update;
  status: string;
  setStatus: (s: string) => void;
}) => {
  const { ctxBibleData, ctxStudyNotes, ctxActiveLayerId, ctxLayers, ctxStudyBook, ctxWordsColorMap, ctxStudyMetadata } = useContext(FormatContext);
  const own = settings.table;
  const set = setOwn(update, "table");
  const layers = useLayers(settings, update);
  const { choices, set: setChoice } = useChoices(settings, update, TABLE_DEFAULTS);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [spot, setSpot] = useState<string | null>(null);
  const group = useAccordion("layers");
  const labels = useMemo(() => withDrafts(ctxStudyMetadata, drafts).colorLabels, [ctxStudyMetadata, drafts]);

  // What the model is asked for, from the choices and the table's own settings.
  const exportOptions: ExportOptions = useMemo(
    () => ({
      ...own,
      pointed: choices.pointed,
      gloss: choices.show !== "hebrew",
      hebrew: choices.show !== "gloss",
      layerNotes: choices.layerNotes,
      indents: choices.uniform,
      stanzaTitles: choices.titles,
      stropheTitles: choices.titles,
      colours: choices.colours || choices.highlights ? "all" : "off",
      marks: choices.marks,
      letterStyle: choices.letterStyle,
    }),
    [own, choices]
  );

  // One table per chosen layer: Table 1, Table 2 …
  const models = useMemo(
    () =>
      layers.layerIds.map((layerId, i) =>
        buildExportModel({
          passage: passageForLayer(ctxBibleData, ctxStudyMetadata, layerId, ctxActiveLayerId),
          book: ctxStudyBook,
          layerName: ctxLayers.length > 1 ? ctxLayers.find((l) => l.id === layerId)?.name : undefined,
          stropheTitle: (id) => readStropheHeading(ctxStudyNotes, layerId, id),
          // As the word blocks show them: each colour from the highlight if it sets it, else the layer's own.
          highlights: choices.highlights ? ctxWordsColorMap : new Map(),
          ownColours: choices.colours,
          scope: String(layerId),
          labels,
          keySettings: ctxStudyMetadata.colorKey?.[String(layerId)],
          exclude: layers.exclude[String(layerId)],
          number: i + 1,
          layerNote: layerNote(ctxStudyNotes, layerId),
          options: exportOptions,
        })
      ),
    [layers.layerIds, layers.exclude, ctxBibleData, ctxStudyMetadata, ctxActiveLayerId, ctxStudyBook, ctxLayers, ctxStudyNotes, ctxWordsColorMap, choices.highlights, choices.colours, labels, exportOptions]
  );
  // Whether any word in the tables has an outline colour.
  const outlined = models.some((m) => m.stanzas.some((z) => z.strophes.some((st) => st.lines.some((l) => [...l.hebrew, ...l.gloss].some((p) => p.color?.border)))));
  // Every colour the tables use, once, for naming (with its letter when there is one table).
  const toName = useMemo(() => {
    const seen = new Set<string>();
    return models.flatMap((m) =>
      m.lettered.filter((e) => !seen.has(`${e.scope}/${e.key}`) && seen.add(`${e.scope}/${e.key}`)).map((e) => ({ ...e, letter: models.length === 1 && m.asLetters ? e.letter : undefined }))
    );
  }, [models]);
  const checks = useMemo(() => {
    const seen = new Set<string>();
    return models.flatMap((m) => m.checks).filter((c) => !seen.has(c.text) && seen.add(c.text));
  }, [models]);

  const copy = async () => {
    try {
      await copyModel(models);
      setStatus("Copied. Paste into Word, Google Docs or Pages.");
    } catch {
      setStatus("Couldn't copy. Try Download .docx instead.");
    }
  };

  const download = () => {
    if (!models.length) return;
    downloadBlob(new Blob([modelToDocx(models) as Uint8Array<ArrayBuffer>], { type: DOCX_MIME }), exportFileName(models[0].passageRef));
    setStatus("Downloaded.");
  };

  return (
    <PanelLayout
      status={status}
      options={
        <>
          <SharedGroups
            group={group}
            layers={layers}
            choices={choices}
            set={setChoice}
            boxes="Indents"
            layersHint={layers.layerIds.length > 1 && <span className="text-xs text-body dark:text-bodydark">One table per layer.</span>}
            outlines={{
              // Only when some word has an outline colour (else the choice changes nothing).
              wordBorders: outlined ? { value: own.wordBorders, set: (v) => set("wordBorders", v) } : undefined,
              outlineMark: { value: own.outlineMark, set: (v) => set("outlineMark", v) },
              marksOnly: own.app === "gdocs",
            }}
            names={{ colours: toName, drafts, setDrafts, onSpot: setSpot }}
            keyed={models.some((m) => m.key.length > 0)}
          />
          <LayoutGroup
            group={group("layout")}
            credit={{ value: own.credit, set: (v) => set("credit", v) }}
            summary={summaryOf(own.style === "sbl" ? "SBL references" : "Sage references", choices.titles && own.untitledStanzas === "numbered" && "Stanzas numbered", own.app === "gdocs" ? "For Google Docs" : "For Word")}
          >
            <Section label="Made for">
              <Segmented label="Made for" value={own.app} onChange={(v) => set("app", v)} options={[{ value: "word", label: "Word, Pages" }, { value: "gdocs", label: "Google Docs" }]} />
              <span className="text-xs leading-snug text-body dark:text-bodydark">
                {own.app === "gdocs" ? (
                  "Hebrew in Noto Serif Hebrew, which Google Docs has. Google Docs can't box a word or colour an underline, so word outlines become coloured marks (see Colours)."
                ) : (
                  <>
                    Also LibreOffice. Hebrew in SBL Hebrew: install it on the computer that opens the file,{" "}
                    <a href={SBL_HEBREW_URL} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">get SBL Hebrew</a> (free).
                  </>
                )}
              </span>
            </Section>
            <Section label="References">
              <Segmented label="References" value={own.style} onChange={(v) => set("style", v)} options={[{ value: "sbl", label: "SBL  Ps 1:1" }, { value: "sage", label: "Sage  Ps. 1.1" }]} />
            </Section>
            {choices.titles && (
              <Toggle label="Number untitled stanzas" checked={own.untitledStanzas === "numbered"} onChange={(v) => set("untitledStanzas", v ? "numbered" : "none")} />
            )}
          </LayoutGroup>
          <Checks checks={checks} />
        </>
      }
      preview={
        <div className="mx-auto max-w-[680px] overflow-x-auto rounded-lg bg-white p-4 shadow-[0_8px_24px_-8px_rgba(16,24,40,0.18)] ring-1 ring-black/5 sm:p-8">
          <Preview models={models} spot={spot} />
        </div>
      }
      actions={
        <>
          <button type="button" onClick={copy} disabled={!models.length} className={secondaryButton}>
            Copy for Word
          </button>
          <button type="button" onClick={download} disabled={!models.length} className={primaryButton}>
            Download .docx
          </button>
        </>
      }
    />
  );
};

export default TablePanel;
