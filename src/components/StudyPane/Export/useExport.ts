import { useContext, useMemo, useState } from "react";

import { FormatContext } from "../index";
import type { StudyData } from "@/lib/data";
import { BoxDisplayStyle } from "@/lib/types";
import { useUserPreferences } from "@/components/Settings/UserPreferencesProvider";
import { buildStudyView } from "@/lib/export/study";
import { withDrafts, type Drafts } from "./ColourNames";
import type { Exclude } from "./LayerPicker";
import { choicesFor, setShared, type ExportSettings, type ShowChoices, type Update } from "./settings";

/*
  What the outputs share in the export window: the chosen layers and
  strophes, what to show (with each output's defaults), and, for the
  picture and the slides, the study laid out as it looks in Sela, with the
  colours to name for its key.
*/

/** The chosen layers (in the study's order) and strophes, and their setters. */
export type Layers = { layerIds: number[]; toggle: (id: number) => void; exclude: Exclude; setExclude: (f: (e: Exclude) => Exclude) => void };

export const useLayers = (settings: ExportSettings, update: Update): Layers => {
  const { ctxLayers, ctxActiveLayerId } = useContext(FormatContext);
  const layerIds = useMemo(
    () => ctxLayers.map((l) => l.id).filter((id) => (settings.layerIds ?? [ctxActiveLayerId]).includes(id)),
    [ctxLayers, settings.layerIds, ctxActiveLayerId]
  );
  return {
    layerIds,
    // A different set of layers starts the slides from the first again.
    toggle: (id) =>
      update((s) => ({ ...s, layerIds: layerIds.includes(id) ? layerIds.filter((x) => x !== id) : [...layerIds, id], slides: { ...s.slides, slide: 0 } })),
    exclude: settings.exclude,
    setExclude: (f) => update((s) => ({ ...s, exclude: f(s.exclude) })),
  };
};

/** An output's choices of what to show: its defaults, then the user's choices; and the setter (shared by all outputs). */
export const useChoices = (settings: ExportSettings, update: Update, defaults: Parameters<typeof choicesFor>[1]) => {
  const { ctxBoxDisplayConfig } = useContext(FormatContext);
  const choices = choicesFor(settings.shared, defaults, ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes);
  return { choices, set: setShared(update) };
};

/** The study laid out as it looks in Sela (for the picture and the slides), and the colours to name for its key. */
export const useStudyOutput = (study: StudyData, choices: ShowChoices, layers: Layers) => {
  const { ctxBibleData, ctxStudyMetadata, ctxStudyNotes, ctxLayers, ctxActiveLayerId, ctxWordsColorMap, ctxStudyBook } = useContext(FormatContext);
  const { vocalization: preferred } = useUserPreferences();
  const vocalization = choices.pointed ? (preferred === "consonants" ? "full" : preferred) : "consonants";
  const [drafts, setDrafts] = useState<Drafts>({});
  // The colour being named, lit up in the preview.
  const [spot, setSpot] = useState<string | null>(null);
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
        options: { ...choices, colourKey: true, exclude: layers.exclude, layerIds: layers.layerIds },
      }),
    [ctxBibleData, metadata, ctxStudyNotes, ctxLayers, ctxActiveLayerId, ctxWordsColorMap, ctxStudyBook, passage, vocalization, choices, layers.exclude, layers.layerIds]
  );

  // The colours to name, with their letters when colours are letters.
  const toName = view.colours.map((c) => ({ ...c, letter: view.letters[`${c.scope}/${c.key}`] }));
  if (choices.marks === "letters") toName.sort((a, b) => (a.letter ?? "").length - (b.letter ?? "").length || (a.letter ?? "").localeCompare(b.letter ?? ""));
  const unnamed = view.colours.filter((c) => !(metadata.colorLabels?.[c.scope]?.[c.key] ?? "").trim()).length;

  const checks: { ok: boolean; text: string }[] = [];
  if (!view.layers.length) checks.push({ ok: false, text: "Choose a layer" });
  if ((choices.colours || choices.highlights) && unnamed)
    checks.push({ ok: false, text: `${unnamed} ${unnamed === 1 ? "colour has" : "colours have"} no name, so ${unnamed === 1 ? "it stays" : "they stay"} out of the key` });

  return {
    view, title, passage, spot, checks,
    names: { colours: toName, drafts, setDrafts, onSpot: setSpot },
    keyed: view.colours.length > unnamed,
  };
};
