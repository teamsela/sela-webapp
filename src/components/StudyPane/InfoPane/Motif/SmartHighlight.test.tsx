/**
 * Smart Highlight selection rule for Motif → Repeated words.
 *
 * Only the StudyPane root (FormatContext) and the DB action are replaced; the
 * real IdenticalWord/IdenticalWordBlock chips, Motif SmartHighlight and
 * useHighlightManager run against a small stateful harness with history.
 */
import React, { useRef, useState } from "react";
import type { ContextType } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { ColorData, ColorSource, PassageProps, StudyMetadata, WordProps } from "@/lib/data";
import { LanguageMode } from "@/lib/types";
import { IDENTICAL_WORD_COLOR_PALETTE } from "@/lib/userColorPalette";
import type { HistoryEntry } from "../..";

vi.mock("../../index", async () => {
  const { createContext } = await import("react");
  const colors = await import("@/lib/colors");
  return {
    FormatContext: createContext({} as ContextType<typeof import("../..").FormatContext>),
    DEFAULT_COLOR_FILL: colors.DEFAULT_COLOR_FILL,
    DEFAULT_BORDER_COLOR: colors.DEFAULT_BORDER_COLOR,
    DEFAULT_TEXT_COLOR: colors.DEFAULT_TEXT_COLOR,
  };
});

vi.mock("@/lib/actions", () => ({
  updateMetadataInDb: vi.fn().mockResolvedValue(undefined),
}));

import { updateMetadataInDb } from "@/lib/actions";
import { FormatContext } from "../..";
import IdenticalWord from "./IdenticalWord";

type FormatState = ContextType<typeof FormatContext>;

const NO_HIGHLIGHTS: Record<ColorSource, string | null> = {
  syntax: null, motif: null, structure: null, pausal: null,
};

const makeWord = (wordId: number, strongNumber: number, gloss: string): WordProps =>
  ({
    wordId, strongNumber, ETCBCgloss: gloss, gloss,
    stanzaId: 1, stropheId: 1, lineId: 1, chapter: 1, verse: 1, metadata: {},
    motifData: { lemma: gloss, lemmaGloss: gloss, relatedStrongNums: undefined, categories: [] },
  }) as unknown as WordProps;

// Chips sort by count: alpha (1,2,3) → index 0, beta (4,5) → 1, gamma (6,7) → 2.
// Word 8 appears once, so it is not a chip.
const WORDS: WordProps[] = [
  makeWord(1, 100, "alpha"), makeWord(4, 200, "beta"), makeWord(2, 100, "alpha"),
  makeWord(6, 300, "gamma"), makeWord(3, 100, "alpha"), makeWord(5, 200, "beta"),
  makeWord(7, 300, "gamma"), makeWord(8, 400, "delta"),
];
const CHIP_WORDS = { alpha: [1, 2, 3], beta: [4, 5], gamma: [6, 7] } as const;
const FILL = {
  alpha: IDENTICAL_WORD_COLOR_PALETTE[0],
  beta: IDENTICAL_WORD_COLOR_PALETTE[1],
  gamma: IDENTICAL_WORD_COLOR_PALETTE[2],
};

const passage = {
  stanzaProps: [{ stanzaId: 1, metadata: {}, strophes: [{ stropheId: 1, metadata: {}, lines: [{ lineId: 1, words: WORDS }] }] }],
} as unknown as PassageProps;

const noop = () => {};

function Harness({ onContext }: { onContext: (c: FormatState) => void }) {
  const [metadata, setMetadata] = useState<StudyMetadata>({ words: {} });
  const [colorMap, setColorMap] = useState(new Map<number, ColorData>());
  const [selectedWords, setSelectedWords] = useState<WordProps[]>([]);
  const [activeIds, setActiveIds] = useState(NO_HIGHLIGHTS);
  const cacheRef = useRef<HistoryEntry["highlightCache"]>(new Map());
  const [history, setHistory] = useState<HistoryEntry[]>([{
    metadata: { words: {} }, wordsColorMap: new Map(), activeHighlightIds: NO_HIGHLIGHTS, highlightCache: new Map(),
  }]);
  const [pointer, setPointer] = useState(0);

  const context = {
    ctxStudyId: "motif-study",
    ctxPassageProps: passage,
    ctxStudyMetadata: metadata,
    ctxSetStudyMetadata: setMetadata,
    ctxWordsColorMap: colorMap,
    ctxSetWordsColorMap: setColorMap,
    ctxSelectedWords: selectedWords,
    ctxSetSelectedWords: setSelectedWords,
    ctxSetNumSelectedWords: noop,
    ctxSetSelectedStrophes: noop,
    ctxLanguageMode: LanguageMode.English,
    ctxInViewMode: false,
    ctxActiveHighlightIds: activeIds,
    ctxSetActiveHighlightId: (source: ColorSource, id: string | null) =>
      setActiveIds((prev) => ({ ...prev, [source]: id })),
    ctxHighlightCacheRef: cacheRef,
    ctxSetColorAction: noop,
    ctxAddToHistory: (next: StudyMetadata, options?: Partial<HistoryEntry>) => {
      const entry = structuredClone({
        metadata: next,
        wordsColorMap: options?.wordsColorMap ?? colorMap,
        activeHighlightIds: options?.activeHighlightIds ?? activeIds,
        highlightCache: options?.highlightCache ?? cacheRef.current,
      });
      setHistory([...history.slice(0, pointer + 1), entry]);
      setPointer(pointer + 1);
    },
  } as unknown as FormatState;
  onContext(context);

  const restore = (next: number) => {
    const entry = structuredClone(history[next]);
    setMetadata(entry.metadata);
    setColorMap(entry.wordsColorMap);
    setActiveIds(entry.activeHighlightIds);
    cacheRef.current = entry.highlightCache;
    setPointer(next);
  };

  return (
    <FormatContext.Provider value={context}>
      <button disabled={pointer === 0} onClick={() => restore(pointer - 1)}>Undo</button>
      <button disabled={pointer === history.length - 1} onClick={() => restore(pointer + 1)}>Redo</button>
      <IdenticalWord />
    </FormatContext.Provider>
  );
}

