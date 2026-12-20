import { useContext, useEffect, useMemo, useRef, useState } from "react";

import { FormatContext } from "../index";
import { BoxDisplayStyle } from "@/lib/types";
import { readStropheNoteTitle } from "@/lib/counter";
import { DEFAULT_EXPORT_OPTIONS, buildExportModel, type ExportModel, type ExportOptions } from "@/lib/export/model";
import { layerNotes, passageForLayer, type Shown } from "@/lib/export/study";
import { DOCX_MIME, modelToDocx } from "@/lib/export/docx";
import { copyModel, modelToHtml } from "@/lib/export/clipboard";
import { Checks, Group, PanelLayout, Section, Segmented, Toggle, downloadBlob, fileStem, primaryButton, secondaryButton, summaryOf, useAccordion } from "./controls";
import LayerPicker, { useContentSummary, type Exclude } from "./LayerPicker";
import { withDrafts, type Drafts } from "./ColourNames";
import { ColoursGroup, LayoutGroup, ShowGroup } from "./OptionGroups";
import { revealSpot, spotStyle } from "./spotlight";
import { SBL_HEBREW_URL, hebrewFontFace } from "@/lib/export/slides";

/*
  Tables for a paper: one per chosen layer, with its stanzas, strophes and
  lines (all, or the strophes chosen), references, Hebrew and glosses, and
  (when asked) notes and a key. "Copy for Word" pastes real tables into Word,
  Google Docs or Pages; "Download .docx" gives a Word file with named styles.
  The menu matches Print / PDF and Slides: Layers, Show, Colours, Layout.
*/

/** The table's settings as the menu holds them (the model's options are worked out from them). */
export type TableState = Omit<ExportOptions, "colours" | "indents" | "gloss" | "hebrew"> & {
  words: Shown;
  /** The study's own colours (strophes and words). */
  ownColours: boolean;
  /** Motif and syntax highlights. */
  highlights: boolean;
  /** null until the user picks: as the study is shown in Sela (indents with uniform boxes). */
  indents: boolean | null;
};

export const DEFAULT_TABLE_STATE: TableState = {
  ...DEFAULT_EXPORT_OPTIONS,
  words: "both",
  ownColours: false,
  highlights: false,
  indents: null,
};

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

