import React, { useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ContextType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type {
  ColorData,
  ColorSource,
  PassageProps,
  StropheProps,
  StudyMetadata,
  WordProps,
} from "@/lib/data";
import {
  BoxDisplayStyle,
  ColorActionType,
  LanguageMode,
  NonEnglishDisplayMode,
  StructureUpdateType,
} from "@/lib/types";
import type { HistoryEntry, HistorySnapshotOptions } from "../..";
import type { PersonGenderNumberCode } from "@/lib/personGenderNumber";

// Replace only the root provider and server/browser boundaries, not Syntax,
// its highlight manager, its morphology parser, or the rendered WordBlock.
vi.mock("../..", async () => {
  const { createContext } = await import("react");
  const colors = await import("@/lib/colors");
  return {
    FormatContext: createContext({} as ContextType<typeof import("../..").FormatContext>),
    DEFAULT_COLOR_FILL: colors.DEFAULT_COLOR_FILL,
    DEFAULT_BORDER_COLOR: colors.DEFAULT_BORDER_COLOR,
    DEFAULT_TEXT_COLOR: colors.DEFAULT_TEXT_COLOR,
  };
});

vi.mock("../../Passage/PassageBlock", async () => {
  const { createContext } = await import("react");
  return {
    LanguageContext: createContext<
      ContextType<typeof import("../../Passage/PassageBlock").LanguageContext>
    >({ ctxIsHebrew: false, ctxDisplayMode: "gloss" }),
  };
});

vi.mock("@/lib/actions", () => ({
  updateMetadataInDb: vi.fn().mockResolvedValue(undefined),
}));

import { updateMetadataInDb } from "@/lib/actions";
import { useDragToSelect } from "@/hooks/useDragToSelect";
import { getPersonGenderNumberHighlightState } from "@/lib/personGenderNumber";
import { FormatContext } from "../..";
import { WordBlock } from "../../Passage/WordBlock";
import Syntax, { buildMorphFeatures, verbConjugationLabels } from ".";

type FormatState = ContextType<typeof FormatContext>;

// Literal acceptance oracle from PDF pages 121-126, independent of production
// palette constants and matching helpers. The order is the two-column row order.
const PRESETS = [
  { code: "3ms", gloss: "He Him His", fill: "#D7EBFD", text: "#525252" },
  { code: "3mp", gloss: "They Them Their", fill: "#FCE0EA", text: "#525252" },
  { code: "2ms", gloss: "You Your", fill: "#7986CB", text: "#FFFFFF" },
  { code: "2mp", gloss: "You Your", fill: "#F06292", text: "#FFFFFF" },
  { code: "1cs", gloss: "I Me My", fill: "#FFF9C4", text: "#525252" },
  { code: "1cp", gloss: "We Us Our", fill: "#FFDB08", text: "#525252" },
  { code: "2fs", gloss: "You Your (f)", fill: "#BA68C8", text: "#FFFFFF" },
  { code: "2fp", gloss: "You Your (f)", fill: "#90A4AE", text: "#FFFFFF" },
  { code: "3fs", gloss: "She Her Her", fill: "#EFE4F5", text: "#525252" },
  { code: "3fp", gloss: "They Them Their (f)", fill: "#DFE5E7", text: "#525252" },
] as const;

type Code = (typeof PRESETS)[number]["code"];
const ALL_SCOPE = "person-gender-number__3ms,3mp,2ms,2mp,1cs,1cp,2fs,2fp,3fs,3fp";
const STUDY_ID = "syntax-acceptance-study";
const STUDY_NOTES = '{"main":"Preserve these study notes"}';
const originalDialogMethods = {
  showModal: Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal"),
  close: Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close"),
};
const NO_HIGHLIGHTS: Record<ColorSource, string | null> = {
  syntax: null, motif: null, structure: null, pausal: null,
};
const noop = () => {};
let originalUserSelect: string;

function makeWord(wordId: number, morphology?: string): WordProps {
  return {
    wordId, morphology,
    stanzaId: 1, stropheId: 1, lineId: 1, chapter: 1, verse: 1,
    strongNumber: 1, wlcWord: "", passageTransliteration: "",
    gloss: `word-${wordId}`, ETCBCgloss: undefined, metadata: {},
    newLine: false, BSBnewLine: false, newVerse: false, showVerseNum: false,
    firstWordInStrophe: false, firstStropheInStanza: false, lastStropheInStanza: false,
    motifData: { lemma: "", categories: [] },
  };
}

function makeWords(): WordProps[] {
  return [
    ...PRESETS.map(({ code }, index) => makeWord(index + 1, `Pro-${code}`)),
    makeWord(11, "V-Piel-Imperf.h-1cs | 2ms"),
    makeWord(12, "V-Qal-Imperf-3ms + S-1cp"),
    makeWord(13, "Pro-3ms | 3ms + S-3ms"),
    makeWord(14, "N-ms"),
    makeWord(15, "N-3msX"),
    makeWord(16, "N-X3ms"),
    makeWord(17, "N-3msp"),
    makeWord(18),
    makeWord(19, ""),
    {
      ...makeWord(20, "N-ms"),
      gloss: "3mp 3fp 2fp",
      wordInformation: {
        hebrew: "", transliteration: "3ms", gloss: "2ms",
        morphology: "Pro-3fs", strongsNumber: "1", meaning: "1cp",
      },
    },
  ];
}

function makePassage(words: WordProps[]): PassageProps {
  const stanzaProps = [words.slice(0, 6), words.slice(6)]
    .filter((stanzaWords) => stanzaWords.length > 0)
    .map((stanzaWords, stanzaIndex) => ({
      stanzaId: stanzaIndex + 1,
      metadata: {},
      strophes: [stanzaWords.slice(0, 3), stanzaWords.slice(3)]
        .filter((stropheWords) => stropheWords.length > 0)
        .map((stropheWords, stropheIndex) => ({
          stropheId: stanzaIndex * 2 + stropheIndex + 1,
          metadata: {},
          lines: stropheWords.map((word) => ({ lineId: word.wordId, words: [word] })),
        })),
    }));
  return {
    stanzaProps,
    stanzaCount: stanzaProps.length,
    stropheCount: stanzaProps.reduce((count, stanza) => count + stanza.strophes.length, 0),
  };
}

type HarnessOptions = {
  words?: WordProps[];
  metadata?: StudyMetadata;
  colorMap?: Map<number, ColorData>;
  selectedWords?: WordProps[];
  inViewMode?: boolean;
  keepEmbeddedWordMetadata?: boolean;
};

function PassageWithDragSelection({ words }: { words: WordProps[] }) {
  const { ctxPassageProps } = useContext(FormatContext);
  const { containerRef, handleMouseDown } = useDragToSelect(ctxPassageProps);
  return (
    <div data-testid="passage" ref={containerRef} onMouseDown={handleMouseDown}>
      {words.map((word) => <WordBlock key={word.wordId} wordProps={word} />)}
    </div>
  );
}

function Harness({
  words: initialWords,
  metadata: initialMetadata = { words: {} },
  colorMap: initialColorMap = new Map(),
  selectedWords: initialSelectedWords = [],
  inViewMode = false,
  keepEmbeddedWordMetadata = false,
  onContext,
  onHistory,
}: HarnessOptions & {
  onContext: (context: FormatState) => void;
  onHistory: (metadata: StudyMetadata, options?: HistorySnapshotOptions) => void;
}) {
  const [words] = useState(() => initialWords ?? makeWords());
  const [metadata, setMetadata] = useState(() => structuredClone(initialMetadata));
  const [initialHighlight] = useState(() => getPersonGenderNumberHighlightState(initialMetadata, words));
  const [colorMap, setColorMap] = useState(
    () => structuredClone(initialHighlight?.wordsColorMap ?? initialColorMap),
  );
  const [selectedWords, setSelectedWords] = useState(initialSelectedWords);
  const [selectedCodes, setSelectedCodes] = useState<PersonGenderNumberCode[]>([]);
  const [syntaxVisible, setSyntaxVisible] = useState(true);
  const [numSelectedWords, setNumSelectedWords] = useState(initialSelectedWords.length);
  const [selectedStrophes, setSelectedStrophes] = useState<StropheProps[]>([
    { stropheId: 99, metadata: {}, lines: [] },
  ]);
  const [activeIds, setActiveIds] = useState({
    ...NO_HIGHLIGHTS,
    syntax: initialHighlight?.highlightId ?? null,
  });
  const highlightCacheRef = useRef<HistoryEntry["highlightCache"]>(
    initialHighlight
      ? new Map([[`syntax::${initialHighlight.highlightId}`, initialHighlight.originalColors]])
      : new Map(),
  );
  const [editingWordId, setEditingWordId] = useState<number | null>(null);
  const [colorAction, setColorAction] = useState(ColorActionType.none);
  const [pointer, setPointer] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>(() => [{
    metadata: structuredClone(initialMetadata),
    wordsColorMap: structuredClone(colorMap),
    activeHighlightIds: { ...activeIds },
    highlightCache: structuredClone(highlightCacheRef.current),
  }]);

  // StudyPane merges the latest metadata into passage words on state changes.
  const renderedWords = useMemo(
    () => words.map((word) => ({
      ...word,
      metadata: metadata.words[word.wordId] ?? (keepEmbeddedWordMetadata ? word.metadata : {}),
    })),
    [words, metadata, keepEmbeddedWordMetadata],
  );
  const passage = useMemo(() => makePassage(renderedWords), [renderedWords]);

  const addToHistory: FormatState["ctxAddToHistory"] = (nextMetadata, options) => {
    const snapshot: HistoryEntry = structuredClone({
      metadata: nextMetadata,
      wordsColorMap: options?.wordsColorMap ?? colorMap,
      activeHighlightIds: options?.activeHighlightIds ?? activeIds,
      highlightCache: options?.highlightCache ?? highlightCacheRef.current,
    });
    onHistory(structuredClone(nextMetadata), structuredClone(options));
    setHistory([...history.slice(0, pointer + 1), snapshot]);
    setPointer(pointer + 1);
  };

  const context: FormatState = {
    ctxStudyId: STUDY_ID,
    ctxStudyMetadata: metadata,
    ctxSetStudyMetadata: setMetadata,
    ctxStudyNotes: STUDY_NOTES,
    ctxSetStudyNotes: noop,
    ctxStudyBook: "Psalms",
    ctxPassageProps: passage,
    ctxSetPassageProps: noop,
    ctxScaleValue: 1,
    ctxIsHebrew: false,
    ctxSetIsHebrew: noop,
    ctxSelectedWords: selectedWords,
    ctxSetSelectedWords: setSelectedWords,
    ctxNumSelectedWords: numSelectedWords,
    ctxSetNumSelectedWords: setNumSelectedWords,
    ctxSelectedPersonGenderNumberCodes: selectedCodes,
    ctxSetSelectedPersonGenderNumberCodes: setSelectedCodes,
    ctxSelectedStrophes: selectedStrophes,
    ctxSetSelectedStrophes: setSelectedStrophes,
    ctxNumSelectedStrophes: selectedStrophes.length,
    ctxSetNumSelectedStrophes: noop,
    ctxNumSelectedLayers: 0,
    ctxSetNumSelectedLayers: noop,
    ctxColorAction: colorAction,
    ctxSetColorAction: setColorAction,
    ctxSelectedColor: "",
    ctxSetSelectedColor: noop,
    ctxColorFill: "#FFFFFF",
    ctxSetColorFill: noop,
    ctxBorderColor: "#D9D9D9",
    ctxSetBorderColor: noop,
    ctxTextColor: "#525252",
    ctxSetTextColor: noop,
    ctxBoxDisplayConfig: { style: BoxDisplayStyle.box },
    ctxIndentNum: 0,
    ctxSetIndentNum: noop,
    ctxInViewMode: inViewMode,
    ctxVocalization: "full" as const,
    ctxPracticeMode: false,
    ctxEditingWordId: editingWordId,
    ctxSetEditingWordId: setEditingWordId,
    ctxStructureUpdateType: StructureUpdateType.none,
    ctxSetStructureUpdateType: noop,
    ctxActiveHighlightIds: activeIds,
    ctxSetActiveHighlightId: (source, id) => setActiveIds((previous) => ({ ...previous, [source]: id })),
    ctxHighlightCacheRef: highlightCacheRef,
    ctxWordsColorMap: colorMap,
    ctxSetWordsColorMap: setColorMap,
    ctxHistory: history,
    ctxPointer: pointer,
    ctxSetPointer: setPointer,
    ctxAddToHistory: addToHistory,
    ctxLanguageMode: LanguageMode.English,
    ctxSetLanguageMode: noop,
    ctxNonEnglishDisplayMode: NonEnglishDisplayMode.Hebrew,
    ctxSetNonEnglishDisplayMode: noop,
    ctxInTextCounterOn: false,
    ctxSetInTextCounterOn: noop,
    ctxCounterMode: "words",
    ctxSetCounterMode: noop,
    ctxSelectedSoundChipIds: [],
    ctxSetSelectedSoundChipIds: noop,
    ctxHighlightedSoundChipIds: [],
    ctxSetHighlightedSoundChipIds: noop,
    ctxSoundHighlightEnabled: false,
    ctxSetSoundHighlightEnabled: noop,
    ctxSelectedLetterChipIds: [],
    ctxSetSelectedLetterChipIds: noop,
    ctxHighlightedLetterChipIds: [],
    ctxSetHighlightedLetterChipIds: noop,
    ctxLetterHighlightEnabled: false,
    ctxSetLetterHighlightEnabled: noop,
    ctxSelectedPgnAffixCodes: [],
    ctxSetSelectedPgnAffixCodes: noop,
    ctxHighlightedPgnAffixCodes: [],
    ctxSetHighlightedPgnAffixCodes: noop,
    ctxPgnAffixHighlightEnabled: false,
    ctxSetPgnAffixHighlightEnabled: noop,
    ctxNoteBox: undefined,
    ctxSetNoteBox: noop,
    ctxCloseNotesKey: 0,
    ctxNoteMerge: true,
    ctxSetNoteMerge: noop,
    ctxActiveNotesPane: null,
    ctxSetActiveNotesPane: noop,
    ctxStropheNoteBtnOn: false,
    ctxSetStropheNoteBtnOn: noop,
    ctxReadmeBtnOn: false,
    ctxSetReadmeBtnOn: noop,
    ctxLayers: [{ id: 0, name: "Default", fill: "#D9D9D9", border: "transparent", text: "#000000" }],
    ctxSetLayers: noop,
    ctxActiveLayerId: metadata.activeLayerId ?? 0,
    ctxSwitchLayer: noop,
    ctxCreateLayer: noop,
    ctxDeleteLayer: noop,
    ctxCurrentSpokenWordIds: [],
    ctxSetCurrentSpokenWordIds: noop,
    ctxAccentBorderWordIds: [],
    ctxSetAccentBorderWordIds: noop,
  };

  useLayoutEffect(() => onContext(context));

  const restoreSnapshot = (nextPointer: number) => {
    const entry = structuredClone(history[nextPointer]);
    setMetadata(entry.metadata);
    setColorMap(entry.wordsColorMap);
    setActiveIds(entry.activeHighlightIds);
    highlightCacheRef.current = entry.highlightCache;
    setPointer(nextPointer);
  };

  return (
    <FormatContext.Provider value={context}>
      <button className="ClickBlock" disabled={pointer === 0} onClick={() => restoreSnapshot(pointer - 1)}>
        Restore previous snapshot
      </button>
      <button className="ClickBlock" disabled={pointer === history.length - 1} onClick={() => restoreSnapshot(pointer + 1)}>
        Restore next snapshot
      </button>
      <button onClick={() => {
        setSelectedWords([]);
        setNumSelectedWords(0);
        setSelectedStrophes([]);
      }}>
        Clear word selection
      </button>
      <button className="ClickBlock" onClick={() => setSyntaxVisible((visible) => !visible)}>
        {syntaxVisible ? "Switch away from Syntax" : "Return to Syntax"}
      </button>
      {syntaxVisible && <Syntax />}
      <PassageWithDragSelection words={renderedWords} />
    </FormatContext.Provider>
  );
}

function renderHarness(options: HarnessOptions = {}) {
  let current: FormatState | undefined;
  const historySpy = vi.fn<FormatState["ctxAddToHistory"]>();
  const result = render(
    <Harness {...options} onContext={(context) => { current = context; }} onHistory={historySpy} />,
  );
  return {
    ...result,
    historySpy,
    user: userEvent.setup(),
    context: () => {
      if (!current) throw new Error("The stateful StudyPane harness has not rendered");
      return current;
    },
  };
}

const saveMetadata = vi.mocked(updateMetadataInDb);

function lastSavedMetadata(): StudyMetadata {
  const call = saveMetadata.mock.lastCall;
  if (!call) throw new Error("Expected metadata persistence from the real highlight manager");
  expect(call[0]).toBe(STUDY_ID);
  return call[1];
}

function chip(code: Code): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: new RegExp(`^${code} `) });
}

