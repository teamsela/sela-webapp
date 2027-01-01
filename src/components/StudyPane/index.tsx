'use client';

import { useState, createContext, useEffect, useRef, MutableRefObject, useCallback, useMemo } from "react";

import Header from "./Header";
import Passage from "./Passage";
import CloneStudyModal from '../Modals/CloneStudy';
import InfoPane from "./InfoPane";
import Legend from "./Legend";
import { Footer } from "./Footer";

import { ColorData, ColorSource, PassageData, PassageStaticData, PassageProps, StropheProps, WordProps, StudyMetadata, StanzaMetadata, StropheMetadata, WordMetadata, LayerDef, WordMap } from '@/lib/data';
import { ColorActionType, InfoPaneActionType, StructureUpdateType, BoxDisplayStyle, BoxDisplayConfig, LanguageMode, NonEnglishDisplayMode } from "@/lib/types";
import { mergeData } from "@/lib/utils";
import { migrateStropheNotesToHeadings } from "@/lib/richText";
import { headingsOf } from "@/lib/stropheHeadings";
import { isPracticeMode } from "@/lib/practiceMode";
import { CounterMode } from "@/lib/counter";
import { updateMetadataInDb, setPracticeMode } from "@/lib/studyPersistence";
import InterfaceTour from "@/components/Tour/InterfaceTour";
import { tourForStudy } from "@/lib/tutorials/tours";
import type { PracticeState } from "@/lib/tutorials/practiceState";
import { PanelSectionsContext, type PanelSectionValue } from "./InfoPane/common/usePanelSection";
import { DEFAULT_COLOR_FILL, DEFAULT_BORDER_COLOR, DEFAULT_TEXT_COLOR, DEFAULT_LAYER_FILL, DEFAULT_LAYER_BORDER, DEFAULT_LAYER_TEXT, CLEAR_SWATCH, MIXED_COLOR, indicatorColor } from "@/lib/colors";
import { getPersonGenderNumberHighlightState, PersonGenderNumberCode } from "@/lib/personGenderNumber";
import { DEFAULT_VOCALIZATION, Vocalization } from "@/lib/vocalization";
import { LETTER_COLORS_OFF, letterHighlightSignature, type LetterColorState } from "@/lib/letterColors";
import { hasOneRowLines } from "@/lib/verseLayout";
import { isPhoneNow, useIsPhone } from "./Passage/useIsPhone";
import { useFitFirstStanza } from "./useFitFirstStanza";
import type { ReadingWidth } from "./Passage/readingWidth";
import { useUserPreferences } from "@/components/Settings/UserPreferencesProvider";
import { hasGuestWork, keepGuestWork } from "@/lib/guestStudy";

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
  // Letter colours just before this step and just after it. Undo/redo only
  // touch letter colours on steps where the two differ.
  letterColorsBefore?: LetterColorState;
  letterColors?: LetterColorState;
  // Strophe headings (see headingsOf) just before and just after this step.
  headingsBefore?: string;
  headings?: string;
};

