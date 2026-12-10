'use client';

import { useState, createContext, useEffect, useRef, MutableRefObject, useCallback, useMemo } from "react";

import Header from "./Header";
import Passage from "./Passage";
import CloneStudyModal from '../Modals/CloneStudy';
import InfoPane from "./InfoPane";
import { Footer } from "./Footer";
import { LayoutContext, useStudyLayout } from "./Responsive/layout";
import PhoneHeader from "./Responsive/PhoneHeader";
import PhoneDock, { SIDE_PANEL } from "./Responsive/PhoneDock";

import { ColorData, ColorSource, PassageData, PassageStaticData, PassageProps, StropheProps, WordProps, StudyMetadata, StanzaMetadata, StropheMetadata, WordMetadata, LayerDef, WordMap } from '@/lib/data';
import { ColorActionType, InfoPaneActionType, StructureUpdateType, BoxDisplayStyle, BoxDisplayConfig, LanguageMode, NonEnglishDisplayMode } from "@/lib/types";
import { mergeData } from "@/lib/utils";
import { CounterMode } from "@/lib/counter";
import { updateMetadataInDb, setPracticeMode } from "@/lib/studyPersistence";
import InterfaceTour from "@/components/Tour/InterfaceTour";
import { tourForStudy } from "@/lib/tutorials/tours";
import type { PracticeState } from "@/lib/tutorials/practiceState";
import { PanelSectionsContext, type PanelSectionValue } from "./InfoPane/common/usePanelSection";
import { DEFAULT_COLOR_FILL, DEFAULT_BORDER_COLOR, DEFAULT_TEXT_COLOR, DEFAULT_LAYER_FILL, DEFAULT_LAYER_BORDER, DEFAULT_LAYER_TEXT, CLEAR_SWATCH, MIXED_COLOR, indicatorColor } from "@/lib/colors";
import { getPersonGenderNumberHighlightState, PersonGenderNumberCode } from "@/lib/personGenderNumber";
import { DEFAULT_VOCALIZATION, Vocalization } from "@/lib/vocalization";
import { useUserPreferences } from "@/components/Settings/UserPreferencesProvider";

export const DEFAULT_SCALE_VALUE: number = 1;
export { DEFAULT_COLOR_FILL, DEFAULT_BORDER_COLOR, DEFAULT_TEXT_COLOR } from "@/lib/colors";

export const INITIAL_LAYER_DEF: LayerDef = {
  id: 0,
  name: "Default",
  fill: DEFAULT_LAYER_FILL,
  border: DEFAULT_LAYER_BORDER,
  text: DEFAULT_LAYER_TEXT,
};

export type HistoryEntry = {
  metadata: StudyMetadata;
  wordsColorMap: Map<number, ColorData>;
  activeHighlightIds: Record<ColorSource, string | null>;
  highlightCache: Map<string, Map<number, ColorData | undefined>>;
};

export type HistorySnapshotOptions = {
  wordsColorMap?: Map<number, ColorData>;
  activeHighlightIds?: Record<ColorSource, string | null>;
  highlightCache?: Map<string, Map<number, ColorData | undefined>>;
};

export const cloneWordsColorMap = (map: Map<number, ColorData> = new Map()) =>
  new Map<number, ColorData>(
    Array.from(map.entries()).map(([wordId, color]) => [wordId, color ? { ...color } : color]),
  );

export const cloneHighlightCache = (
  cache: Map<string, Map<number, ColorData | undefined>> = new Map(),
) => {
  const clonedCache = new Map<string, Map<number, ColorData | undefined>>();
  cache.forEach((wordMap, key) => {
    clonedCache.set(
      key,
      new Map<number, ColorData | undefined>(
        Array.from(wordMap.entries()).map(([wordId, color]) => [
          wordId,
          color ? { ...color } : color,
        ]),
      ),
    );
  });
  return clonedCache;
};