function legacyChip(label: string, count: number): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: `${label} ${count}` });
}

function wordBlock(wordId: number): HTMLElement {
  const element = document.getElementById(String(wordId));
  if (!element || !screen.getByTestId("passage").contains(element)) {
    throw new Error(`Real WordBlock ${wordId} is missing`);
  }
  return element;
}

function expectPalette(element: HTMLElement, fill: string, text: string) {
  expect(element).toHaveStyle({ backgroundColor: fill, color: text });
}

function expectDefaultWord(wordId: number) {
  expectPalette(wordBlock(wordId), "#FFFFFF", "#525252");
  expect(wordBlock(wordId)).toHaveStyle({ borderColor: "#D9D9D9" });
}

function expectSelection(context: FormatState, ids: number[]) {
  const selected = context.ctxSelectedWords.map((word) => word.wordId);
  expect([...selected].sort((a, b) => a - b)).toEqual([...ids].sort((a, b) => a - b));
  expect(new Set(selected).size).toBe(selected.length);
  expect(context.ctxNumSelectedWords).toBe(ids.length);
}

async function openPerson(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Person, Gender, Number" }));
}

beforeEach(() => {
  saveMetadata.mockClear();
  originalUserSelect = document.body.style.userSelect;
  // jsdom has no dialog implementation; retain actual dialog markup and events.
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value: vi.fn(function (this: HTMLDialogElement) { this.open = true; }),
    },
    close: {
      configurable: true,
      value: vi.fn(function (this: HTMLDialogElement) { this.open = false; }),
    },
  });
});

afterEach(() => {
  document.body.style.userSelect = originalUserSelect;
  for (const [method, descriptor] of Object.entries(originalDialogMethods)) {
    if (descriptor) Object.defineProperty(HTMLDialogElement.prototype, method, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, method);
  }
});