export type HistorySnapshotOptions = {
  wordsColorMap?: Map<number, ColorData>;
  activeHighlightIds?: Record<ColorSource, string | null>;
  highlightCache?: Map<string, Map<number, ColorData | undefined>>;
  /** Letter colours after this step, when it changes them. */
  letterColors?: LetterColorState;
  /** Strophe headings after this step (headingsOf the new notes), when it changes them. */
  headings?: string;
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
  /** The passage's words as loaded (for laying out other layers, e.g. in exports). */
  ctxBibleData: [] as WordProps[],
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
  // PGN Hebrew Affixes: letter-level person/gender/number highlights.
  ctxSelectedPgnAffixCodes: [] as string[],
  ctxSetSelectedPgnAffixCodes: (arg: string[]) => {},
  ctxHighlightedPgnAffixCodes: [] as string[],
  ctxSetHighlightedPgnAffixCodes: (arg: string[]) => {},
  ctxPgnAffixHighlightEnabled: false,
  ctxSetPgnAffixHighlightEnabled: (arg: boolean) => {},
  // Letter colours from Sounds, Letters and PGN Hebrew Affixes, as one value,
  // and the words Clear color took them off.
  ctxLetterColors: LETTER_COLORS_OFF as LetterColorState,
  ctxSetLetterColors: (_arg: LetterColorState) => {},
  ctxLetterColorClearedWordIds: new Set<number>() as ReadonlySet<number>,
  ctxNoteBox: undefined as undefined|DOMRect,
  ctxSetNoteBox: (arg: undefined|DOMRect) => {},
  /** Bumped to close every strophe's open note (the tutorial, between steps). */
  ctxCloseHeadingBoxesKey: 0,
  ctxNoteMerge: true,
  ctxSetNoteMerge: (arg: boolean) => {},
  ctxActiveNotesPane: null as "heb" | "eng" | null,
  ctxSetActiveNotesPane: (arg: "heb" | "eng" | null) => {},
  ctxLegendOn: false,
  ctxSetLegendOn: (arg: boolean) => {},
  // Long lines wrap to fit the screen; off, they run on and the page scrolls.
  // Every line may wrap, and the passage fits the screen: prose, and phones. Otherwise
  // there is poetry, whose lines set the width (see keepLinesOnOneRow).
  ctxWrapText: true,
  // One language: stanzas one under another instead of side by side.
  ctxStackStanzas: false,
  ctxSetStackStanzas: (arg: boolean) => {},
  /** How wide the passage is, once the user has chosen (see readingWidth.ts). */
  ctxReadingWidth: undefined as ReadingWidth | undefined,
  ctxSetReadingWidth: (_arg: ReadingWidth | undefined) => {},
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

// Clone a word map for a new layer, dropping colour and legacy per-strophe
// note data while keeping structural metadata (line/strophe/stanza divisions, indentation, etc.).
const cloneWordMapWithoutColorAndNotes = (words: WordMap): WordMap => {
  const result: WordMap = {};
  for (const key of Object.keys(words)) {
    const id = Number(key);
    const { color, stropheMd, stanzaMd, ...rest } = words[id];
    // Keep structural divisions (stanzaDiv, stropheDiv, lineBreak, indent) but
    // strip user-authored content: color, stanza heading, strophe color/notes.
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
  passageData, inViewMode, isDemo = false, practiceMode = false, isGuest = false
}: {
  passageData: PassageStaticData, // heb word data
  inViewMode: boolean;
  // The sample study: opens on its overview, with its layers listed beside it. Nothing
  // is saved, even for its owner, who edits it on its own page.
  isDemo?: boolean;
  // Practice mode: a non-owner using every tool on a tutorial study. Nothing
  // is saved (see lib/studyPersistence) and the guided tour runs.
  practiceMode?: boolean;
  // Guest study: a visitor without an account. Nothing is saved unless they
  // sign up or in from its menu, and no tour runs.
  isGuest?: boolean;
}) => {
  // Set during render so it is in place before any child component saves.
  const neverSaves = practiceMode || isGuest || isDemo;
  setPracticeMode(neverSaves);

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

  // Strophe notes became strophe headings: older studies keep each note's
  // heading (its title) and lose the note body. Saved back once, below.
  const [studyNotes, setStudyNotes] = useState<string>(() => migrateStropheNotesToHeadings(passageData.study.notes));
  const currentHeadings = useMemo(() => headingsOf(studyNotes), [studyNotes]);
  const [scaleValue, setScaleValue] = useState(passageData.study.metadata?.scaleValue || DEFAULT_SCALE_VALUE);
  useFitFirstStanza(isDemo, passageProps.stanzaProps.length > 0, scaleValue, setScaleValue);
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

  // On a phone the open panel would take half the screen from the passage.
  const [infoPaneAction, setInfoPaneAction] = useState(() =>
    isDemo && !isPhoneNow() ? InfoPaneActionType.layers : InfoPaneActionType.none,
  );

  // The user's vocalization choice (display only; every panel still analyses
  // the full pointing).
  const { vocalization } = useUserPreferences();
  const [openSections, setOpenSections] = useState<Record<string, PanelSectionValue>>({});
  const panelSections = useMemo(() => ({ open: openSections, setOpen: setOpenSections }), [openSections]);
  // Kept here so the panel reopens at the width it was dragged to.
  const [draggedInfoPaneWidth, setDraggedInfoPaneWidth] = useState<number | null>(null);
  // As wide as the panel really is (it reports this), for the legend to sit beside it.
  const [infoPaneWidth, setInfoPaneWidth] = useState(0);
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

  // The letter colours live further down; history snapshots read them here.
  const currentLetterColorsRef = useRef<LetterColorState>(LETTER_COLORS_OFF);
  const currentHeadingsRef = useRef<string>(currentHeadings);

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
    letterColorsBefore: currentLetterColorsRef.current,
    letterColors: options?.letterColors ?? currentLetterColorsRef.current,
    headingsBefore: currentHeadingsRef.current,
    headings: options?.headings ?? currentHeadingsRef.current,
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
  const [selectedPgnAffixCodes, setSelectedPgnAffixCodes] = useState<string[]>([]);
  const [highlightedPgnAffixCodes, setHighlightedPgnAffixCodes] = useState<string[]>([]);
  const [pgnAffixHighlightEnabled, setPgnAffixHighlightEnabled] = useState(false);
  // Words Clear color took letter colours off, for the highlights named by `signature`.
  const [letterColorsCleared, setLetterColorsCleared] = useState<{ signature: string; wordIds: number[] }>(
    () => ({ signature: letterHighlightSignature(LETTER_COLORS_OFF), wordIds: [] }),
  );
  const letterSignature = letterHighlightSignature({
    soundIds: highlightedSoundChipIds, soundOn: soundHighlightEnabled,
    letterIds: highlightedLetterChipIds, letterOn: letterHighlightEnabled,
    pgnCodes: highlightedPgnAffixCodes, pgnOn: pgnAffixHighlightEnabled,
  });
  const letterColors: LetterColorState = useMemo(() => ({
    soundIds: highlightedSoundChipIds, soundOn: soundHighlightEnabled,
    letterIds: highlightedLetterChipIds, letterOn: letterHighlightEnabled,
    pgnCodes: highlightedPgnAffixCodes, pgnOn: pgnAffixHighlightEnabled,
    clearedWordIds: letterColorsCleared.signature === letterSignature ? letterColorsCleared.wordIds : [],
  }), [
    highlightedSoundChipIds, soundHighlightEnabled, highlightedLetterChipIds, letterHighlightEnabled,
    highlightedPgnAffixCodes, pgnAffixHighlightEnabled, letterColorsCleared, letterSignature,
  ]);
  const letterColorClearedWordIds = useMemo(
    () => new Set(letterColors.clearedWordIds) as ReadonlySet<number>,
    [letterColors.clearedWordIds],
  );
  const setLetterColors = useCallback((next: LetterColorState) => {
    setHighlightedSoundChipIds(next.soundIds);
    setSoundHighlightEnabled(next.soundOn);
    setHighlightedLetterChipIds(next.letterIds);
    setLetterHighlightEnabled(next.letterOn);
    setHighlightedPgnAffixCodes(next.pgnCodes);
    setPgnAffixHighlightEnabled(next.pgnOn);
    setLetterColorsCleared({ signature: letterHighlightSignature(next), wordIds: next.clearedWordIds });
  }, []);
  // A letter tool changed what it colours: every word is coloured again (and
  // going back to the earlier highlights later does not bring the clears back).
  useEffect(() => {
    setLetterColorsCleared((prev) =>
      prev.signature === letterSignature ? prev : { signature: letterSignature, wordIds: [] },
    );
  }, [letterSignature]);
  currentLetterColorsRef.current = letterColors;
  currentHeadingsRef.current = currentHeadings;
  const [accentBorderWordIds, setAccentBorderWordIds] = useState<number[]>([]);

  const [noteBox, setNoteBox] = useState(undefined as undefined|DOMRect);
  // Each strophe keeps whether its note is open; bumping this closes them all.
  const [closeHeadingBoxesKey, setCloseHeadingBoxesKey] = useState(0);
  const [noteMerge, setNoteMerge] = useState(true);
  const [activeNotesPane, setActiveNotesPane] = useState<"heb" | "eng" | null>(null);
  // The floating legend (what the colours mean), toggled from the toolbar.
  const [legendOn, setLegendOn] = useState(false);
  const isPhone = useIsPhone();
  const [stackStanzas, setStackStanzas] = useState(false);
  const [readingWidth, setReadingWidth] = useState<ReadingWidth>();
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
        // Keep the step's own letter colours: this only syncs the metadata.
        copy[pointer] = {
          ...snapshotHistoryEntry(updated, options),
          letterColorsBefore: prev[pointer]?.letterColorsBefore,
          letterColors: prev[pointer]?.letterColors,
          headingsBefore: prev[pointer]?.headingsBefore,
          headings: prev[pointer]?.headings,
        };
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
  // indentation, etc.) but not its colour or notes. Undoable: undo removes the
  // new layer and goes back to the layer you were on.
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
    commitLayerState(updated, true, loadLayerHighlightState(updated));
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
    ctxBibleData: passageData.bibleData,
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
    ctxPracticeMode: neverSaves,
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
    ctxSelectedPgnAffixCodes: selectedPgnAffixCodes,
    ctxSetSelectedPgnAffixCodes: setSelectedPgnAffixCodes,
    ctxHighlightedPgnAffixCodes: highlightedPgnAffixCodes,
    ctxSetHighlightedPgnAffixCodes: setHighlightedPgnAffixCodes,
    ctxPgnAffixHighlightEnabled: pgnAffixHighlightEnabled,
    ctxLetterColors: letterColors,
    ctxSetLetterColors: setLetterColors,
    ctxLetterColorClearedWordIds: letterColorClearedWordIds,
    ctxSetPgnAffixHighlightEnabled: setPgnAffixHighlightEnabled,
    ctxNoteBox: noteBox,
    ctxSetNoteBox: setNoteBox,
    ctxCloseHeadingBoxesKey: closeHeadingBoxesKey,
    ctxNoteMerge: noteMerge,
    ctxSetNoteMerge: setNoteMerge,
    ctxActiveNotesPane: activeNotesPane,
    ctxSetActiveNotesPane: setActiveNotesPane,
    ctxLegendOn: legendOn,
    ctxSetLegendOn: setLegendOn,
    ctxWrapText: isPhone || !hasOneRowLines(passageProps),
    ctxStackStanzas: stackStanzas,
    ctxSetStackStanzas: setStackStanzas,
    ctxReadingWidth: readingWidth,
    ctxSetReadingWidth: setReadingWidth,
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
      passageData.study.book,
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
    setStackStanzas(studyMetadata.stackStanzas ?? false);
    setReadingWidth(studyMetadata.readingWidth);
    setLanguageMode(studyMetadata.lang || LanguageMode.English);
    setNonEnglishDisplayMode(
      studyMetadata.nonEnglishDisplayMode ?? NonEnglishDisplayMode.Hebrew,
    );
  
  }, [passageData.bibleData, passageData.study.book, studyMetadata]);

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

  // Store the strophe notes -> headings migration for owners (practice
  // studies are never saved).
  useEffect(() => {
    if (inViewMode || neverSaves || isPracticeMode()) return;
    const stored = passageData.study.notes;
    const migrated = migrateStropheNotesToHeadings(stored);
    if (!stored || migrated === stored) return;
    fetch("/api/noteSync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studyId: passageData.study.id, text: migrated }),
    }).catch((err) => console.error("Strophe heading migration save error:", err));
  }, [passageData.study, inViewMode, neverSaves]);

  // Guest study: signing up or in from the menu takes the work along.
  const keepGuestStudy = () => {
    const { book, passage } = passageData.study;
    return keepGuestWork({ book, passage, metadata: studyMetadata, notes: studyNotes });
  };

  // Guest study: the browser asks before a reload or closed tab loses the work.
  useEffect(() => {
    if (!isGuest) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (hasGuestWork(studyMetadata, studyNotes, [INITIAL_LAYER_DEF])) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isGuest, studyMetadata, studyNotes]);

  /*
    Practice mode: the tutorial saves the study state at the start of each step
    and puts it back on Back or after a reload (practice changes are never
    saved to the database). Restoring works like undo: replacing the metadata
    also resets language, box style, layers and structure.
  */
  const capturePracticeState = (): PracticeState => ({
    metadata: structuredClone(studyMetadata),
    notes: studyNotes,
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
    setStudyNotes(migrateStropheNotesToHeadings(state.notes));
    setNoteMerge(true); // re-read notes into the editors
    // Close any open strophe heading box: the restored notes replace its text.
    setCloseHeadingBoxesKey((k) => k + 1);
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

        {/* Header */}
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
          isGuest={isGuest}
          onGuestAuth={keepGuestStudy}
        />

        {/* Main Content: takes the height the footer leaves, so the passage's
            horizontal scroll bar always sits above it. */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* Hebrew alone, in Hebrew letters or transliteration, runs from the
              right, so what doesn't fit scrolls off to the left. Right-to-left
              text would also move the vertical scroll bar to the left, so the
              scrolling area takes its right-hand start from a writing mode
              (rtl-scroll) and only what is in it is right-to-left. */}
          <main data-tour="passage-area" className={`overflow-y-auto overflow-x-auto relative h-full flex-1 ${languageMode == LanguageMode.Hebrew ? "rtl-scroll" : ""}`}>
            {/* Scrollable Passage Pane */}
            <div className={`flex h-full w-full flex-row ${languageMode == LanguageMode.Hebrew ? "hbFont" : ""}`}>
              <Passage bibleData={passageData.bibleData}/>
            </div>
            {
            <CloneStudyModal
              originalStudy={passageData.study}
              open={cloneStudyOpen}
              setOpen={setCloneStudyOpen}
            />
            }
          </main>

          {legendOn && (
            <Legend right={infoPaneAction !== InfoPaneActionType.none ? infoPaneWidth : 0} onClose={() => setLegendOn(false)} />
          )}
          {
              infoPaneAction !== InfoPaneActionType.none && (
                /* Scrollable Info Pane */
                <InfoPane
                  infoPaneAction={infoPaneAction}
                  setInfoPaneAction={setInfoPaneAction}
                  draggedWidth={draggedInfoPaneWidth}
                  setDraggedWidth={setDraggedInfoPaneWidth}
                  onWidthChange={setInfoPaneWidth}
                />
              )
          }
        </div>

        {/* Footer */}
        <Footer/>

        {practiceMode && (
          <InterfaceTour
            tour={tourForStudy(passageData.study)}
            studyId={passageData.study.id}
            infoPaneAction={infoPaneAction}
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
              closeHeadingBoxes: () => setCloseHeadingBoxesKey((k) => k + 1),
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
      </PanelSectionsContext.Provider>
      </FormatContext.Provider>
    </>
  );

};

export default StudyPane;