export const FormatContext = createContext({
  ctxStudyId: "",
  ctxStudyMetadata: {} as StudyMetadata,
  ctxSetStudyMetadata: (arg: StudyMetadata) => {},
  ctxStudyNotes: "",
  ctxSetStudyNotes: (args: string) => {},
  ctxStudyBook: "" as string,
  ctxPassageProps: {} as PassageProps,
  ctxSetPassageProps: (arg: PassageProps) => {},
  ctxScaleValue: DEFAULT_SCALE_VALUE,
  ctxIsHebrew: false,
  ctxSetIsHebrew: (arg: boolean) => {},
  ctxSelectedWords: [] as WordProps[],
  ctxSetSelectedWords: (arg: WordProps[]) => {},
  ctxSelectedPersonGenderNumberCodes: [] as PersonGenderNumberCode[],
  ctxSetSelectedPersonGenderNumberCodes: (_arg: PersonGenderNumberCode[]) => {},
  ctxNumSelectedWords: 0 as number,
  ctxSetNumSelectedWords: (arg: number) => {},
  ctxSelectedStrophes: [] as StropheProps[],
  ctxSetSelectedStrophes: (arg: StropheProps[]) => {},
  ctxNumSelectedStrophes: 0 as number,
  ctxSetNumSelectedStrophes: (arg: number) => {},
  ctxNumSelectedLayers: 0 as number,
  ctxSetNumSelectedLayers: (arg: number) => {},
  ctxColorAction: {} as ColorActionType,
  ctxSetColorAction: (_arg: ColorActionType) => {},
  ctxSelectedColor: "" as string,
  ctxSetSelectedColor: (arg: string) => {},
  ctxColorFill: "" as string,
  ctxSetColorFill: (arg: string) => {},
  ctxBorderColor: "" as string,
  ctxSetBorderColor: (arg: string) => {},
  ctxTextColor: "" as string,
  ctxSetTextColor: (arg: string) => {},
  ctxBoxDisplayConfig: {} as BoxDisplayConfig,
  ctxIndentNum: {} as number,
  ctxSetIndentNum: (arg: number) => {},
  ctxInViewMode: false,
  ctxVocalization: DEFAULT_VOCALIZATION as Vocalization,
  ctxPracticeMode: false,
  ctxEditingWordId: null as number | null,
  ctxSetEditingWordId: (arg: number | null) => {},
  ctxStructureUpdateType: {} as StructureUpdateType,
  ctxSetStructureUpdateType: (arg: StructureUpdateType) => {},
  ctxActiveHighlightIds: { syntax: null, motif: null, structure: null, pausal: null } as Record<ColorSource, string | null>,
  ctxSetActiveHighlightId: (_source: ColorSource, _id: string | null) => {},
  ctxHighlightCacheRef: null as unknown as MutableRefObject<Map<string, Map<number, ColorData | undefined>>>,
  ctxWordsColorMap: {} as Map<number, ColorData>,
  ctxSetWordsColorMap: (arg: Map<number, ColorData>) => {},
  ctxHistory: [] as HistoryEntry[],
  ctxPointer: {} as number,
  ctxSetPointer: (arg: number) => {},
  ctxAddToHistory: (metadata: StudyMetadata, options?: HistorySnapshotOptions) => {},
  ctxLanguageMode: {} as LanguageMode,
  ctxSetLanguageMode: (arg: LanguageMode) => {},
  ctxNonEnglishDisplayMode: NonEnglishDisplayMode.Hebrew,
  ctxSetNonEnglishDisplayMode: (arg: NonEnglishDisplayMode) => {},
  ctxInTextCounterOn: false,
  ctxSetInTextCounterOn: (arg: boolean) => {},
  ctxCounterMode: "words" as CounterMode,
  ctxSetCounterMode: (arg: CounterMode) => {},
  ctxSelectedSoundChipIds: [] as string[],
  ctxSetSelectedSoundChipIds: (arg: string[]) => {},
  ctxHighlightedSoundChipIds: [] as string[],
  ctxSetHighlightedSoundChipIds: (arg: string[]) => {},
  ctxSoundHighlightEnabled: false,
  ctxSetSoundHighlightEnabled: (arg: boolean) => {},
  ctxSelectedLetterChipIds: [] as string[],
  ctxSetSelectedLetterChipIds: (arg: string[]) => {},
  ctxHighlightedLetterChipIds: [] as string[],
  ctxSetHighlightedLetterChipIds: (arg: string[]) => {},
  ctxLetterHighlightEnabled: false,
  ctxSetLetterHighlightEnabled: (arg: boolean) => {},
  ctxNoteBox: undefined as undefined|DOMRect,
  ctxSetNoteBox: (arg: undefined|DOMRect) => {},
  /** Bumped to close every strophe's open note (the tutorial, between steps). */
  ctxCloseNotesKey: 0,
  ctxNoteMerge: true,
  ctxSetNoteMerge: (arg: boolean) => {},
  ctxActiveNotesPane: null as "heb" | "eng" | null,
  ctxSetActiveNotesPane: (arg: "heb" | "eng" | null) => {},
  ctxStropheNoteBtnOn: false,
  ctxSetStropheNoteBtnOn: (arg: boolean) => {},
  ctxReadmeBtnOn: false,
  ctxSetReadmeBtnOn: (arg: boolean) => {},
  ctxLayers: [INITIAL_LAYER_DEF] as LayerDef[],
  ctxSetLayers: (_arg: LayerDef[]) => {},
  ctxActiveLayerId: 0,
  ctxSwitchLayer: (_id: number) => {},
  ctxCreateLayer: (_layer: LayerDef) => {},
  ctxDeleteLayer: (_id: number) => {},
  ctxCurrentSpokenWordIds: [] as number[],
  ctxSetCurrentSpokenWordIds: (_arg: number[]) => {},
  // Accent "portion" words (cross-word lead words) tied to the current Structure
  // selection; they receive a matching border when a fill color is applied.
  ctxAccentBorderWordIds: [] as number[],
  ctxSetAccentBorderWordIds: (_arg: number[]) => {}
});

// Clone a word map for a new layer, dropping colour and strophe-note data while
// keeping structural metadata (line/strophe/stanza divisions, indentation, etc.).
const cloneWordMapWithoutColorAndNotes = (words: WordMap): WordMap => {
  const result: WordMap = {};
  for (const key of Object.keys(words)) {
    const id = Number(key);
    const { color, stropheMd, stanzaMd, ...rest } = words[id];
    // Keep structural divisions (stanzaDiv, stropheDiv, lineBreak, indent) but
    // strip user-authored content: color, stanza title, strophe color/notes.
    const cloned: WordMetadata = structuredClone(rest);
    cloned.stanzaMd = structuredClone({
      expanded: stanzaMd?.expanded,
    });
    if (stropheMd) {
      const { color: _stropheColor, notes: _stropheNotes, ...stropheRest } = stropheMd;
      cloned.stropheMd = structuredClone(stropheRest);
    }
    result[id] = cloned;
  }
  return result;
};

