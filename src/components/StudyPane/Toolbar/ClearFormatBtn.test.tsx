import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import type { ColorData, StudyMetadata } from "@/lib/data";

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
  ctxClearLetterColorsForWords: vi.fn(),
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
    expect(ctx.ctxClearLetterColorsForWords).toHaveBeenCalledWith([3, 7]);
  });

  it("takes letter colours off every word of a selected strophe", () => {
    const ctx = makeContext([], [{ stropheId: 1, wordIds: [[10, 11], [12]] }]);
    const { container } = render(
      <FormatContext.Provider value={ctx as any}>
        <ClearFormatBtn setColorAction={vi.fn()} />
      </FormatContext.Provider>,
    );
    fireEvent.click(container.querySelector("button")!);
    expect(ctx.ctxClearLetterColorsForWords).toHaveBeenCalledWith([10, 11, 12]);
  });
});
