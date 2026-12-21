import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import type { ColorData, StudyMetadata } from "@/lib/data";
import { LETTER_COLORS_OFF } from "@/lib/letterColors";

vi.mock("../index", async () => {
  const ReactMod = await import("react");
  return {
    FormatContext: ReactMod.createContext({} as any),
    cloneHighlightCache: (c: unknown) => c,
    cloneWordsColorMap: (m: unknown) => m,
  };
});
vi.mock("@/lib/studyPersistence", () => ({ updateMetadataInDb: vi.fn() }));

import { ClearFormatBtn } from "./Buttons";
import { FormatContext } from "../index";

const makeContext = (selectedWordIds: number[], strophes: { stropheId: number; wordIds: number[][] }[]) => ({
  ctxStudyId: "s1",
  ctxStudyMetadata: { words: {} } as StudyMetadata,
  ctxAddToHistory: vi.fn(),
  ctxNumSelectedWords: selectedWordIds.length,
  ctxSelectedWords: selectedWordIds.map((wordId) => ({ wordId })),
  ctxNumSelectedStrophes: strophes.length,
  ctxSelectedStrophes: strophes.map(({ stropheId, wordIds }) => ({
    stropheId,
    lines: wordIds.map((line) => ({ words: line.map((wordId) => ({ wordId })) })),
  })),
  ctxSetColorFill: vi.fn(),
  ctxSetBorderColor: vi.fn(),
  ctxSetTextColor: vi.fn(),
  ctxSetWordsColorMap: vi.fn(),
  ctxWordsColorMap: new Map<number, ColorData>(),
  ctxHighlightCacheRef: { current: new Map() },
  ctxActiveHighlightIds: {},
  ctxSetActiveHighlightId: vi.fn(),
  ctxLetterColors: { ...LETTER_COLORS_OFF, letterOn: true, letterIds: ["aleph"], clearedWordIds: [1] },
  ctxSetLetterColors: vi.fn(),
});

describe("ClearFormatBtn", () => {
  it("takes letter colours off the selected words only", () => {
    const ctx = makeContext([3, 7], []);
    const { container } = render(
      <FormatContext.Provider value={ctx as any}>
        <ClearFormatBtn setColorAction={vi.fn()} />
      </FormatContext.Provider>,
    );
    fireEvent.click(container.querySelector("button")!);
    const next = { ...LETTER_COLORS_OFF, letterOn: true, letterIds: ["aleph"], clearedWordIds: [1, 3, 7] };
    expect(ctx.ctxSetLetterColors).toHaveBeenCalledWith(next);
    // One undo step that knows the letter colours before and after.
    expect(ctx.ctxAddToHistory).toHaveBeenCalledTimes(1);
    expect(ctx.ctxAddToHistory.mock.calls[0][1].letterColors).toEqual(next);
  });

  it("takes letter colours off every word of a selected strophe", () => {
    const ctx = makeContext([], [{ stropheId: 1, wordIds: [[10, 11], [12]] }]);
    const { container } = render(
      <FormatContext.Provider value={ctx as any}>
        <ClearFormatBtn setColorAction={vi.fn()} />
      </FormatContext.Provider>,
    );
    fireEvent.click(container.querySelector("button")!);
    expect(ctx.ctxSetLetterColors.mock.calls[0][0].clearedWordIds).toEqual([1, 10, 11, 12]);
  });

  it("adds no undo step when the selection has no colour of any kind", () => {
    const ctx = { ...makeContext([3], []), ctxLetterColors: LETTER_COLORS_OFF };
    const { container } = render(
      <FormatContext.Provider value={ctx as any}>
        <ClearFormatBtn setColorAction={vi.fn()} />
      </FormatContext.Provider>,
    );
    fireEvent.click(container.querySelector("button")!);
    expect(ctx.ctxSetLetterColors).not.toHaveBeenCalled();
    expect(ctx.ctxAddToHistory).not.toHaveBeenCalled();
  });
});