const setup = () => {
  let current: FormatState | undefined;
  render(<Harness onContext={(c) => { current = c; }} />);
  return { user: userEvent.setup(), ctx: () => current! };
};

const smart = () => screen.getByRole("button", { name: "Smart Highlight" });
const clear = () => screen.getByRole("button", { name: "Clear Highlight" });
const chip = (gloss: keyof typeof CHIP_WORDS) => screen.getByText(gloss);

const coloured = (ctx: FormatState) =>
  [...ctx.ctxWordsColorMap.keys()].sort((a, b) => a - b);

const expectChipColour = (ctx: FormatState, gloss: keyof typeof CHIP_WORDS) =>
  CHIP_WORDS[gloss].forEach((id) =>
    expect(ctx.ctxWordsColorMap.get(id)?.fill).toBe(FILL[gloss]));

beforeEach(() => vi.mocked(updateMetadataInDb).mockClear());

describe("Motif repeated words Smart Highlight", () => {
  it("highlights every chip under the bare id when nothing is selected, and clears", async () => {
    const { user, ctx } = setup();
    await user.click(smart());
    expect(ctx().ctxActiveHighlightIds.motif).toBe("motif-identical");
    expect(coloured(ctx())).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expectChipColour(ctx(), "alpha");
    expectChipColour(ctx(), "beta");
    expectChipColour(ctx(), "gamma");
    await user.click(clear());
    expect(ctx().ctxActiveHighlightIds.motif).toBeNull();
    expect(coloured(ctx())).toEqual([]);
  });

  it("colours only selected chips, adds later selections, clears, then highlights all", async () => {
    const { user, ctx } = setup();

    await user.click(chip("beta"));
    expect(smart()).toBeEnabled();
    await user.click(smart());
    expect(ctx().ctxActiveHighlightIds.motif).toBe("motif-identical::4");
    expect(coloured(ctx())).toEqual([4, 5]);
    // Same preset colour as in highlight-all (position in the full list).
    expectChipColour(ctx(), "beta");
    expect(ctx().ctxSelectedWords).toEqual([]);
    expect(clear()).toBeEnabled();

    // A new selection turns the button back into "Smart Highlight" and adds to it.
    await user.click(chip("gamma"));
    expect(screen.queryByRole("button", { name: "Clear Highlight" })).not.toBeInTheDocument();
    await user.click(smart());
    expect(ctx().ctxActiveHighlightIds.motif).toBe("motif-identical::4,6");
    expect(coloured(ctx())).toEqual([4, 5, 6, 7]);
    expectChipColour(ctx(), "beta");
    expectChipColour(ctx(), "gamma");
    expect(ctx().ctxSelectedWords).toEqual([]);
    expect(updateMetadataInDb).toHaveBeenCalledTimes(2);

    // Re-selecting an already highlighted chip only clears the selection.
    await user.click(chip("gamma"));
    await user.click(smart());
    expect(ctx().ctxActiveHighlightIds.motif).toBe("motif-identical::4,6");
    expect(ctx().ctxSelectedWords).toEqual([]);
    expect(updateMetadataInDb).toHaveBeenCalledTimes(2);

    // Undo goes back to beta only, redo restores beta + gamma.
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(ctx().ctxActiveHighlightIds.motif).toBe("motif-identical::4");
    expect(coloured(ctx())).toEqual([4, 5]);
    await user.click(screen.getByRole("button", { name: "Redo" }));
    expect(ctx().ctxActiveHighlightIds.motif).toBe("motif-identical::4,6");
    expect(coloured(ctx())).toEqual([4, 5, 6, 7]);

    // Selecting the last chip completes the set, which collapses to the bare id.
    await user.click(chip("alpha"));
    await user.click(smart());
    expect(ctx().ctxActiveHighlightIds.motif).toBe("motif-identical");
    expect(coloured(ctx())).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expectChipColour(ctx(), "alpha");

    await user.click(clear());
    expect(ctx().ctxActiveHighlightIds.motif).toBeNull();
    expect(coloured(ctx())).toEqual([]);

    await user.click(smart());
    expect(ctx().ctxActiveHighlightIds.motif).toBe("motif-identical");
    expect(coloured(ctx())).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});