const StudyPane = ({
  passageData, inViewMode, isDemo = false, practiceMode = false
}: {
  passageData: PassageStaticData, // heb word data
  inViewMode: boolean;
  isDemo?: boolean;
  // Practice mode: a non-owner using every tool on a tutorial study. Nothing
  // is saved (see lib/studyPersistence) and the guided tour runs.
  practiceMode?: boolean;
}) => {
  // Set during render so it is in place before any child component saves.
  setPracticeMode(practiceMode);

  const [passageProps, setPassageProps] = useState<PassageProps>({ stanzaProps: [], stanzaCount: 0, stropheCount: 0 });

  // --- Layer initialisation (migration-safe) ---
  const rawMetadata = passageData.study.metadata;
  const _initialLayerDefs: LayerDef[] = rawMetadata.layerDefs ?? [INITIAL_LAYER_DEF];
  const _initialActiveLayerId: number = rawMetadata.activeLayerId ?? 0;
  // The active layer's words are always authoritative in studyMetadata.words.
  const _initialLayerWordMaps: Record<string, WordMap> = {
    ...(rawMetadata.layerWordMaps ?? {}),
    [String(_initialActiveLayerId)]: rawMetadata.words ?? {},
  };
  const _initialStudyMetadata: StudyMetadata = {
    ...rawMetadata,
    layerDefs: _initialLayerDefs,
    layerWordMaps: _initialLayerWordMaps,
    activeLayerId: _initialActiveLayerId,
  };

  const [studyMetadata, setStudyMetadata] = useState<StudyMetadata>(_initialStudyMetadata);
  const [layerDefs, setLayerDefs] = useState<LayerDef[]>(_initialLayerDefs);
  const [activeLayerId, setActiveLayerId] = useState<number>(_initialActiveLayerId);

  // Ref kept current so callbacks can read latest metadata without stale closures.
  const studyMetadataRef = useRef<StudyMetadata>(_initialStudyMetadata);
  useEffect(() => { studyMetadataRef.current = studyMetadata; }, [studyMetadata]);

  const [studyNotes, setStudyNotes] = useState<string>(passageData.study.notes);
  const [scaleValue, setScaleValue] = useState(passageData.study.metadata?.scaleValue || DEFAULT_SCALE_VALUE);
  const [isHebrew, setHebrew] = useState(false);

  const [numSelectedWords, setNumSelectedWords] = useState(0);
  const [selectedWords, setSelectedWords] = useState<WordProps[]>([]);
  const [selectedPersonGenderNumberCodes, setSelectedPersonGenderNumberCodes] = useState<PersonGenderNumberCode[]>([]);
  const [selectedStrophes, setSelectedStrophes] = useState<StropheProps[]>([]);
  const [numSelectedStrophes, setNumSelectedStrophes] = useState(0);
  const [numSelectedLayers, setNumSelectedLayers] = useState(0);

  const [colorAction, setColorAction] = useState(ColorActionType.none);
  const [selectedColor, setSelectedColor] = useState("");

  // Toolbar colour indicators: a stored colour, CLEAR_SWATCH ("No color") or
  // MIXED_COLOR when the selection differs.
  const [colorFill, setColorFill] = useState(CLEAR_SWATCH);
  const [borderColor, setBorderColor] = useState(CLEAR_SWATCH);
  const [textColor, setTextColor] = useState(CLEAR_SWATCH);
  const [boxDisplayConfig, setBoxDisplayConfig] = useState<BoxDisplayConfig>({ style: BoxDisplayStyle.box });
  const [indentNum, setIndentNum] = useState(0);

  const [infoPaneAction, setInfoPaneAction] = useState(InfoPaneActionType.none);

  // The user's vocalization choice (display only; every panel still analyses
  // the full pointing).
  const { vocalization } = useUserPreferences();
  const [openSections, setOpenSections] = useState<Record<string, PanelSectionValue>>({});
  const panelSections = useMemo(() => ({ open: openSections, setOpen: setOpenSections }), [openSections]);
  const [infoPaneWidth, setInfoPaneWidth] = useState(360);

  // Phone, tablet or desktop layout (see Responsive/layout). Desktop is the
  // original screen; the others measure their header and bottom bar so the
  // passage starts below one and scrolls clear of the other.
  const layout = useStudyLayout();
  const [headerHeight, setHeaderHeight] = useState(108);
  const [dockHeight, setDockHeight] = useState(76);
  useEffect(() => {
    if (layout.mode === "desktop" || layout.mode === "phone") return;
    const header = document.getElementById("selaHeader");
    if (!header) return;
    const report = () => setHeaderHeight(header.offsetHeight);
    report();
    const observer = new ResizeObserver(report);
    observer.observe(header);
    return () => observer.disconnect();
  }, [layout.mode]);
  const [structureUpdateType, setStructureUpdateType] = useState(StructureUpdateType.none);
  const [initialPgnHighlight] = useState(() =>
    getPersonGenderNumberHighlightState(_initialStudyMetadata, passageData.bibleData),
  );
  const [wordsColorMap, setWordsColorMap] = useState<Map<number, ColorData>>(
    initialPgnHighlight?.wordsColorMap ?? new Map(),
  );
  const [activeHighlightIds, setActiveHighlightIds] = useState<Record<ColorSource, string | null>>({
    syntax: initialPgnHighlight?.highlightId ?? null,
    motif: null,
    structure: null,
    pausal: null,
  });
  const highlightCacheRef = useRef<Map<string, Map<number, ColorData | undefined>>>(
    initialPgnHighlight
      ? new Map([[`syntax::${initialPgnHighlight.highlightId}`, initialPgnHighlight.originalColors]])
      : new Map(),
  );

  const snapshotHistoryEntry = (
    metadata: StudyMetadata,
    options?: HistorySnapshotOptions,
  ): HistoryEntry => ({
    metadata: structuredClone(metadata),
    wordsColorMap: cloneWordsColorMap(options?.wordsColorMap ?? wordsColorMap),
    activeHighlightIds: options?.activeHighlightIds
      ? { ...options.activeHighlightIds }
      : { ...activeHighlightIds },
    highlightCache: cloneHighlightCache(options?.highlightCache ?? highlightCacheRef.current),
  });

  const [cloneStudyOpen, setCloneStudyOpen] = useState(false);

  const [history, setHistory] = useState<HistoryEntry[]>([
    snapshotHistoryEntry(passageData.study.metadata),
  ]);
  const [pointer, setPointer] = useState(0);

  // set default language to English
  const [languageMode, setLanguageMode] = useState<LanguageMode>(LanguageMode.English);
  const [nonEnglishDisplayMode, setNonEnglishDisplayMode] = useState<NonEnglishDisplayMode>(
    NonEnglishDisplayMode.Hebrew,
  );
  const [inTextCounterOn, setInTextCounterOn] = useState(false);
  const [counterMode, setCounterMode] = useState<CounterMode>("words");
  const [editingWordId, setEditingWordId] = useState<number | null>(null);
  const [selectedSoundChipIds, setSelectedSoundChipIds] = useState<string[]>([]);
  const [highlightedSoundChipIds, setHighlightedSoundChipIds] = useState<string[]>([]);
  const [soundHighlightEnabled, setSoundHighlightEnabled] = useState(false);
  const [selectedLetterChipIds, setSelectedLetterChipIds] = useState<string[]>([]);
  const [highlightedLetterChipIds, setHighlightedLetterChipIds] = useState<string[]>([]);
  const [letterHighlightEnabled, setLetterHighlightEnabled] = useState(false);
  const [accentBorderWordIds, setAccentBorderWordIds] = useState<number[]>([]);

  const [noteBox, setNoteBox] = useState(undefined as undefined|DOMRect);
  // Each strophe keeps whether its note is open; bumping this closes them all.
  const [closeNotesKey, setCloseNotesKey] = useState(0);
  const [noteMerge, setNoteMerge] = useState(true);
  const [activeNotesPane, setActiveNotesPane] = useState<"heb" | "eng" | null>(null);
  const [stropheNoteBtnOn, setStropheNoteBtnOn] = useState(false);
  const [readmeBtnOn, setReadmeBtnOn] = useState(false);
  const [currentSpokenWordIds, setCurrentSpokenWordIds] = useState<number[]>([]);

  const addToHistory = (
    updatedMetadata: StudyMetadata,
    options?: HistorySnapshotOptions,
  ) => { 
    const newHistory = history.slice(0, pointer + 1);
    newHistory.push(snapshotHistoryEntry(updatedMetadata, options));
    setHistory(newHistory);
    setPointer(pointer + 1);
  };

  // Commit a layer-level metadata change. `undoable` controls whether this creates
  // a new history step (true, e.g. deletion) or simply keeps the current history
  // entry in sync with the latest state (false, e.g. switching, renaming, recolouring).
  // Defined as a plain function (not memoized) so it always reads fresh history/pointer.
  const commitLayerState = (
    updated: StudyMetadata,
    undoable: boolean,
    options?: HistorySnapshotOptions,
  ) => {
    setStudyMetadata(updated);
    setLayerDefs(updated.layerDefs ?? []);
    setActiveLayerId(updated.activeLayerId ?? 0);
    if (undoable) {
      addToHistory(updated, options);
    } else {
      setHistory((prev) => {
        const copy = prev.slice();
        copy[pointer] = snapshotHistoryEntry(updated, options);
        return copy;
      });
    }
    updateMetadataInDb(passageData.study.id, updated);
  };

  const loadLayerHighlightState = (metadata: StudyMetadata): HistorySnapshotOptions => {
    const saved = getPersonGenderNumberHighlightState(metadata, passageData.bibleData);
    const nextColors = saved?.wordsColorMap ?? new Map<number, ColorData>();
    const nextActiveIds = { syntax: saved?.highlightId ?? null, motif: null, structure: null, pausal: null };
    const nextCache = saved
      ? new Map([[`syntax::${saved.highlightId}`, saved.originalColors]])
      : new Map<string, Map<number, ColorData | undefined>>();
    setWordsColorMap(nextColors);
    setActiveHighlightIds(nextActiveIds);
    highlightCacheRef.current = nextCache;
    setSelectedPersonGenderNumberCodes([]);
    return { wordsColorMap: nextColors, activeHighlightIds: nextActiveIds, highlightCache: nextCache };
  };

  // Switch the active layer: saves the current layer's words then loads the new layer's words.
  const switchLayer = (newId: number) => {
    if (newId === activeLayerId) return;
    const current = studyMetadataRef.current;
    const updatedLayerWordMaps: Record<string, WordMap> = {
      ...(current.layerWordMaps ?? {}),
      [String(activeLayerId)]: current.words,
    };
    const newWords: WordMap = updatedLayerWordMaps[String(newId)] ?? {};
    const updated: StudyMetadata = {
      ...current,
      words: newWords,
      layerWordMaps: updatedLayerWordMaps,
      activeLayerId: newId,
      layerDefs,
    };
    commitLayerState(updated, false, loadLayerHighlightState(updated));
  };

  // Update the layer definitions (name/colour changes, reorder). Undoable so the
  // toolbar Undo button can revert layer colour and name changes.
  const handleSetLayers = (newLayers: LayerDef[]) => {
    const current = studyMetadataRef.current;
    // Skip no-op updates (e.g. rename commits fire on both Enter and blur) so we
    // don't pollute the undo history with duplicate entries.
    if (JSON.stringify(current.layerDefs) === JSON.stringify(newLayers)) return;
    const updated: StudyMetadata = { ...current, layerDefs: newLayers };
    commitLayerState(updated, true);
  };

  // Create a new layer, copying the current layer's structural metadata (divisions,
  // indentation, etc.) but not its colour or notes.
  const createLayer = (newLayer: LayerDef) => {
    const current = studyMetadataRef.current;
    const seededWords = cloneWordMapWithoutColorAndNotes(current.words);
    const updatedLayerWordMaps: Record<string, WordMap> = {
      ...(current.layerWordMaps ?? {}),
      [String(activeLayerId)]: current.words,
      [String(newLayer.id)]: seededWords,
    };
    const updated: StudyMetadata = {
      ...current,
      words: seededWords,
      layerWordMaps: updatedLayerWordMaps,
      layerDefs: [...layerDefs, newLayer],
      activeLayerId: newLayer.id,
    };
    commitLayerState(updated, false, loadLayerHighlightState(updated));
  };

  // Delete a layer. This IS undoable: the pre-deletion state lives at history[pointer],
  // so pressing undo restores the removed layer (and its metadata).
  const deleteLayer = (id: number) => {
    if (layerDefs.length <= 1) return; // always keep at least one layer
    const current = studyMetadataRef.current;
    const newLayerDefs = layerDefs.filter((l) => l.id !== id);
    const newLayerWordMaps: Record<string, WordMap> = {
      ...(current.layerWordMaps ?? {}),
      [String(activeLayerId)]: current.words,
    };
    delete newLayerWordMaps[String(id)];

    let newActiveId = current.activeLayerId ?? activeLayerId;
    let newWords = current.words;
    if (newActiveId === id) {
      newActiveId = newLayerDefs[0].id;
      newWords = newLayerWordMaps[String(newActiveId)] ?? {};
    }

    const updated: StudyMetadata = {
      ...current,
      words: newWords,
      layerWordMaps: newLayerWordMaps,
      layerDefs: newLayerDefs,
      activeLayerId: newActiveId,
    };
    if (updated.personGenderNumberHighlights) {
      updated.personGenderNumberHighlights = { ...updated.personGenderNumberHighlights };
      delete updated.personGenderNumberHighlights[String(id)];
    }
    commitLayerState(updated, true, newActiveId !== (current.activeLayerId ?? activeLayerId)
      ? loadLayerHighlightState(updated)
      : undefined);
  };

  // Keep the layer UI state in sync when studyMetadata is replaced wholesale
  // (e.g. by undo/redo, which only sets studyMetadata).
  useEffect(() => {
    if (studyMetadata.layerDefs && studyMetadata.layerDefs !== layerDefs) {
      setLayerDefs(studyMetadata.layerDefs);
    }
    if (typeof studyMetadata.activeLayerId === "number" && studyMetadata.activeLayerId !== activeLayerId) {
      setActiveLayerId(studyMetadata.activeLayerId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studyMetadata]);

  useEffect(() => {
    if (languageMode === LanguageMode.Parallel && stropheNoteBtnOn) {
      setStropheNoteBtnOn(false);
    }
  }, [languageMode, stropheNoteBtnOn]);

  // Suppress Cmd+A / Ctrl+A when focus is NOT inside an editable element so the
  // browser doesn't select all HTML. The shortcut still works natively inside
  // text editors, inputs, and contenteditable regions.
  useEffect(() => {
    const suppressSelectAll = (event: KeyboardEvent) => {
      if (!(event.ctrlKey && event.key === "a") && !(event.metaKey && event.key === "a")) return;
      const target = event.target as HTMLElement;
      if (target.isContentEditable) return;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      if (target.closest('[contenteditable]')) return;
      event.preventDefault();
    };
    document.addEventListener("keydown", suppressSelectAll);
    return () => document.removeEventListener("keydown", suppressSelectAll);
  }, []);

  const updateActiveHighlightId = useCallback(
    (source: ColorSource, highlightId: string | null) => {
      setActiveHighlightIds((prev) => {
        if (prev[source] === highlightId) {
          return prev;
        }
        return { ...prev, [source]: highlightId };
      });
    },
    [],
  );

  useEffect(() => {
    // One value per kind across the selection: the shared colour,
    // CLEAR_SWATCH if none of them has one, or MIXED_COLOR if they differ.
    const summarize = (colors: (ColorData | undefined)[], kind: "fill" | "border" | "text") => {
      const values = new Set(colors.map((color) => indicatorColor(color?.[kind], kind)));
      return values.size === 1 ? [...values][0] : MIXED_COLOR;
    };
    const showColors = (colors: (ColorData | undefined)[]) => {
      setColorFill(summarize(colors, "fill"));
      setBorderColor(summarize(colors, "border"));
      setTextColor(summarize(colors, "text"));
    };

    if (selectedWords.length > 0) {
      showColors(selectedWords.map((word) =>
        wordsColorMap.get(word.wordId) ?? studyMetadata.words[word.wordId]?.color));
      return;
    }

    if (selectedStrophes.length > 0) {
      showColors(selectedStrophes.map((strophe) => {
        const firstWordId = strophe.lines.at(0)?.words.at(0)?.wordId;
        return (firstWordId !== undefined
          ? studyMetadata.words[firstWordId]?.stropheMd?.color
          : undefined) ?? strophe.metadata?.color;
      }));
      return;
    }

    // When a layer is selected for colouring, reflect its colours in the
    // palette (consistent with word/strophe selection).
    if (numSelectedLayers > 0) {
      const activeLayer = layerDefs.find((l) => l.id === activeLayerId);
      if (activeLayer) {
        setColorFill(indicatorColor(activeLayer.fill, "fill"));
        setBorderColor(activeLayer.border && activeLayer.border !== CLEAR_SWATCH ? activeLayer.border.toUpperCase() : CLEAR_SWATCH);
        setTextColor(indicatorColor(activeLayer.text, "text"));
        return;
      }
    }
    setColorFill(CLEAR_SWATCH);
    setBorderColor(CLEAR_SWATCH);
    setTextColor(CLEAR_SWATCH);

  }, [selectedWords, selectedStrophes, wordsColorMap, studyMetadata, numSelectedLayers, layerDefs, activeLayerId]);

  const formatContextValue = {
    ctxStudyId: passageData.study.id,
    ctxStudyMetadata: studyMetadata,
    ctxSetStudyMetadata: setStudyMetadata,
    ctxStudyNotes: studyNotes,
    ctxSetStudyNotes: setStudyNotes,
    ctxStudyBook: passageData.study.book,
    ctxPassageProps: passageProps,
    ctxSetPassageProps: setPassageProps,
    ctxScaleValue: scaleValue,
    ctxIsHebrew: isHebrew,
    ctxSetIsHebrew: setHebrew,
    ctxSelectedWords: selectedWords,
    ctxSetSelectedWords: setSelectedWords,
    ctxSelectedPersonGenderNumberCodes: selectedPersonGenderNumberCodes,
    ctxSetSelectedPersonGenderNumberCodes: setSelectedPersonGenderNumberCodes,
    ctxNumSelectedWords: numSelectedWords,
    ctxSetNumSelectedWords: setNumSelectedWords,
    ctxSelectedStrophes: selectedStrophes,
    ctxSetSelectedStrophes: setSelectedStrophes,
    ctxNumSelectedStrophes: numSelectedStrophes,
    ctxSetNumSelectedStrophes: setNumSelectedStrophes,
    ctxNumSelectedLayers: numSelectedLayers,
    ctxSetNumSelectedLayers: setNumSelectedLayers,
    ctxColorAction: colorAction,
    ctxSetColorAction: setColorAction,
    ctxSelectedColor: selectedColor,
    ctxSetSelectedColor: setSelectedColor,
    ctxColorFill: colorFill,
    ctxSetColorFill: setColorFill,
    ctxBorderColor: borderColor,
    ctxSetBorderColor: setBorderColor,
    ctxTextColor: textColor,
    ctxSetTextColor: setTextColor,
    ctxBoxDisplayConfig: boxDisplayConfig,
    ctxIndentNum: indentNum,
    ctxSetIndentNum: setIndentNum,
    ctxInViewMode: inViewMode,
    ctxVocalization: vocalization,
    ctxPracticeMode: practiceMode,
    ctxEditingWordId: editingWordId,
    ctxSetEditingWordId: setEditingWordId,
    ctxStructureUpdateType: structureUpdateType,
    ctxSetStructureUpdateType: setStructureUpdateType,
    ctxActiveHighlightIds: activeHighlightIds,
    ctxSetActiveHighlightId: updateActiveHighlightId,
    ctxHighlightCacheRef: highlightCacheRef,
    ctxWordsColorMap: wordsColorMap,
    ctxSetWordsColorMap: setWordsColorMap,
    ctxHistory: history,
    ctxPointer: pointer,
    ctxSetPointer: setPointer,
    ctxAddToHistory: addToHistory,
    ctxLanguageMode: languageMode,
    ctxSetLanguageMode: setLanguageMode,
    ctxNonEnglishDisplayMode: nonEnglishDisplayMode,
    ctxSetNonEnglishDisplayMode: setNonEnglishDisplayMode,
    ctxInTextCounterOn: inTextCounterOn,
    ctxSetInTextCounterOn: setInTextCounterOn,
    ctxCounterMode: counterMode,
    ctxSetCounterMode: setCounterMode,
    ctxSelectedSoundChipIds: selectedSoundChipIds,
    ctxSetSelectedSoundChipIds: setSelectedSoundChipIds,
    ctxHighlightedSoundChipIds: highlightedSoundChipIds,
    ctxSetHighlightedSoundChipIds: setHighlightedSoundChipIds,
    ctxSoundHighlightEnabled: soundHighlightEnabled,
    ctxSetSoundHighlightEnabled: setSoundHighlightEnabled,
    ctxSelectedLetterChipIds: selectedLetterChipIds,
    ctxSetSelectedLetterChipIds: setSelectedLetterChipIds,
    ctxHighlightedLetterChipIds: highlightedLetterChipIds,
    ctxSetHighlightedLetterChipIds: setHighlightedLetterChipIds,
    ctxLetterHighlightEnabled: letterHighlightEnabled,
    ctxSetLetterHighlightEnabled: setLetterHighlightEnabled,
    ctxNoteBox: noteBox,
    ctxSetNoteBox: setNoteBox,
    ctxCloseNotesKey: closeNotesKey,
    ctxNoteMerge: noteMerge,
    ctxSetNoteMerge: setNoteMerge,
    ctxActiveNotesPane: activeNotesPane,
    ctxSetActiveNotesPane: setActiveNotesPane,
    ctxStropheNoteBtnOn: stropheNoteBtnOn,
    ctxSetStropheNoteBtnOn: setStropheNoteBtnOn,
    ctxReadmeBtnOn: readmeBtnOn,
    ctxSetReadmeBtnOn: setReadmeBtnOn,
    ctxLayers: layerDefs,
    ctxSetLayers: handleSetLayers,
    ctxActiveLayerId: activeLayerId,
    ctxSwitchLayer: switchLayer,
    ctxCreateLayer: createLayer,
    ctxDeleteLayer: deleteLayer,
    ctxCurrentSpokenWordIds: currentSpokenWordIds,
    ctxSetCurrentSpokenWordIds: setCurrentSpokenWordIds,
    ctxAccentBorderWordIds: accentBorderWordIds,
    ctxSetAccentBorderWordIds: setAccentBorderWordIds
  };

  useEffect(() => {

    // merge custom metadata with bible data
    let initPassageProps : PassageProps = mergeData(
      passageData.bibleData,
      studyMetadata,
      { useSourceStanzaBreaks: readmeBtnOn }
    );
    setPassageProps(initPassageProps);
    
    // Handle migration from old BoxDisplayStyle enum to new BoxDisplayConfig
    let boxConfig = studyMetadata.boxStyle;
    if (boxConfig && typeof boxConfig === 'number') {
      // This is the old enum format, convert it
      const oldStyle = boxConfig as any; // BoxDisplayStyle enum
      if (oldStyle === 0) { // noBox
        boxConfig = { style: BoxDisplayStyle.noBox };
      } else if (oldStyle === 1) { // box
        boxConfig = { style: BoxDisplayStyle.box };
      } else if (oldStyle === 2) { // uniformBoxes
        boxConfig = { style: BoxDisplayStyle.uniformBoxes };
      }
      // Update the metadata with the new format
      studyMetadata.boxStyle = boxConfig;
      if (!inViewMode) {
        updateMetadataInDb(passageData.study.id, studyMetadata);
      }
    }
    
    setBoxDisplayConfig(boxConfig || { style: BoxDisplayStyle.box });
    setLanguageMode(studyMetadata.lang || LanguageMode.English);
    setNonEnglishDisplayMode(
      studyMetadata.nonEnglishDisplayMode ?? NonEnglishDisplayMode.Hebrew,
    );
  
  }, [passageData.bibleData, studyMetadata, readmeBtnOn]);

  // Initialise metadata for studies that have no `words` map yet. This runs as
  // an effect (never during render) to avoid setState-in-render, and only
  // persists for owners — read-only viewers must not write to the DB.
  useEffect(() => {
    if (!passageData.study.metadata.words) {
      const emptyStudyMetadata: StudyMetadata = { words: {} };
      passageData.study.metadata = emptyStudyMetadata;
      setStudyMetadata(emptyStudyMetadata);
      setPointer(0);
      if (!inViewMode) {
        updateMetadataInDb(passageData.study.id, emptyStudyMetadata);
      }
    }
  }, [passageData.study, inViewMode]);

  /*
    Practice mode: the tutorial saves the study state at the start of each step
    and puts it back on Back or after a reload (practice changes are never
    saved to the database). Restoring works like undo: replacing the metadata
    also resets language, box style, layers and structure.
  */
  const capturePracticeState = (): PracticeState => ({
    metadata: structuredClone(studyMetadata),
    notes: studyNotes,
    notesOn: stropheNoteBtnOn,
    infoPaneAction,
    openSections: { ...openSections },
    selectedWordIds: selectedWords.map((w) => w.wordId),
    selectedStropheIds: selectedStrophes.map((sp) => sp.stropheId),
    highlights: {
      activeHighlightIds: { ...activeHighlightIds },
      wordsColorMap: Array.from(cloneWordsColorMap(wordsColorMap).entries()),
      highlightCache: Array.from(cloneHighlightCache(highlightCacheRef.current).entries()).map(
        ([key, colors]) => [key, Array.from(colors.entries())] as [string, [number, ColorData | undefined][]],
      ),
    },
  });

  // A restored selection is put back once the passage has been rebuilt from
  // the restored metadata (selections refer to the rebuilt words and strophes).
  const pendingSelectionRef = useRef<{ words: number[]; strophes: number[] } | null>(null);
  useEffect(() => {
    const pending = pendingSelectionRef.current;
    if (!pending) return;
    pendingSelectionRef.current = null;
    const strophes = passageProps.stanzaProps.flatMap((st) => st.strophes);
    const words = strophes.flatMap((sp) => sp.lines.flatMap((l) => l.words));
    const pickedWords = pending.words.flatMap((id) => words.filter((w) => w.wordId === id).slice(0, 1));
    const pickedStrophes = pending.strophes.flatMap((id) => strophes.filter((sp) => sp.stropheId === id).slice(0, 1));
    setSelectedWords(pickedWords);
    setNumSelectedWords(pickedWords.length);
    setSelectedStrophes(pickedStrophes);
    setNumSelectedStrophes(pickedStrophes.length);
  }, [passageProps]);

  const restorePracticeState = (state: PracticeState) => {
    const metadata = structuredClone(state.metadata);
    if (!metadata.words) metadata.words = {};
    const noHighlights = { syntax: null, motif: null, structure: null, pausal: null };
    const highlightIds = state.highlights ? { ...noHighlights, ...state.highlights.activeHighlightIds } : noHighlights;
    const colorMap = new Map<number, ColorData>(state.highlights?.wordsColorMap ?? []);
    const cache = new Map<string, Map<number, ColorData | undefined>>(
      (state.highlights?.highlightCache ?? []).map(([key, colors]) => [key, new Map(colors)]),
    );

    setSelectedWords([]);
    setNumSelectedWords(0);
    setSelectedStrophes([]);
    setNumSelectedStrophes(0);
    setEditingWordId(null);
    setColorAction(ColorActionType.none);
    setStructureUpdateType(StructureUpdateType.none);
    setWordsColorMap(colorMap);
    setActiveHighlightIds(highlightIds);
    highlightCacheRef.current = cache;
    pendingSelectionRef.current = { words: state.selectedWordIds ?? [], strophes: state.selectedStropheIds ?? [] };

    setStudyMetadata(metadata);
    setStudyNotes(state.notes);
    setNoteMerge(true); // re-read notes into the editors
    // An open note hides its strophe's words: close them all.
    setCloseNotesKey((k) => k + 1);
    setStropheNoteBtnOn(state.notesOn);
    setInfoPaneAction(state.infoPaneAction);
    // Older checkpoints have no accordion state: panels then open as they do by default.
    setOpenSections({ ...(state.openSections ?? {}) });

    // Undo history starts over from the restored state.
    setHistory([
      snapshotHistoryEntry(metadata, {
        wordsColorMap: colorMap,
        activeHighlightIds: highlightIds,
        highlightCache: cache,
      }),
    ]);
    setPointer(0);
  };

  return (

    <>
      <FormatContext.Provider value={formatContextValue}>
      <PanelSectionsContext.Provider value={panelSections}>

        <LayoutContext.Provider value={layout}>
        {/* Header */}
        {layout.mode === "phone" ? (
          <PhoneHeader
            study={passageData.study}
            setScaleValue={setScaleValue}
            setBoxStyle={setBoxDisplayConfig}
            setCloneStudyOpen={setCloneStudyOpen}
            onHeight={setHeaderHeight}
          />
        ) : (
        <Header
          study={passageData.study}
          setInfoPaneAction={setInfoPaneAction}
          infoPaneAction={infoPaneAction}
          setScaleValue={setScaleValue}
          setColorAction={setColorAction}
          setSelectedColor={setSelectedColor}
          setBoxStyle={setBoxDisplayConfig}
          setCloneStudyOpen={setCloneStudyOpen}
          isDemo={isDemo}
        />
        )}

        {/* Main Content */}
        <div
          // Phones scroll the whole page rather than an inner box, so the browser
          // can tuck its address bar and toolbar away as the reader scrolls.
          // (flex-none: the box grows with the passage, so its bottom padding,
          // the room for the floating bar, comes after the last line.)
          className={`relative flex ${layout.mode === "phone" ? "flex-none" : "flex-1 overflow-hidden"} ${layout.mode === "desktop" ? "pt-32 pb-14 max-[645px]:!pb-0" : ""}`}
          style={
            layout.mode === "desktop"
              ? undefined
              : {
                  paddingTop: headerHeight,
                  paddingBottom: layout.mode === "phone" ? dockHeight : 56,
                  // Sideways phone with a tool open: the passage keeps clear of the panel on the right.
                  paddingRight: layout.landscape && infoPaneAction !== InfoPaneActionType.none ? SIDE_PANEL : undefined,
                  paddingLeft: layout.landscape ? "env(safe-area-inset-left)" : undefined,
                }
          }
        >
          <main data-tour="passage-area" className={`flex flex-row ${layout.mode === "phone" ? "overflow-x-clip" : "overflow-y-auto overflow-x-auto h-full"} relative flex-1 ${languageMode == LanguageMode.Hebrew && nonEnglishDisplayMode == NonEnglishDisplayMode.Hebrew ? "hbFont" : ""}`}>
            {/* Scrollable Passage Pane */}
            <Passage bibleData={passageData.bibleData}/>
            {
            <CloneStudyModal
              // In practice mode the copy keeps what the visitor has done so far.
              originalStudy={practiceMode ? { ...passageData.study, metadata: studyMetadata, notes: studyNotes } : passageData.study}
              open={cloneStudyOpen}
              setOpen={setCloneStudyOpen}
            />
            }
          </main>

          {
              infoPaneAction !== InfoPaneActionType.none && layout.mode !== "phone" && (
                /* Scrollable Info Pane: beside the passage on desktop; a drawer or a
                   docked panel on tablets; beside the fold on an opened foldable */
                <InfoPane
                  infoPaneAction={infoPaneAction}
                  setInfoPaneAction={setInfoPaneAction}
                  infoPaneWidth={infoPaneWidth}
                  setInfoPaneWidth={setInfoPaneWidth}
                  variant={
                    layout.mode === "desktop"
                      ? "side"
                      : layout.mode === "tablet" && layout.fold !== "book"
                        ? "drawer"
                        : "docked"
                  }
                  fold={layout.fold === "book"}
                  top={headerHeight}
                  // Stop above the fixed footer, so the drawer's end can be scrolled into view.
                  bottom={56}
                />
              )
          }
        </div>

        {/* Footer, or on phones the bottom bar with the tools and selection actions */}
        {layout.mode === "phone" ? (
          <PhoneDock
            infoPaneAction={infoPaneAction}
            setInfoPaneAction={setInfoPaneAction}
            infoPaneWidth={infoPaneWidth}
            setInfoPaneWidth={setInfoPaneWidth}
            setColorAction={setColorAction}
            setSelectedColor={setSelectedColor}
            headerHeight={headerHeight}
            onHeight={setDockHeight}
          />
        ) : (
          <Footer/>
        )}

        {practiceMode && (
          <InterfaceTour
            tour={tourForStudy(passageData.study)}
            studyId={passageData.study.id}
            infoPaneAction={infoPaneAction}
            setCloneStudyOpen={setCloneStudyOpen}
            practice={{
              capture: capturePracticeState,
              restore: restorePracticeState,
              clearSelection: () => {
                // (Also drops a selection a restore was about to put back.)
                pendingSelectionRef.current = null;
                setSelectedWords([]);
                setNumSelectedWords(0);
                setSelectedStrophes([]);
                setNumSelectedStrophes(0);
                setEditingWordId(null);
                setColorAction(ColorActionType.none);
              },
              closeInfoPane: () => setInfoPaneAction(InfoPaneActionType.none),
              closeNotes: () => setCloseNotesKey((k) => k + 1),
              setLanguage: (language) => {
                // As the language switch does: on the metadata too (the passage
                // is rebuilt from it, and checkpoints keep it), not saved.
                const mode = language === "hebrew" ? LanguageMode.Hebrew : LanguageMode.English;
                studyMetadata.lang = mode;
                if (language === "hebrew") {
                  studyMetadata.nonEnglishDisplayMode = NonEnglishDisplayMode.Hebrew;
                  setNonEnglishDisplayMode(NonEnglishDisplayMode.Hebrew);
                }
                setLanguageMode(mode);
                // And on metadata a restore has just put in (reviewing a task).
                setStudyMetadata((m) =>
                  m.lang === mode && (language !== "hebrew" || m.nonEnglishDisplayMode === NonEnglishDisplayMode.Hebrew)
                    ? m
                    : { ...m, lang: mode, ...(language === "hebrew" ? { nonEnglishDisplayMode: NonEnglishDisplayMode.Hebrew } : {}) }
                );
              },
            }}
          />
        )}
        </LayoutContext.Provider>
      </PanelSectionsContext.Provider>
      </FormatContext.Provider>
    </>
  );

};

export default StudyPane;