const TablePanel = ({ options, setOptions, setStatus, status, layerIds: chosen, setLayerIds, exclude, setExclude }: {
  options: TableState;
  setOptions: (f: (o: TableState) => TableState) => void;
  setStatus: (s: string) => void;
  status: string;
  /** null until the user picks: the layer open in Sela. One table per layer. */
  layerIds: number[] | null;
  setLayerIds: (ids: number[]) => void;
  exclude: Exclude;
  setExclude: (f: (e: Exclude) => Exclude) => void;
}) => {
  const { ctxBibleData, ctxStudyNotes, ctxActiveLayerId, ctxLayers, ctxStudyBook, ctxWordsColorMap, ctxStudyMetadata, ctxBoxDisplayConfig } = useContext(FormatContext);
  const set = <K extends keyof TableState>(k: K, v: TableState[K]) => setOptions((o) => ({ ...o, [k]: v }));
  // The chosen layers, in the study's order (the layer open in Sela until the user picks).
  const layerIds = useMemo(
    () => ctxLayers.map((l) => l.id).filter((id) => (chosen ?? [ctxActiveLayerId]).includes(id)),
    [ctxLayers, chosen, ctxActiveLayerId]
  );
  const toggleLayer = (id: number) => setLayerIds(layerIds.includes(id) ? layerIds.filter((x) => x !== id) : [...layerIds, id]);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [spot, setSpot] = useState<string | null>(null);
  const group = useAccordion("layers");
  const contentSummary = useContentSummary(layerIds, exclude);
  const labels = useMemo(() => withDrafts(ctxStudyMetadata, drafts).colorLabels, [ctxStudyMetadata, drafts]);
  const indents = options.indents ?? ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes;
  const coloured = options.ownColours || options.highlights;

  // What the model is asked for, from the menu's settings.
  const exportOptions: ExportOptions = useMemo(() => {
    const { words, ownColours: _o, highlights: _h, indents: _i, ...rest } = options;
    return { ...rest, colours: coloured ? "all" : "off", indents, gloss: words !== "hebrew", hebrew: words !== "gloss" };
  }, [options, coloured, indents]);

  // One table per chosen layer: Table 1, Table 2 …
  const models = useMemo(
    () =>
      layerIds.map((layerId, i) =>
        buildExportModel({
          passage: passageForLayer(ctxBibleData, ctxStudyMetadata, layerId, ctxActiveLayerId),
          book: ctxStudyBook,
          layerName: ctxLayers.length > 1 ? ctxLayers.find((l) => l.id === layerId)?.name : undefined,
          stropheTitle: (id) => readStropheNoteTitle(ctxStudyNotes, layerId, id),
          // As the word blocks show them: each colour from the highlight if it sets it, else the layer's own.
          highlights: options.highlights ? ctxWordsColorMap : new Map(),
          ownColours: options.ownColours,
          scope: String(layerId),
          labels,
          keySettings: ctxStudyMetadata.colorKey?.[String(layerId)],
          exclude: exclude[String(layerId)],
          number: i + 1,
          notes: layerNotes(ctxStudyNotes, layerId),
          options: exportOptions,
        })
      ),
    [layerIds, ctxBibleData, ctxStudyMetadata, ctxActiveLayerId, ctxStudyBook, ctxLayers, ctxStudyNotes, ctxWordsColorMap, options.highlights, options.ownColours, labels, exclude, exportOptions]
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
          <Group {...group("layers")} icon="content" label="Layers" summary={contentSummary}>
            <LayerPicker multiple selected={layerIds} onToggle={toggleLayer} exclude={exclude} setExclude={setExclude} />
            {layerIds.length > 1 && <span className="text-xs text-body dark:text-bodydark">One table per layer.</span>}
          </Group>
          <ShowGroup
            group={group("show")}
            words={{ value: options.words, set: (v) => set("words", v) }}
            pointed={{ value: options.pointed, set: (v) => set("pointed", v) }}
            titles={{ value: options.stanzaTitles || options.stropheTitles, set: (v) => setOptions((o) => ({ ...o, stanzaTitles: v, stropheTitles: v })) }}
            stropheNotes={{ value: options.stropheNotes, set: (v) => set("stropheNotes", v) }}
            layerNotes={{ value: options.layerNotes, set: (v) => set("layerNotes", v) }}
            boxes={{ value: indents, set: (v) => set("indents", v), label: "Indents" }}
          />
          <ColoursGroup
            group={group("colours")}
            colours={{ value: options.ownColours, set: (v) => set("ownColours", v) }}
            highlights={{ value: options.highlights, set: (v) => set("highlights", v) }}
            marks={{ value: options.marks, set: (v) => set("marks", v) }}
            letterStyle={{ value: options.letterStyle, set: (v) => set("letterStyle", v) }}
            // Only when some word has an outline colour (else the choice changes nothing).
            wordBorders={outlined ? { value: options.wordBorders, set: (v) => set("wordBorders", v) } : undefined}
            outlineMark={{ value: options.outlineMark ?? "dot", set: (v) => set("outlineMark", v) }}
            marksOnly={options.app === "gdocs"}
            names={{ colours: toName, drafts, setDrafts, onSpot: setSpot }}
            keyed={models.some((m) => m.key.length > 0)}
          />
          <LayoutGroup
            group={group("layout")}
            credit={{ value: options.credit, set: (v) => set("credit", v) }}
            summary={summaryOf(options.style === "sbl" ? "SBL references" : "Sage references", options.stanzaTitles && options.untitledStanzas === "numbered" && "Stanzas numbered", options.app === "gdocs" ? "For Google Docs" : "For Word")}
          >
            <Section label="Made for">
              <Segmented label="Made for" value={options.app ?? "word"} onChange={(v) => set("app", v)} options={[{ value: "word", label: "Word, Pages" }, { value: "gdocs", label: "Google Docs" }]} />
              <span className="text-xs leading-snug text-body dark:text-bodydark">
                {options.app === "gdocs" ? (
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
              <Segmented label="References" value={options.style} onChange={(v) => set("style", v)} options={[{ value: "sbl", label: "SBL  Ps 1:1" }, { value: "sage", label: "Sage  Ps. 1.1" }]} />
            </Section>
            {options.stanzaTitles && (
              <Toggle label="Number untitled stanzas" checked={options.untitledStanzas === "numbered"} onChange={(v) => set("untitledStanzas", v ? "numbered" : "none")} />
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