describe("Person, Gender, Number acceptance", () => {
  it("replaces the separate groups with exactly ten row-major, one-line gloss/code/count buttons", async () => {
    const { user, context } = renderHarness();
    await openPerson(user);

    const counts = [3, 1, 2, 1, 2, 2, 1, 1, 1, 1];
    const buttons = screen.getAllByRole("button", { name: / occurrences$/ });
    expect(buttons).toHaveLength(10);
    PRESETS.forEach(({ code, gloss }, index) => {
      const button = buttons[index];
      const label = code === "3mp" ? "3mp / 3cp" : code;
      expect(button).toBe(chip(code));
      expect(button).toHaveAccessibleName(`${label} ${gloss}, ${counts[index]} occurrences`);
      expect(button).toHaveAttribute("type", "button");
      expect(button).toHaveAttribute("aria-pressed", "false");
      expect(within(button).getByText(gloss)).toHaveClass("whitespace-nowrap");
      expect(button).toHaveStyle({ border: "2px solid #D9D9D9" });
      expect(button).toHaveClass("rounded");
      expect(button).not.toHaveClass("rounded-lg");
      expect(within(button).getByText(label, { exact: true })).toHaveClass("text-lg", "font-bold");
      expect(within(button).getByText(String(counts[index]), { exact: true })).toBeVisible();
      expectPalette(button, "#FFFFFF", "#666666");
    });
    for (const oldLabel of ["Person", "Gender", "Number", "Masculine", "Feminine", "Singular", "Plural"]) {
      expect(screen.queryByText(oldLabel, { exact: true })).not.toBeInTheDocument();
    }
    const toggle = screen.getByRole("button", { name: "Person, Gender, Number" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const panelId = toggle.getAttribute("aria-controls");
    expect(panelId).toBeTruthy();
    expect(document.getElementById(panelId!)).toContainElement(buttons[0]);
    expect(context().ctxPassageProps.stanzaCount).toBe(2);
    expect(context().ctxPassageProps.stropheCount).toBe(4);
    expect(saveMetadata).not.toHaveBeenCalled();
  });

  it.each([
    { morphology: "V-Qal-Imp-ms", code: "2ms", fill: "#7986CB", text: "#FFFFFF" },
    { morphology: "V-Qal-Imp-fs", code: "2fs", fill: "#BA68C8", text: "#FFFFFF" },
    { morphology: "V-Piel-Imp-mp", code: "2mp", fill: "#F06292", text: "#FFFFFF" },
    { morphology: "V-Qal-Imp-fp", code: "2fp", fill: "#90A4AE", text: "#FFFFFF" },
    { morphology: "V-Qal-Perf-3cp", code: "3mp", fill: "#FCE0EA", text: "#525252" },
  ] as const)("counts, selects, colors, persists and reloads $morphology under $code", async ({
    morphology, code, fill, text,
  }) => {
    const words = [
      makeWord(1, morphology),
      makeWord(2, `${morphology} | 3ms`),
      makeWord(3, `${morphology} + S-3ms`),
      makeWord(4, `${morphology} | ${code}`),
      makeWord(5, "V-Qal-Imperf-3ms"),
      makeWord(6, "N-ms"),
    ];
    const first = renderHarness({ words });
    await openPerson(first.user);
    expect(chip(code)).toHaveAccessibleName(/, 4 occurrences$/);
    expect(chip("3ms")).toHaveAccessibleName(/, 3 occurrences$/);
    await first.user.click(chip(code));
    expectSelection(first.context(), [1, 2, 3, 4]);
    await first.user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    const saved = structuredClone(lastSavedMetadata());
    expect(saved.personGenderNumberHighlights).toEqual({ "0": [code] });
    for (const id of [1, 2, 3, 4]) {
      expectPalette(wordBlock(id), fill, text);
      expect(saved.words[id].color).toEqual({ fill, text, border: "#D9D9D9" });
    }
    expectDefaultWord(5);
    expectDefaultWord(6);
    expectPalette(chip("3ms"), "#FFFFFF", "#666666");
    first.unmount();

    const second = renderHarness({ words, metadata: JSON.parse(JSON.stringify(saved)) });
    await openPerson(second.user);
    expect(second.context().ctxActiveHighlightIds.syntax).toBe(`person-gender-number__${code}`);
    expectPalette(chip(code), fill, text);
    for (const id of [1, 2, 3, 4]) expectPalette(wordBlock(id), fill, text);
    await second.user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    for (const id of [1, 2, 3, 4]) expectDefaultWord(id);
    expect(lastSavedMetadata()).toEqual({ words: {} });
  });

  it("uses the imperative subject color even when only its object suffix is selected", async () => {
    const { user, context } = renderHarness({
      words: [makeWord(1, "V-Piel-Imp-mp | 3ms"), makeWord(2, "Pro-3ms")],
    });
    await openPerson(user);
    await user.click(chip("3ms"));
    expectSelection(context(), [1, 2]);
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expectPalette(wordBlock(1), "#F06292", "#FFFFFF");
    expectPalette(wordBlock(2), "#D7EBFD", "#525252");
    expectPalette(chip("3ms"), "#D7EBFD", "#525252");
    expectPalette(chip("2mp"), "#F06292", "#FFFFFF");
  });

  it("chips show a manual recolor only once every word under the chip has it", async () => {
    const { user, context } = renderHarness({
      words: [makeWord(1, "Pro-3ms"), makeWord(2, "Pro-3ms"), makeWord(3, "Pro-2ms")],
    });
    await openPerson(user);
    await user.click(chip("3ms"));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expectPalette(chip("3ms"), "#D7EBFD", "#525252");

    // Recolor the way the toolbar does: write metadata and drop the highlight entry.
    const recolor = (ids: number[]) => act(() => {
      const ctx = context();
      const words = { ...ctx.ctxStudyMetadata.words };
      ids.forEach((id) => { words[id] = { color: { fill: "#E0001B", text: "#FFFFFF" } }; });
      ctx.ctxSetStudyMetadata({ ...ctx.ctxStudyMetadata, words });
      const map = new Map(ctx.ctxWordsColorMap);
      ids.forEach((id) => map.delete(id));
      ctx.ctxSetWordsColorMap(map);
    });

    recolor([1]);
    expectPalette(chip("3ms"), "#FFFFFF", "#666666");
    recolor([2]);
    expectPalette(chip("3ms"), "#E0001B", "#FFFFFF");
    expectPalette(chip("2ms"), "#FFFFFF", "#666666");
  });

  it("includes new mappings in whole-section highlighting, undo/redo and deterministic reapplication", async () => {
    const { user, context } = renderHarness({
      words: [
        makeWord(1, "V-Qal-Imp-ms"), makeWord(2, "V-Piel-Imp-mp | 3ms"),
        makeWord(3, "V-Qal-Imp-fs"), makeWord(4, "V-Qal-Imp-fp"),
        makeWord(5, "V-Qal-Perf-3cp | 3mp"), makeWord(6, "V-Qal-Imperf-3ms"),
        makeWord(7, "V-Qal-Imperf-2ms"), makeWord(8, "N-ms"),
      ],
    });
    await openPerson(user);
    expect(chip("2ms")).toHaveAccessibleName(/, 2 occurrences$/);
    expect(chip("3mp")).toHaveAccessibleName("3mp / 3cp They Them Their, 1 occurrences");
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    const saved = structuredClone(lastSavedMetadata());
    expect(context().ctxWordsColorMap.size).toBe(7);
    expectPalette(wordBlock(1), "#7986CB", "#FFFFFF");
    expectPalette(wordBlock(2), "#F06292", "#FFFFFF");
    expectPalette(wordBlock(3), "#BA68C8", "#FFFFFF");
    expectPalette(wordBlock(4), "#90A4AE", "#FFFFFF");
    expectPalette(wordBlock(5), "#FCE0EA", "#525252");
    expectPalette(wordBlock(6), "#D7EBFD", "#525252");
    expectPalette(wordBlock(7), "#7986CB", "#FFFFFF");
    expectDefaultWord(8);
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    for (let id = 1; id <= 8; id++) expectDefaultWord(id);
    await user.click(screen.getByRole("button", { name: "Restore previous snapshot" }));
    expect(context().ctxStudyMetadata).toEqual(saved);
    expectPalette(wordBlock(2), "#F06292", "#FFFFFF");
    expectPalette(wordBlock(5), "#FCE0EA", "#525252");
    await user.click(screen.getByRole("button", { name: "Restore next snapshot" }));
    expect(context().ctxWordsColorMap.size).toBe(0);
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(lastSavedMetadata()).toEqual(saved);
  });

  it("highlights every exact match once using all ten literal chip/word palettes and persists the same colors", async () => {
    const { user, context, historySpy } = renderHarness();
    await openPerson(user);
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));

    const saved = lastSavedMetadata();
    PRESETS.forEach(({ code, fill, text }, index) => {
      expectPalette(chip(code), fill, text);
      expectPalette(wordBlock(index + 1), fill, text);
      expect(saved.words[index + 1].color).toEqual({ fill, text, border: "#D9D9D9" });
      expect(context().ctxWordsColorMap.get(index + 1)).toEqual({
        fill, text, border: "#D9D9D9", source: "syntax",
      });
    });
    expectPalette(wordBlock(11), "#FFF9C4", "#525252");
    expectPalette(wordBlock(12), "#D7EBFD", "#525252");
    expectPalette(wordBlock(13), "#D7EBFD", "#525252");
    expect(saved.words[11].color).toEqual({ fill: "#FFF9C4", text: "#525252", border: "#D9D9D9" });
    expect(saved.words[12].color).toEqual({ fill: "#D7EBFD", text: "#525252", border: "#D9D9D9" });
    for (let id = 14; id <= 20; id++) {
      expectDefaultWord(id);
      expect(saved.words[id]?.color).toBeUndefined();
    }
    expect(context().ctxWordsColorMap.size).toBe(13);
    expect(Object.keys(saved.words)).toHaveLength(13);
    expect(saveMetadata).toHaveBeenCalledTimes(1);
    expect(historySpy).toHaveBeenCalledTimes(1);
    expect(historySpy).toHaveBeenCalledWith(saved, {
      wordsColorMap: context().ctxWordsColorMap,
      activeHighlightIds: { ...NO_HIGHLIGHTS, syntax: ALL_SCOPE },
      highlightCache: context().ctxHighlightCacheRef.current,
    });
    expect(context().ctxHighlightCacheRef.current.get(`syntax::${ALL_SCOPE}`)?.size).toBe(13);
    expectSelection(context(), []);
  });

  it.each(PRESETS)("selecting only $code limits highlighting to its matches and only that chip's preset", async ({ code, fill, text }) => {
    const { user, context } = renderHarness();
    await openPerson(user);
    await user.click(chip(code));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));

    const primaryId = PRESETS.findIndex((preset) => preset.code === code) + 1;
    const extraIds: Partial<Record<Code, number[]>> = {
      "3ms": [12, 13], "2ms": [11], "1cs": [11], "1cp": [12],
    };
    const expectedIds = [primaryId, ...(extraIds[code] ?? [])];
    // Applying a selected-chip highlight clears the selection.
    expectSelection(context(), []);
    expect([...context().ctxWordsColorMap.keys()].sort((a, b) => a - b))
      .toEqual([...expectedIds].sort((a, b) => a - b));
    PRESETS.forEach((preset) => {
      expectPalette(chip(preset.code), preset.code === code ? fill : "#FFFFFF",
        preset.code === code ? text : "#666666");
    });
    expectPalette(wordBlock(primaryId), fill, text);
    expect(lastSavedMetadata().words[primaryId].color).toEqual({ fill, text, border: "#D9D9D9" });
    if (expectedIds.includes(11)) expectPalette(wordBlock(11), "#FFF9C4", "#525252");
    if (expectedIds.includes(12)) expectPalette(wordBlock(12), "#D7EBFD", "#525252");
    for (let id = 1; id <= 20; id++) {
      if (!expectedIds.includes(id)) {
        expectDefaultWord(id);
        expect(lastSavedMetadata().words[id]?.color).toBeUndefined();
      }
    }
    expect(context().ctxActiveHighlightIds.syntax).toBe(`person-gender-number__${code}`);
    expect(saveMetadata).toHaveBeenCalledTimes(1);
  });

  it("keeps zero-count chips lighter and uncolored before, during, and after Smart Highlight (127.1-2)", async () => {
    const { user, context } = renderHarness({ words: [makeWord(1, "Pro-3ms")] });
    await openPerson(user);
    PRESETS.forEach(({ code }) => {
      if (code !== "3ms") {
        expect(chip(code)).toHaveClass("opacity-60");
        expectPalette(chip(code), "#FFFFFF", "#666666");
      }
    });
    await user.click(chip("3mp"));
    expectSelection(context(), []);
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));

    PRESETS.forEach(({ code, fill, text }) => {
      const button = chip(code);
      expect(button).toHaveAccessibleName(new RegExp(`, ${code === "3ms" ? 1 : 0} occurrences$`));
      if (code === "3ms") {
        expect(button).toBeEnabled();
        expect(button).not.toHaveClass("opacity-60");
        expectPalette(button, fill, text);
      } else {
        expect(button).toBeDisabled();
        expect(button).toHaveClass("opacity-60");
        expectPalette(button, "#FFFFFF", "#666666");
      }
    });
    expectPalette(wordBlock(1), "#D7EBFD", "#525252");
    expect(saveMetadata).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    expect(chip("3mp")).toHaveClass("opacity-60");
    expectPalette(chip("3mp"), "#FFFFFF", "#666666");
    expectDefaultWord(1);
  });

  it.each([
    { morphology: "V-Piel-Imperf.h-1cs | 2ms", fill: "#FFF9C4", text: "#525252" },
    { morphology: "V-Piel-Imperf.h-2ms | 1cs", fill: "#7986CB", text: "#FFFFFF" },
  ])("uses the first source code in $morphology without changing either occurrence count", async ({ morphology, fill, text }) => {
    const { user } = renderHarness({
      words: [makeWord(1, "Pro-1cs"), makeWord(2, "Pro-2ms"), makeWord(3, morphology)],
    });
    await openPerson(user);
    const expectCounts = () => {
      expect(chip("1cs")).toHaveAccessibleName(/, 2 occurrences$/);
      expect(chip("2ms")).toHaveAccessibleName(/, 2 occurrences$/);
    };
    expectCounts();
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expectPalette(wordBlock(3), fill, text);
    expect(lastSavedMetadata().words[3].color).toEqual({ fill, text, border: "#D9D9D9" });
    expectCounts();
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    expectDefaultWord(3);
    expectCounts();
  });

  it("adds newly selected chips to an active highlight, then clears it all", async () => {
    const { user, context } = renderHarness({
      words: [makeWord(1, "Pro-3ms"), makeWord(2, "Pro-2ms")],
    });
    await openPerson(user);
    await user.click(chip("3ms"));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expectSelection(context(), []);
    expect(chip("3ms")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Clear Highlight" })).toBeEnabled();
    await user.click(chip("2ms"));

    // With a chip selected the button applies (adds) rather than clears.
    expectSelection(context(), [2]);
    expect(screen.queryByRole("button", { name: "Clear Highlight" })).not.toBeInTheDocument();
    expectPalette(wordBlock(1), "#D7EBFD", "#525252");
    expectDefaultWord(2);
    expect(saveMetadata).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("person-gender-number__3ms,2ms");
    expectSelection(context(), []);
    expect(context().ctxSelectedPersonGenderNumberCodes).toEqual([]);
    expectPalette(wordBlock(1), "#D7EBFD", "#525252");
    expectPalette(wordBlock(2), "#7986CB", "#FFFFFF");
    expectPalette(chip("3ms"), "#D7EBFD", "#525252");
    expectPalette(chip("2ms"), "#7986CB", "#FFFFFF");
    expect(saveMetadata).toHaveBeenCalledTimes(2);
    const accumulated = structuredClone(lastSavedMetadata());

    // Re-selecting an already highlighted chip changes nothing but the selection.
    await user.click(chip("2ms"));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("person-gender-number__3ms,2ms");
    expectSelection(context(), []);
    expect(saveMetadata).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    expect(context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    expectDefaultWord(1);
    expectDefaultWord(2);

    // Undo restores the accumulated highlight; redo clears it again.
    await user.click(screen.getByRole("button", { name: "Restore previous snapshot" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("person-gender-number__3ms,2ms");
    expect(context().ctxStudyMetadata).toEqual(accumulated);
    expectPalette(chip("2ms"), "#7986CB", "#FFFFFF");
    expect(screen.getByRole("button", { name: "Clear Highlight" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Restore next snapshot" }));
    expect(context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);

    // Nothing selected, nothing highlighted: all chips.
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe(ALL_SCOPE);
  });

  it("unions overlapping selections without duplicates and retains shared words when a chip is deselected", async () => {
    const { user, context } = renderHarness();
    await openPerson(user);
    await user.click(chip("1cs"));
    expectSelection(context(), [5, 11]);
    expect(chip("2ms")).toHaveAttribute("aria-pressed", "false");
    await user.click(chip("2ms"));
    expectSelection(context(), [3, 5, 11]);
    expect(context().ctxSelectedStrophes).toEqual([]);
    expect(wordBlock(11)).toHaveStyle({ boxShadow: "0 0 0 3px #FFC300" });
    await user.click(chip("1cs"));
    expectSelection(context(), [3, 11]);
    expect(chip("1cs")).toHaveAttribute("aria-pressed", "false");
    expect(chip("2ms")).toHaveAttribute("aria-pressed", "true");
    expect(saveMetadata).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expectPalette(wordBlock(11), "#FFF9C4", "#525252");
    expectPalette(chip("1cs"), "#FFFFFF", "#666666");
    expectPalette(chip("2ms"), "#7986CB", "#FFFFFF");
    expect([...context().ctxWordsColorMap.keys()].sort((a, b) => a - b)).toEqual([3, 11]);
  });

  it("highlights the union of multiple selected chips, not unrelated pre-selected matching words", async () => {
    const words = makeWords();
    const { user, context } = renderHarness({ words, selectedWords: [words[1], words[13]] });
    await openPerson(user);
    await user.click(chip("3ms"));
    await user.click(chip("2ms"));
    expectSelection(context(), [1, 2, 3, 11, 12, 13, 14]);
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("person-gender-number__3ms,2ms");
    expect([...context().ctxWordsColorMap.keys()].sort((a, b) => a - b)).toEqual([1, 3, 11, 12, 13]);
    expectDefaultWord(2);
    expectDefaultWord(14);
    expectPalette(chip("3ms"), "#D7EBFD", "#525252");
    expectPalette(chip("2ms"), "#7986CB", "#FFFFFF");
    expectPalette(chip("3mp"), "#FFFFFF", "#666666");
    expectPalette(chip("1cs"), "#FFFFFF", "#666666");
    expectPalette(wordBlock(11), "#FFF9C4", "#525252");
    expectPalette(wordBlock(12), "#D7EBFD", "#525252");
    expect(saveMetadata).toHaveBeenCalledTimes(1);
  });

  it("retains staged 2ms through the real document mouseup before Smart Highlight's click", async () => {
    const { user, context } = renderHarness({
      words: [makeWord(1, "Pro-3ms"), makeWord(2, "V-Piel-Imperf.h-1cs | 2ms")],
    });
    await openPerson(user);
    await user.click(chip("2ms"));
    expectSelection(context(), [2]);
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("person-gender-number__2ms");
    expectSelection(context(), []);
    expect([...context().ctxWordsColorMap.keys()]).toEqual([2]);
    expectPalette(chip("2ms"), "#FFFFFF", "#666666");
    expectPalette(chip("1cs"), "#FFF9C4", "#525252");
    expectPalette(wordBlock(2), "#FFF9C4", "#525252");
    expectDefaultWord(1);
    expect(saveMetadata).toHaveBeenCalledTimes(1);
  });

  it("keeps staged chip scope through Syntax tab unmount/remount without inferring unrelated selected codes", async () => {
    const words = [makeWord(1, "Pro-3ms"), makeWord(2, "V-Piel-Imperf.h-1cs | 2ms")];
    const { user, context } = renderHarness({ words, selectedWords: [words[0]] });
    await openPerson(user);
    await user.click(chip("2ms"));
    expectSelection(context(), [1, 2]);
    await user.click(screen.getByRole("button", { name: "Switch away from Syntax" }));
    expect(screen.queryByRole("button", { name: "Person, Gender, Number" })).not.toBeInTheDocument();
    expectSelection(context(), [1, 2]);
    await user.click(screen.getByRole("button", { name: "Return to Syntax" }));
    await openPerson(user);
    expect(chip("2ms")).toHaveAttribute("aria-pressed", "true");
    expect(chip("1cs")).toHaveAttribute("aria-pressed", "false");
    expect(chip("3ms")).toHaveAttribute("aria-pressed", "false");
    expect(context().ctxSelectedPersonGenderNumberCodes).toEqual(["2ms"]);
    expect(saveMetadata).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("person-gender-number__2ms");
    expect([...context().ctxWordsColorMap.keys()]).toEqual([2]);
    expectPalette(wordBlock(2), "#FFF9C4", "#525252");
    expectDefaultWord(1);
  });

  it("JSON reload hydrates a scoped ambiguous-word highlight with its distinct chip/word palettes and working Clear", async () => {
    const words = [makeWord(1, "Pro-3ms"), makeWord(2, "V-Piel-Imperf.h-1cs | 2ms")];
    const first = renderHarness({ words });
    await openPerson(first.user);
    await first.user.click(chip("2ms"));
    await first.user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    const saved: StudyMetadata = JSON.parse(JSON.stringify(lastSavedMetadata()));
    expect(saved.personGenderNumberHighlights).toEqual({ "0": ["2ms"] });
    first.unmount();

    const second = renderHarness({ words, metadata: saved });
    await openPerson(second.user);
    expectSelection(second.context(), []);
    expect(second.context().ctxActiveHighlightIds.syntax).toBe("person-gender-number__2ms");
    expect([...second.context().ctxWordsColorMap.keys()]).toEqual([2]);
    expectPalette(chip("2ms"), "#FFFFFF", "#666666");
    expectPalette(chip("1cs"), "#FFF9C4", "#525252");
    expectPalette(chip("3ms"), "#FFFFFF", "#666666");
    expectPalette(wordBlock(2), "#FFF9C4", "#525252");
    expectDefaultWord(1);
    expect(saveMetadata).toHaveBeenCalledTimes(1);
    await second.user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    expect(second.context().ctxWordsColorMap.size).toBe(0);
    expect(second.context().ctxHighlightCacheRef.current.size).toBe(0);
    expect(second.context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    expect(lastSavedMetadata()).toEqual({ words: {} });
    expectDefaultWord(2);
    expectPalette(chip("2ms"), "#FFFFFF", "#666666");
    expect(saveMetadata).toHaveBeenCalledTimes(2);

    const cleared: StudyMetadata = JSON.parse(JSON.stringify(lastSavedMetadata()));
    second.unmount();
    const third = renderHarness({ words, metadata: cleared });
    await openPerson(third.user);
    expect(third.context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    expectDefaultWord(2);
    expect(screen.getByRole("button", { name: "Smart Highlight" })).toBeEnabled();
    expect(saveMetadata).toHaveBeenCalledTimes(2);
  });

  it("JSON reload leaves zero-match chips uncolored even when saved scope includes them (127.2)", async () => {
    const words = [makeWord(1, "Pro-3ms")];
    const first = renderHarness({ words });
    await openPerson(first.user);
    await first.user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    const saved: StudyMetadata = JSON.parse(JSON.stringify(lastSavedMetadata()));
    expect(saved.personGenderNumberHighlights).toEqual({
      "0": ["3ms", "3mp", "2ms", "2mp", "1cs", "1cp", "2fs", "2fp", "3fs", "3fp"],
    });
    first.unmount();

    const second = renderHarness({ words, metadata: saved });
    await openPerson(second.user);
    expect(second.context().ctxActiveHighlightIds.syntax).toBe(ALL_SCOPE);
    PRESETS.forEach(({ code, fill, text }) => {
      if (code !== "3ms") {
        expect(chip(code)).toBeDisabled();
        expect(chip(code)).toHaveClass("opacity-60");
        expectPalette(chip(code), "#FFFFFF", "#666666");
        expect(chip(code)).toHaveAccessibleName(/, 0 occurrences$/);
      } else {
        expectPalette(chip(code), fill, text);
        expect(chip(code)).not.toHaveClass("opacity-60");
      }
    });
    expectPalette(wordBlock(1), "#D7EBFD", "#525252");
    expect(saveMetadata).toHaveBeenCalledTimes(1);
    await second.user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    PRESETS.forEach(({ code }) => expectPalette(chip(code), "#FFFFFF", "#666666"));
    expectDefaultWord(1);
    expect(lastSavedMetadata()).toEqual({ words: {} });
  });

  it("undo/redo keeps unavailable chips muted and uncolored (127.1-2)", async () => {
    const { user } = renderHarness({ words: [makeWord(1, "Pro-3ms")] });
    await openPerson(user);
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    await user.click(screen.getByRole("button", { name: "Restore previous snapshot" }));
    expectPalette(chip("3ms"), "#D7EBFD", "#525252");
    expectPalette(chip("3fp"), "#FFFFFF", "#666666");
    expect(chip("3fp")).toHaveClass("opacity-60");
    await user.click(screen.getByRole("button", { name: "Restore next snapshot" }));
    expectPalette(chip("3ms"), "#FFFFFF", "#666666");
    expectPalette(chip("3fp"), "#FFFFFF", "#666666");
    expect(chip("3fp")).toHaveClass("opacity-60");
  });

  it("only fades zero-match chips, not valid highlighted chips in a view-only study (127.1)", async () => {
    const { user } = renderHarness({
      words: [makeWord(1, "Pro-3ms")],
      inViewMode: true,
      metadata: {
        words: { 1: { color: { fill: "#D7EBFD", text: "#525252", border: "#D9D9D9" } } },
        personGenderNumberHighlights: { "0": ["3ms", "3fp"] },
      },
    });
    await openPerson(user);
    expect(chip("3ms")).toBeDisabled();
    expect(chip("3ms")).not.toHaveClass("opacity-60");
    expectPalette(chip("3ms"), "#D7EBFD", "#525252");
    expect(chip("3fp")).toBeDisabled();
    expect(chip("3fp")).toHaveClass("opacity-60");
    expectPalette(chip("3fp"), "#FFFFFF", "#666666");
    expect(saveMetadata).not.toHaveBeenCalled();
  });

  it("Clear removes visible chip and word colors even when embedded word metadata is stale", async () => {
    const color = { fill: "#D7EBFD", text: "#525252", border: "#D9D9D9" };
    const { user, context } = renderHarness({
      words: [{ ...makeWord(1, "Pro-3ms"), metadata: { color } }],
      metadata: {
        words: { 1: { color } },
        personGenderNumberHighlights: { "0": ["3ms"] },
      },
      keepEmbeddedWordMetadata: true,
    });
    await openPerson(user);
    expectPalette(wordBlock(1), "#D7EBFD", "#525252");
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    expect(context().ctxStudyMetadata).toEqual({ words: {} });
    expect(context().ctxWordsColorMap.size).toBe(0);
    expectDefaultWord(1);
    expectPalette(chip("3ms"), "#FFFFFF", "#666666");
    expect(lastSavedMetadata()).toEqual({ words: {} });
  });

  it("clears back to normal colors and repeats the same scoped highlight deterministically", async () => {
    const { user, context } = renderHarness();
    await openPerson(user);
    await user.click(chip("2ms"));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    const firstMetadata = structuredClone(lastSavedMetadata());
    const firstMap = structuredClone(context().ctxWordsColorMap);

    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    expect(context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    expect(context().ctxWordsColorMap.size).toBe(0);
    expect(context().ctxHighlightCacheRef.current.size).toBe(0);
    expect(lastSavedMetadata()).toEqual({ words: {} });
    for (let id = 1; id <= 20; id++) expectDefaultWord(id);
    PRESETS.forEach(({ code }) => expectPalette(chip(code), "#FFFFFF", "#666666"));
    expect(chip("2ms")).toHaveAttribute("aria-pressed", "false");

    await user.click(chip("2ms"));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(lastSavedMetadata()).toEqual(firstMetadata);
    expect(context().ctxWordsColorMap).toEqual(firstMap);
    expect(saveMetadata).toHaveBeenCalledTimes(3);
  });

  it("external word deselection drops chip scope and the next highlight includes all codes", async () => {
    const { user, context } = renderHarness();
    await openPerson(user);
    await user.click(chip("2ms"));
    await user.click(screen.getByRole("button", { name: "Clear word selection" }));
    expectSelection(context(), []);
    expect(chip("2ms")).toHaveAttribute("aria-pressed", "false");
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe(ALL_SCOPE);
    expect(context().ctxWordsColorMap.size).toBe(13);
  });

  it("reacts to deselection through the real rendered WordBlock, not only harness setters", async () => {
    const { user, context } = renderHarness();
    await openPerson(user);
    await user.click(chip("2ms"));
    await user.click(within(wordBlock(3)).getByText("word-3"));
    await waitFor(() => expectSelection(context(), [11]));
    expect(chip("2ms")).toHaveAttribute("aria-pressed", "false");
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe(ALL_SCOPE);
    expect(context().ctxWordsColorMap.size).toBe(13);
  });

  it("preserves glosses, notes and structure while clearing old colors with the default flag", async () => {
    const metadata: StudyMetadata = {
      scaleValue: 2,
      boxStyle: { style: BoxDisplayStyle.box },
      lang: LanguageMode.Parallel,
      nonEnglishDisplayMode: NonEnglishDisplayMode.Transliteration,
      words: {
        1: {
          color: { fill: "#FF0000", text: "#000000", border: "#00FF00" },
          glossOverride: "He blessed",
          indent: 2, lineBreak: true, ignoreNewLine: true, stanzaDiv: true, stropheDiv: true,
          stanzaMd: { expanded: false, title: "A preserved stanza" },
          stropheMd: { expanded: true, notes: "Preserved strophe notes", color: { fill: "#FF0000" } },
        },
        14: {
          color: { fill: "#123456", text: "#FEDCBA" },
          glossOverride: "A preserved noun",
          indent: 1, stropheMd: { notes: "Unmatched-word notes", color: { border: "#123456" } },
        },
      },
    };
    const original = structuredClone(metadata);
    const { user, context } = renderHarness({
      metadata,
      colorMap: new Map([[1, { fill: "#00FF00", text: "#FFFFFF", source: "motif" }]]),
    });
    expectPalette(wordBlock(1), "#00FF00", "#FFFFFF");
    await openPerson(user);
    await user.click(chip("3ms"));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));

    const expected = structuredClone(original);
    expected.personGenderNumberHighlights = { "0": ["3ms"] };
    delete expected.words[1].stropheMd?.color;
    delete expected.words[14].color;
    delete expected.words[14].stropheMd?.color;
    for (const id of [1, 12, 13]) {
      expected.words[id] = {
        ...expected.words[id],
        color: { fill: "#D7EBFD", text: "#525252", border: "#D9D9D9" },
      };
    }
    expect(lastSavedMetadata()).toEqual(expected);
    expect(context().ctxStudyMetadata).toEqual(expected);
    expect(context().ctxStudyNotes).toBe(STUDY_NOTES);
    expect(wordBlock(1)).toHaveTextContent("He blessed");
    expect(wordBlock(14)).toHaveTextContent("A preserved noun");
    expectDefaultWord(14);
    expect(metadata).toEqual(original);

    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    delete expected.personGenderNumberHighlights;
    for (const id of [1, 12, 13]) {
      delete expected.words[id].color;
      if (Object.keys(expected.words[id]).length === 0) delete expected.words[id];
    }
    expect(lastSavedMetadata()).toEqual(expected);
    expectDefaultWord(1);
    expectDefaultWord(14);
    expect(context().ctxStudyNotes).toBe(STUDY_NOTES);
  });

  it("repaints legacy saved word colors without a persisted scope or transient highlight map", async () => {
    const words = makeWords().slice(0, 10);
    const first = renderHarness({ words });
    await openPerson(first.user);
    await first.user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    const saved = structuredClone(lastSavedMetadata());
    delete saved.personGenderNumberHighlights;
    first.unmount();

    const second = renderHarness({ words, metadata: saved });
    await openPerson(second.user);
    expect(second.context().ctxWordsColorMap.size).toBe(0);
    expect(second.context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    PRESETS.forEach(({ code, fill, text }, index) => {
      expectPalette(wordBlock(index + 1), fill, text);
      expectPalette(chip(code), fill, text);
    });
    expect(screen.getByRole("button", { name: "Smart Highlight" })).toBeEnabled();
    expect(saveMetadata).toHaveBeenCalledTimes(1);
    expect(second.historySpy).not.toHaveBeenCalled();
  });

  it("restores encoded chip scope, word colors and independent caches from history snapshots", async () => {
    const { user, context, historySpy } = renderHarness();
    await openPerson(user);
    await user.click(chip("3ms"));
    await user.click(chip("2ms"));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    const highlighted = structuredClone(context().ctxHistory[1]);
    const scope = "person-gender-number__3ms,2ms";
    expect(highlighted.activeHighlightIds.syntax).toBe(scope);
    expect(highlighted.highlightCache.get(`syntax::${scope}`)?.size).toBe(5);
    expect(historySpy.mock.calls[0][1]?.activeHighlightIds?.syntax).toBe(scope);

    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    expect(context().ctxHistory[1]).toEqual(highlighted);
    await user.click(screen.getByRole("button", { name: "Restore previous snapshot" }));
    expect(context().ctxStudyMetadata).toEqual(highlighted.metadata);
    expect(context().ctxWordsColorMap).toEqual(highlighted.wordsColorMap);
    expectPalette(chip("3ms"), "#D7EBFD", "#525252");
    expectPalette(chip("2ms"), "#7986CB", "#FFFFFF");
    expectPalette(chip("1cs"), "#FFFFFF", "#666666");
    expectPalette(chip("1cp"), "#FFFFFF", "#666666");
    expectPalette(wordBlock(11), "#FFF9C4", "#525252");
    expect(screen.getByRole("button", { name: "Clear Highlight" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Restore next snapshot" }));
    expect(context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    expectDefaultWord(11);
    expectPalette(chip("2ms"), "#FFFFFF", "#666666");
    await user.click(screen.getByRole("button", { name: "Restore previous snapshot" }));
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    expect(context().ctxWordsColorMap.size).toBe(0);
    expect(context().ctxHighlightCacheRef.current.size).toBe(0);
    expect(lastSavedMetadata()).toEqual({ words: {} });
    expect(saveMetadata).toHaveBeenCalledTimes(3);
  });

  it("keeps scope across accordion switches, then replaces it when returning to a previous Syntax highlight", async () => {
    const { user, context } = renderHarness();
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("parts-of-speech");
    await openPerson(user);
    await user.click(chip("2ms"));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("person-gender-number__2ms");
    expect(context().ctxHighlightCacheRef.current.has("syntax::parts-of-speech")).toBe(false);
    expectDefaultWord(14);

    await user.click(screen.getByRole("button", { name: "Verbal Stems" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("person-gender-number__2ms");
    await openPerson(user);
    expectPalette(chip("2ms"), "#7986CB", "#FFFFFF");
    expectPalette(chip("1cs"), "#FFFFFF", "#666666");
    expect(screen.getByRole("button", { name: "Clear Highlight" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Parts of Speech" }));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("parts-of-speech");
    expect([...context().ctxHighlightCacheRef.current.keys()]).toEqual(["syntax::parts-of-speech"]);
    expect(context().ctxWordsColorMap.has(14)).toBe(true);
    await openPerson(user);
    expect(screen.getByRole("button", { name: "Smart Highlight" })).toBeEnabled();
    expect(chip("2ms")).not.toHaveStyle({ backgroundColor: "#7986CB" });
    await user.click(screen.getByRole("button", { name: "Parts of Speech" }));
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    await openPerson(user);
    expect(context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    PRESETS.forEach(({ code }) => expectPalette(chip(code), "#FFFFFF", "#666666"));
    for (let id = 1; id <= 20; id++) expectDefaultWord(id);
    expect(saveMetadata).toHaveBeenCalledTimes(4);
  });

  it("supports native Enter and Space activation for chip selection and highlight/clear", async () => {
    const { user, context } = renderHarness();
    await openPerson(user);
    chip("3ms").focus();
    await user.keyboard("{Enter}");
    expectSelection(context(), [1, 12, 13]);
    expect(chip("3ms")).toHaveFocus();
    await user.keyboard(" ");
    expectSelection(context(), []);
    expect(chip("3ms")).toHaveAttribute("aria-pressed", "false");
    expect(saveMetadata).not.toHaveBeenCalled();
    screen.getByRole("button", { name: "Smart Highlight" }).focus();
    await user.keyboard("{Enter}");
    expect(context().ctxActiveHighlightIds.syntax).toBe(ALL_SCOPE);
    expect(screen.getByRole("button", { name: "Clear Highlight" })).toHaveFocus();
    await user.keyboard(" ");
    expect(context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    expect(saveMetadata).toHaveBeenCalledTimes(2);
  });

  it.each([
    { description: "empty passage", words: [] },
    { description: "missing/empty morphology", words: [makeWord(1), makeWord(2, "")] },
  ])("disables all chips and highlighting for $description", async ({ words }) => {
    const { user, context, historySpy } = renderHarness({ words });
    await openPerson(user);
    expect(screen.getAllByRole("button", { name: / occurrences$/ })).toHaveLength(10);
    for (const { code } of PRESETS) {
      expect(chip(code)).toBeDisabled();
      expect(chip(code)).toHaveAccessibleName(/, 0 occurrences$/);
      await user.click(chip(code));
    }
    expect(screen.getByRole("button", { name: "Smart Highlight" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expectSelection(context(), []);
    expect(context().ctxWordsColorMap.size).toBe(0);
    expect(saveMetadata).not.toHaveBeenCalled();
    expect(historySpy).not.toHaveBeenCalled();
  });

  it("guards view-only chip/highlight mutations while keeping the explanation available", async () => {
    const { user, context, historySpy } = renderHarness({ inViewMode: true });
    await openPerson(user);
    for (const { code } of PRESETS) {
      expect(chip(code)).toBeDisabled();
      await user.click(chip(code));
      fireEvent.click(chip(code));
    }
    const highlight = screen.getByRole("button", { name: "Smart Highlight" });
    expect(highlight).toBeDisabled();
    await user.click(highlight);
    fireEvent.click(highlight);
    expectSelection(context(), []);
    expect(context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    expect(context().ctxStudyMetadata).toEqual({ words: {} });
    expect(saveMetadata).not.toHaveBeenCalled();
    expect(historySpy).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "About Person, Gender, Number" }));
    expect(screen.getByRole("dialog", { name: "Person, Gender, Number" })).toHaveAttribute("open");
  });

  it("Verb Conjugations has an info dialog explaining the Jussive opt-in", async () => {
    const { user } = renderHarness();
    const info = screen.getByRole("button", { name: "About Verb Conjugations" });
    expect(screen.getByRole("button", { name: "Verb Conjugations" }).nextElementSibling).toBe(info);
    await user.click(info);
    const dialog = screen.getByRole("dialog", { name: "Verb Conjugations" });
    for (const heading of ["Overview", "Legend", "Notes"]) {
      expect(within(dialog).getByRole("heading", { name: heading })).toBeVisible();
    }
    expect(dialog).toHaveTextContent("Jussive is left out of Smart Highlight by default.");
    expect(screen.queryByRole("button", { name: "About Parts of Speech" })).not.toBeInTheDocument();
  });

  it("opens/closes a native dialog containing the full Overview, Legend and Notes", async () => {
    const { user } = renderHarness();
    const info = screen.getByRole("button", { name: "About Person, Gender, Number" });
    expect(info).toHaveAttribute("aria-haspopup", "dialog");
    expect(info.tagName).toBe("BUTTON");
    expect(info).toHaveClass("text-primary");
    expect(info.querySelector("svg")).toHaveAttribute("width", "18px");
    expect(info.querySelector("svg")).toHaveAttribute("height", "18px");
    expect(info.parentElement?.closest("button")).toBeNull();
    const heading = screen.getByRole("button", { name: "Person, Gender, Number" });
    expect(heading.nextElementSibling).toBe(info);
    expect(heading).not.toHaveClass("flex-1");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(info);
    expect(heading).toHaveAttribute("aria-expanded", "false");
    const dialog = screen.getByRole("dialog", { name: "Person, Gender, Number" });
    expect(dialog.tagName).toBe("DIALOG");
    expect(dialog).toHaveAttribute("open");
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
    for (const heading of ["Overview", "Legend", "Notes"]) {
      expect(within(dialog).getByRole("heading", { name: heading })).toBeVisible();
    }
    expect(dialog).toHaveTextContent(
      'This tool highlights every word carrying grammatical person (verb conjugation, imperative, pronominal suffix, or independent pronoun) to surface person and number shifts, a structural device in Hebrew poetry that often marks strophe and stanza boundaries. Common patterns include address shifting between speaker and community ("I will praise" to "let us praise"), and address to YHWH shifting from direct ("you") to descriptive ("he"), a classic hymnic pivot.',
    );
    expect(dialog).toHaveTextContent("Each code is Person, Gender, Number.");
    expect(dialog).toHaveTextContent("Person: 1st (speaker), 2nd (addressee), 3rd (other)");
    expect(dialog).toHaveTextContent("Gender: m (masculine), f (feminine), c (common, unmarked for gender)");
    expect(dialog).toHaveTextContent("Number: s (singular), p (plural)");
    expect(dialog).toHaveTextContent('For example, 2ms means 2nd person, masculine, singular: "you," addressing one person.');
    // The manual's "How to use" steps come first; the Notes list keeps its three notes.
    expect(within(dialog).getByRole("heading", { name: "How to use" })).toBeVisible();
    const notesList = within(dialog).getByRole("heading", { name: "Notes" }).nextElementSibling as HTMLElement;
    expect(within(notesList).getAllByRole("listitem")).toHaveLength(3);
    expect(dialog).toHaveTextContent(
      'Imperatives are included under 2nd person, since commands always address "you" (e.g., Imp-ms appears under 2ms).',
    );
    expect(dialog).toHaveTextContent(
      "3cp (3rd person common plural, used in perfect verbs) is grouped with 3mp and may include feminine subjects.",
    );
    expect(dialog).toHaveTextContent(
      'When a verb or imperative also carries a pronominal object suffix (e.g., "he will bless us," "praise him"), the smart highlighter colors the word by subject only, to reflect who is acting rather than who is receiving the action.',
    );
    await user.click(within(dialog).getByRole("heading", { name: "Overview" }));
    expect(dialog).toHaveAttribute("open");
    expect(HTMLDialogElement.prototype.close).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(dialog).not.toHaveAttribute("open");
    expect(HTMLDialogElement.prototype.close).toHaveBeenCalledTimes(1);
    await user.click(info);
    fireEvent.click(dialog);
    expect(dialog).not.toHaveAttribute("open");
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(2);
    expect(HTMLDialogElement.prototype.close).toHaveBeenCalledTimes(2);
    expect(saveMetadata).not.toHaveBeenCalled();
  });
});

describe("existing Syntax section regressions", () => {
  it.each([
    ["Psalm 1:3", "V-Qal-ConjPerf-3ms", "Consecutive Perfect"],
    ["Genesis 2:24", "V-Qal-ConjPerf-3ms", "Consecutive Perfect"],
    ["Genesis 1:3", "V-Qal-ConsecImperf-3ms", "Consecutive Imperfect"],
    ["Genesis 1:1", "V-Qal-Perf-3ms", "Perfect"],
    ["Psalm 1:2", "V-Qal-Imperf-3ms", "Imperfect"],
    ["Psalm 147:18", "V-Hifil-Imperf.Jus-3ms", "Imperfect"],
    ["case-insensitive", "v-qal-consecimperf-3ms", "Consecutive Imperfect"],
    ["case-insensitive", "V-QAL-CONJPERF-3MS", "Consecutive Perfect"],
    ["conjunction prefix", "Conj-w | V-Qal-ConsecImperf-3ms | 1cs", "Consecutive Imperfect"],
    ["legacy perfect", "V-Qal-Perfect-3ms", "Perfect"],
    ["legacy imperfect", "V-Qal-Imperfect-3ms", "Imperfect"],
  ])("classifies %s (%s) under exactly one of the four tense chips", (_, morphology, expected) => {
    const features = buildMorphFeatures(morphology)!;
    expect(verbConjugationLabels.slice(0, 4)
      .filter((label) => label.predicate(features)).map((label) => label.label)).toEqual([expected]);
  });

  it.each([undefined, "", "N-ms", "V-Qal-Imp-ms", "V-Qal-Inf", "V-Qal-Prtcpl-ms",
    // Cohortatives have their own chip, not Imperfect (Genesis 12:2).
    "V-Piel-ConjImperf.Cohort-1cs"])(
    "does not put unrelated morphology into the four tense chips: %s",
    (morphology) => {
      const features = buildMorphFeatures(morphology);
      expect(features ? verbConjugationLabels.slice(0, 4).filter((label) => label.predicate(features)) : [])
        .toEqual([]);
    },
  );

  it("colours jussives with the volitives only when the Jussive chip is selected", async () => {
    const { user } = renderHarness({
      words: [
        makeWord(1, "V-Qal-Imperf-3ms"), makeWord(2, "V-Hifil-Imperf.Jus-3ms"),
        makeWord(3, "V-Piel-Imp-mp"), makeWord(4, "V-Qal-Imperf.Cohort-1cs"),
      ],
    });
    await user.click(screen.getByRole("button", { name: "Verb Conjugations" }));
    await user.click(legacyChip("Imperative", 1));
    await user.click(legacyChip("Cohortative", 1));
    await user.click(legacyChip("Jussive", 1));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    for (const id of [2, 3, 4]) expectPalette(wordBlock(id), "#FFF176", "#000000");
    expectDefaultWord(1);
    expectPalette(legacyChip("Jussive", 1), "#FFF176", "#000000");
  });

  it("never shows another chip's preset, but shows its own preset or a hand-picked colour", async () => {
    const { user, context } = renderHarness({
      words: [makeWord(1, "V-Qal-Imperf-3ms"), makeWord(2, "V-Hifil-Imperf.Jus-3ms")],
    });
    await user.click(screen.getByRole("button", { name: "Verb Conjugations" }));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expectPalette(legacyChip("Imperfect", 2), "#1976D2", "#FFFFFF");
    expectPalette(legacyChip("Jussive", 1), "#FFFFFF", "#525252");

    // Adding Jussive: the word turns yellow, Jussive lights, Imperfect goes blank.
    await user.click(legacyChip("Jussive", 1));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expectPalette(wordBlock(2), "#FFF176", "#000000");
    expectPalette(legacyChip("Jussive", 1), "#FFF176", "#000000");
    expectPalette(legacyChip("Imperfect", 2), "#FFFFFF", "#525252");

    // A hand-picked colour that is no chip's preset still shows.
    act(() => {
      const ctx = context();
      ctx.ctxSetStudyMetadata({
        ...ctx.ctxStudyMetadata,
        words: { ...ctx.ctxStudyMetadata.words, 2: { color: { fill: "#00796B", text: "#FFFFFF" } } },
      });
      const map = new Map(ctx.ctxWordsColorMap);
      map.delete(2);
      ctx.ctxSetWordsColorMap(map);
    });
    expectPalette(legacyChip("Jussive", 1), "#00796B", "#FFFFFF");
  });

  it("renders nine conjugation chips in the requested two-column order and keeps their word groups exclusive", async () => {
    const morphologies = [
      "V-Qal-Perf-3ms", "V-Qal-Imperf-3ms",
      "V-Qal-ConsecImperf-3ms", "V-Qal-ConjPerf-3ms",
      "V-Qal-Prtcpl-ms", "V-Qal-Inf", "V-Qal-Imp-ms",
      "V-Piel-ConjImperf.Cohort-1cs", "V-Hifil-Imperf.Jus-3ms",
    ];
    const { user, context } = renderHarness({
      words: morphologies.map((morphology, i) => makeWord(i + 1, morphology)),
    });
    await user.click(screen.getByRole("button", { name: "Verb Conjugations" }));
    const labels = [
      ["Perfect", 1], ["Imperfect", 2],
      ["Consecutive Imperfect", 1], ["Consecutive Perfect", 1],
      ["Participle", 1], ["Infinitive", 1], ["Imperative", 1],
      ["Cohortative", 1], ["Jussive", 1],
    ] as const;
    const buttons = labels.map(([label, count]) => legacyChip(label, count));
    expect(buttons[0].parentElement?.parentElement).toHaveClass("grid", "grid-cols-2");
    expect([...buttons[0].parentElement!.parentElement!.querySelectorAll("button")]).toEqual(buttons);
    for (const [label, ids] of [
      ["Perfect", [1]], ["Imperfect", [2, 9]],
      ["Consecutive Imperfect", [3]], ["Consecutive Perfect", [4]],
    ] as const) {
      await user.click(legacyChip(label, ids.length));
      expectSelection(context(), [...ids]);
      await user.click(legacyChip(label, ids.length));
      expectSelection(context(), []);
    }
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxWordsColorMap.size).toBe(9);
    const saved = structuredClone(lastSavedMetadata());
    // Jussive is left out of the default highlight: the tagged word stays in
    // the imperfect chain, and the Imperfect chip still shows its colour.
    expect(saved.words[9].color).toEqual(saved.words[2].color);
    expectPalette(legacyChip("Imperfect", 2), saved.words[2].color!.fill!, saved.words[2].color!.text!);
    // The Jussive chip never wears the Imperfect preset its word carries.
    expectPalette(legacyChip("Jussive", 1), "#FFFFFF", "#525252");
    expect(saved.words[3].color).toEqual(saved.words[1].color);
    expect(saved.words[4].color).toEqual(saved.words[2].color);
    expect(saved.words[8].color).toEqual(saved.words[7].color);
    expect(saved.words[1].color?.fill).not.toBe(saved.words[2].color?.fill);
    for (const id of [1, 2, 3, 4]) {
      const color = saved.words[id].color!;
      expectPalette(wordBlock(id), color.fill!, color.text!);
    }
    expectPalette(legacyChip("Consecutive Imperfect", 1),
      saved.words[1].color!.fill!, saved.words[1].color!.text!);
    expectPalette(legacyChip("Consecutive Perfect", 1),
      saved.words[2].color!.fill!, saved.words[2].color!.text!);
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    for (let id = 1; id <= 9; id++) expectDefaultWord(id);
    await user.click(screen.getByRole("button", { name: "Restore previous snapshot" }));
    expect(context().ctxStudyMetadata).toEqual(saved);
    await user.click(screen.getByRole("button", { name: "Restore next snapshot" }));
    expect(context().ctxWordsColorMap.size).toBe(0);
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(lastSavedMetadata()).toEqual(saved);
    await openPerson(user);
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expectPalette(wordBlock(7), "#7986CB", "#FFFFFF");
    expectPalette(wordBlock(8), "#FFF9C4", "#525252");
    expect(context().ctxActiveHighlightIds.syntax).toContain("person-gender-number__");
  });

  it("restores persisted consecutive word/chip colors after reload without changing PGN counts", async () => {
    const words = [makeWord(1, "V-Qal-ConsecImperf-3ms"), makeWord(2, "V-Qal-ConjPerf-3cp")];
    const first = renderHarness({ words });
    await first.user.click(screen.getByRole("button", { name: "Verb Conjugations" }));
    expect(legacyChip("Perfect", 0)).toBeDisabled();
    expect(legacyChip("Imperfect", 0)).toBeDisabled();
    await first.user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    const saved = structuredClone(lastSavedMetadata());
    first.unmount();
    const second = renderHarness({ words, metadata: JSON.parse(JSON.stringify(saved)) });
    await second.user.click(screen.getByRole("button", { name: "Verb Conjugations" }));
    for (const [label, id] of [["Consecutive Imperfect", 1], ["Consecutive Perfect", 2]] as const) {
      const color = saved.words[id].color!;
      expectPalette(legacyChip(label, 1), color.fill!, color.text!);
      expectPalette(wordBlock(id), color.fill!, color.text!);
    }
    await openPerson(second.user);
    expect(chip("3ms")).toHaveAccessibleName(/, 1 occurrences$/);
    expect(chip("3mp")).toHaveAccessibleName(/, 1 occurrences$/);
  });

  it("preserves all parts-of-speech counts, additive selections, whole-section highlighting and clear", async () => {
    const morphologies = [
      "V-Qal-Perf-3ms", "N-ms", "Adj-ms", "Adv-NegPrt", "Adv",
      "Part-DirObj", "Pro-3ms", "Interrog", "Interjection", "Conj", "N-proper", "Prep",
    ];
    const labels = [
      "Verb", "Noun", "Adjective", "Negative Particle", "Adverb", "Object Marker",
      "Pronoun", "Interrogative", "Interjection", "Conjunction", "Proper Noun", "Preposition",
    ];
    const { user, context } = renderHarness({
      words: morphologies.map((morphology, index) => makeWord(index + 1, morphology)),
    });
    labels.forEach((label) => expect(legacyChip(label, 1)).toBeEnabled());
    await user.click(legacyChip("Verb", 1));
    await user.click(legacyChip("Noun", 1));
    expectSelection(context(), [1, 2]);
    await user.click(legacyChip("Verb", 1));
    expectSelection(context(), [2]);
    expect(context().ctxSelectedStrophes).toEqual([]);
    // A selected label limits Smart Highlight to that label, then clears the selection.
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("parts-of-speech::pos-noun");
    expect([...context().ctxWordsColorMap.keys()]).toEqual([2]);
    expectSelection(context(), []);
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    expect(context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    // Nothing selected and nothing highlighted: whole section.
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("parts-of-speech");
    expect([...context().ctxWordsColorMap.keys()].sort((a, b) => a - b))
      .toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12]);
    expectDefaultWord(10);
    expect(wordBlock(12)).toHaveStyle({ borderColor: "#000000" });
    for (const [id, color] of context().ctxWordsColorMap) {
      const { source, ...persisted } = color;
      expect(source).toBe("syntax");
      expect(lastSavedMetadata().words[id].color).toEqual(persisted);
      if (color.fill) expect(wordBlock(id)).toHaveStyle({ backgroundColor: color.fill });
    }
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    for (let id = 1; id <= 12; id++) expectDefaultWord(id);
    expect(context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    expect(lastSavedMetadata()).toEqual({ words: {} });
    expect(saveMetadata).toHaveBeenCalledTimes(4);
  });

  it("keeps Perfect and Imperfect disjoint in counts/selections and applies distinct conjugation colors", async () => {
    const { user, context } = renderHarness({
      words: [
        makeWord(1, "V-Qal-Perf-3ms"),
        makeWord(2, "V-Piel-Imperf.h-1cs"),
        makeWord(3, "V-Niphal-Perfect-3mp"),
        makeWord(4, "V-Pual-Imperfect-2mp"),
      ],
    });
    await user.click(screen.getByRole("button", { name: "Verb Conjugations" }));
    expect(legacyChip("Perfect", 2)).toBeEnabled();
    expect(legacyChip("Imperfect", 2)).toBeEnabled();
    await user.click(legacyChip("Perfect", 2));
    expectSelection(context(), [1, 3]);
    await user.click(legacyChip("Imperfect", 2));
    expectSelection(context(), [1, 2, 3, 4]);
    await user.click(legacyChip("Perfect", 2));
    expectSelection(context(), [2, 4]);
    await user.click(legacyChip("Imperfect", 2));
    expectSelection(context(), []);
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    const saved = lastSavedMetadata();
    expect(context().ctxActiveHighlightIds.syntax).toBe("verb-conjugations");
    expect(saved.words[1].color).toEqual(saved.words[3].color);
    expect(saved.words[2].color).toEqual(saved.words[4].color);
    expect(saved.words[1].color?.fill).not.toEqual(saved.words[2].color?.fill);
    expect(context().ctxWordsColorMap.size).toBe(4);
    for (const id of [1, 2, 3, 4]) {
      const color = saved.words[id].color;
      expect(color?.fill).toBeTruthy();
      expect(wordBlock(id)).toHaveStyle({ backgroundColor: color?.fill, color: color?.text });
    }
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    for (const id of [1, 2, 3, 4]) expectDefaultWord(id);
    expect(lastSavedMetadata()).toEqual({ words: {} });
    expect(saveMetadata).toHaveBeenCalledTimes(2);
  });

  it("preserves seven verbal-stem selections and exact whole-section Smart Highlight/Clear palettes", async () => {
    const stems = [
      { label: "Qal", fill: "#F8BBD0", text: "#000000" },
      { label: "Niphal", fill: "#E91E63", text: "#FFFFFF" },
      { label: "Piel", fill: "#B3E5FC", text: "#000000" },
      { label: "Pual", fill: "#03A9F4", text: "#FFFFFF" },
      { label: "Hifil", fill: "#DCEDC8", text: "#000000" },
      { label: "Hofal", fill: "#4CAF50", text: "#FFFFFF" },
      { label: "Hitpael", fill: "#388E3C", text: "#FFFFFF" },
    ];
    const { user, context } = renderHarness({
      words: stems.map(({ label }, index) => makeWord(index + 1, `V-${label}-Perf-3ms`)),
    });
    await user.click(screen.getByRole("button", { name: "Verbal Stems" }));
    stems.forEach(({ label }) => expect(legacyChip(label, 1)).toBeEnabled());
    await user.click(legacyChip("Qal", 1));
    await user.click(legacyChip("Piel", 1));
    expectSelection(context(), [1, 3]);
    await user.click(legacyChip("Qal", 1));
    expectSelection(context(), [3]);
    await user.click(legacyChip("Piel", 1));
    expectSelection(context(), []);
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("verbal-stems");
    expect(context().ctxWordsColorMap.size).toBe(7);
    stems.forEach(({ label, fill, text }, index) => {
      expectPalette(legacyChip(label, 1), fill, text);
      expectPalette(wordBlock(index + 1), fill, text);
      expect(lastSavedMetadata().words[index + 1].color).toEqual({ fill, text, border: "#D9D9D9" });
    });
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    for (let id = 1; id <= 7; id++) expectDefaultWord(id);
    expect(context().ctxWordsColorMap.size).toBe(0);
    expect(lastSavedMetadata()).toEqual({ words: {} });
    expect(saveMetadata).toHaveBeenCalledTimes(2);
  });

  it("follows the shared selection rule per section: subset, add, clear, undo/redo, all", async () => {
    const stems = [
      { label: "Qal", fill: "#F8BBD0", text: "#000000" },
      { label: "Niphal", fill: "#E91E63", text: "#FFFFFF" },
      { label: "Piel", fill: "#B3E5FC", text: "#000000" },
    ];
    const { user, context } = renderHarness({
      words: stems.map(({ label }, index) => makeWord(index + 1, `V-${label}-Perf-3ms`)),
    });
    await user.click(screen.getByRole("button", { name: "Verbal Stems" }));
    const coloured = () => [...context().ctxWordsColorMap.keys()].sort((a, b) => a - b);

    // 1. Some chips selected → only those, then the selection clears.
    await user.click(legacyChip("Qal", 1));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("verbal-stems::vs-qal");
    expect(coloured()).toEqual([1]);
    expectPalette(wordBlock(1), stems[0].fill, stems[0].text);
    expectPalette(legacyChip("Qal", 1), stems[0].fill, stems[0].text);
    expectDefaultWord(2);
    expectSelection(context(), []);
    expect(screen.getByRole("button", { name: "Clear Highlight" })).toBeEnabled();

    // Selecting more turns the button back into "Smart Highlight" and adds them.
    await user.click(legacyChip("Piel", 1));
    expect(screen.queryByRole("button", { name: "Clear Highlight" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("verbal-stems::vs-qal,vs-piel");
    expect(coloured()).toEqual([1, 3]);
    expectPalette(wordBlock(1), stems[0].fill, stems[0].text);
    expectPalette(wordBlock(3), stems[2].fill, stems[2].text);
    expectPalette(legacyChip("Piel", 1), stems[2].fill, stems[2].text);
    expectDefaultWord(2);
    expectSelection(context(), []);
    const accumulated = structuredClone(lastSavedMetadata());

    // Undo/redo walk the accumulated highlights.
    await user.click(screen.getByRole("button", { name: "Restore previous snapshot" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("verbal-stems::vs-qal");
    expect(coloured()).toEqual([1]);
    await user.click(screen.getByRole("button", { name: "Restore next snapshot" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("verbal-stems::vs-qal,vs-piel");
    expect(context().ctxStudyMetadata).toEqual(accumulated);

    // 2. Nothing selected, something highlighted → Clear restores prior colours.
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));
    expect(context().ctxActiveHighlightIds).toEqual(NO_HIGHLIGHTS);
    for (let id = 1; id <= 3; id++) expectDefaultWord(id);

    // 3. Nothing selected, nothing highlighted → every chip, same preset colours.
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("verbal-stems");
    stems.forEach(({ fill, text }, index) => expectPalette(wordBlock(index + 1), fill, text));
    await user.click(screen.getByRole("button", { name: "Clear Highlight" }));

    // Selecting every chip collapses to the bare "all" id.
    for (const { label } of stems) await user.click(legacyChip(label, 1));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("verbal-stems");

    // Another section's active highlight is not "highlighted" for this one.
    await user.click(screen.getByRole("button", { name: "Parts of Speech" }));
    await user.click(screen.getByRole("button", { name: "Smart Highlight" }));
    expect(context().ctxActiveHighlightIds.syntax).toBe("parts-of-speech");
  });

  it.each(["Parts of Speech", "Verb Conjugations", "Verbal Stems"])(
    "keeps %s Smart Highlight disabled in view mode",
    async (section) => {
      const { user } = renderHarness({ inViewMode: true });
      if (section !== "Parts of Speech") {
        await user.click(screen.getByRole("button", { name: section }));
      }
      const highlight = screen.getByRole("button", { name: "Smart Highlight" });
      expect(highlight).toBeDisabled();
      await user.click(highlight);
      expect(saveMetadata).not.toHaveBeenCalled();
    },
  );
});
