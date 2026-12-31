import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { BoxDisplayStyle, LanguageMode, NonEnglishDisplayMode } from "@/lib/types";
import type { StudyMetadata } from "@/lib/data";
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
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { FormatContext } from "../index";

const heading = (title: string, firstWordId: number, lastWordId: number) => ({ title, text: "", firstWordId, lastWordId });
const joined = heading("Two ways | The wicked", 1, 20);
const beforeMerge = JSON.stringify({ strophes: null, layerStrophes: { "0": [heading("Two ways", 1, 10), heading("The wicked", 11, 20)] } });
const afterMerge = JSON.stringify({ strophes: null, layerStrophes: { "0": [joined] } });

const on: LetterColorState = { ...LETTER_COLORS_OFF, soundOn: true, soundIds: ["sibilants"] };
const entry = (
  before?: LetterColorState,
  after?: LetterColorState,
  extra: { headingsBefore?: string; headings?: string; activeLayerId?: number } = {},
) => ({
  metadata: {
    words: {},
    activeLayerId: extra.activeLayerId ?? 0,
    layerDefs: [{ id: 0, name: "Default" }, { id: 1, name: "Layer 2" }],
  },
  headingsBefore: extra.headingsBefore,
  headings: extra.headings,
  wordsColorMap: new Map(),
  activeHighlightIds: { syntax: null, motif: null, structure: null, pausal: null },
  highlightCache: new Map(),
  letterColorsBefore: before,
  letterColors: after,
});

const context = (history: ReturnType<typeof entry>[], pointer: number, activeLayerId = 0) => ({
  ctxStudyId: "s1",
  ctxStudyMetadata: { words: {} } as StudyMetadata,
  ctxSetStudyMetadata: vi.fn(),
  ctxHistory: history,
  ctxPointer: pointer,
  ctxSetPointer: vi.fn(),
  ctxSetWordsColorMap: vi.fn(),
  ctxSetActiveHighlightId: vi.fn(),
  ctxHighlightCacheRef: { current: new Map() },
  ctxSetLetterColors: vi.fn(),
  ctxStudyNotes: JSON.stringify({ main: "note", layerNotes: { "0": "keep me" }, layerStrophes: { "0": [joined] } }),
  ctxSetStudyNotes: vi.fn(),
  ctxPracticeMode: true, // nothing is sent to the server
  ctxActiveLayerId: activeLayerId,
});

const click = (Btn: React.FC, ctx: ReturnType<typeof context>) => {
  const { container } = render(
    <FormatContext.Provider value={ctx as any}>
      <Btn />
    </FormatContext.Provider>,
  );
  fireEvent.click(container.querySelector("button")!);
  return container;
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

  it("undoing a strophe merge splits the joined heading back, and leaves layer notes alone", () => {
    const history = [entry(undefined, undefined), entry(on, on, { headingsBefore: beforeMerge, headings: afterMerge })];
    const undo = context(history, 1);
    click(UndoBtn, undo);
    const restored = JSON.parse(undo.ctxSetStudyNotes.mock.calls[0][0]);
    expect(restored.layerStrophes["0"].map((h: { title: string }) => h.title)).toEqual(["Two ways", "The wicked"]);
    expect(restored.layerNotes).toEqual({ "0": "keep me" });
    expect(restored.main).toBe("note");

    const redo = context(history, 0);
    redo.ctxStudyNotes = JSON.stringify({ main: "note", layerStrophes: JSON.parse(beforeMerge).layerStrophes });
    click(RedoBtn, redo);
    const merged = JSON.parse(redo.ctxSetStudyNotes.mock.calls[0][0]);
    expect(merged.layerStrophes["0"].map((h: { title: string }) => h.title)).toEqual(["Two ways | The wicked"]);
  });

  it("says so when undo switches to another layer", () => {
    const history = [entry(undefined, undefined, { activeLayerId: 0 }), entry(undefined, undefined, { activeLayerId: 1 })];
    const undo = context(history, 1, 1);
    click(UndoBtn, undo);
    expect(screen.getByRole("status").textContent).toBe("Undo switched you to Default");
  });

  it("shows no notice when the step is on the layer you are on", () => {
    const history = [entry(), entry()];
    click(UndoBtn, context(history, 1));
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("Undo / Redo and how the passage is shown", () => {
  const single = { lang: LanguageMode.English };
  const parallel = {
    lang: LanguageMode.Parallel,
    nonEnglishDisplayMode: NonEnglishDisplayMode.HebrewTransliteration,
    boxStyle: { style: BoxDisplayStyle.noBox },
    stackStanzas: true,
    readingWidth: 1000,
    scaleValue: 0.8,
  };

  it.each([
    ["Undo", "parallel", UndoBtn, single, parallel],
    ["Undo", "single", UndoBtn, parallel, single],
    ["Redo", "parallel", RedoBtn, single, parallel],
    ["Redo", "single", RedoBtn, parallel, single],
  ])("%s keeps the current %s display and still puts the step back", (_name, _display, Btn, saved, current) => {
    // Every step was made in the other display.
    const history = [1, 2, 3].map((wordId) => {
      const step = entry();
      return { ...step, metadata: { ...step.metadata, ...saved, words: { [wordId]: { color: { fill: "#FF0000" } } } } };
    });
    const ctx = { ...context(history, 1), ctxStudyMetadata: { words: {}, ...current } as StudyMetadata };
    click(Btn as React.FC, ctx);

    const restored = ctx.ctxSetStudyMetadata.mock.calls[0][0] as StudyMetadata;
    expect(Object.keys(restored.words)).toEqual([Btn === UndoBtn ? "1" : "3"]);
    const { lang, nonEnglishDisplayMode, boxStyle, stackStanzas, readingWidth, scaleValue } = restored;
    expect({ lang, nonEnglishDisplayMode, boxStyle, stackStanzas, readingWidth, scaleValue }).toEqual({
      nonEnglishDisplayMode: undefined, boxStyle: undefined, stackStanzas: undefined, readingWidth: undefined, scaleValue: undefined, ...current,
    });
    // What is saved matches what is shown.
    expect(vi.mocked(updateMetadataInDb).mock.calls.at(-1)![1]).toBe(restored);
  });
});
