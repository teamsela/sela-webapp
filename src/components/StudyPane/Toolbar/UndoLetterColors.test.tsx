import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { LETTER_COLORS_OFF, type LetterColorState } from "@/lib/letterColors";

vi.mock("../index", async () => {
  const ReactMod = await import("react");
  return {
    FormatContext: ReactMod.createContext({} as any),
    cloneHighlightCache: (c: unknown) => c,
    cloneWordsColorMap: (m: unknown) => m,
  };
});
vi.mock("@/lib/studyPersistence", () => ({ updateMetadataInDb: vi.fn() }));

import { UndoBtn, RedoBtn } from "./Buttons";
import { FormatContext } from "../index";

const on: LetterColorState = { ...LETTER_COLORS_OFF, soundOn: true, soundIds: ["sibilants"] };
const entry = (before?: LetterColorState, after?: LetterColorState) => ({
  metadata: { words: {} },
  wordsColorMap: new Map(),
  activeHighlightIds: { syntax: null, motif: null, structure: null, pausal: null },
  highlightCache: new Map(),
  letterColorsBefore: before,
  letterColors: after,
});

const context = (history: ReturnType<typeof entry>[], pointer: number) => ({
  ctxStudyId: "s1",
  ctxSetStudyMetadata: vi.fn(),
  ctxHistory: history,
  ctxPointer: pointer,
  ctxSetPointer: vi.fn(),
  ctxSetWordsColorMap: vi.fn(),
  ctxSetActiveHighlightId: vi.fn(),
  ctxHighlightCacheRef: { current: new Map() },
  ctxSetLetterColors: vi.fn(),
});

const click = (Btn: React.FC, ctx: ReturnType<typeof context>) => {
  const { container } = render(
    <FormatContext.Provider value={ctx as any}>
      <Btn />
    </FormatContext.Provider>,
  );
  fireEvent.click(container.querySelector("button")!);
};

describe("Undo / Redo and letter colours", () => {
  it("undoing a clear brings the letter colours back, and redo clears them again", () => {
    const history = [entry(on, on), entry(on, LETTER_COLORS_OFF)];
    const undo = context(history, 1);
    click(UndoBtn, undo);
    expect(undo.ctxSetLetterColors).toHaveBeenCalledWith(on);

    const redo = context(history, 0);
    click(RedoBtn, redo);
    expect(redo.ctxSetLetterColors).toHaveBeenCalledWith(LETTER_COLORS_OFF);
  });

  it("leaves letter colours alone when the step did not change them", () => {
    const history = [entry(on, on), entry(LETTER_COLORS_OFF, LETTER_COLORS_OFF)];
    const undo = context(history, 1);
    click(UndoBtn, undo);
    expect(undo.ctxSetLetterColors).not.toHaveBeenCalled();
  });
});
