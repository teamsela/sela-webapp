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
const { updateMock } = vi.hoisted(() => ({ updateMock: vi.fn() }));
vi.mock("@/lib/actions", () => ({ updateMetadataInDb: updateMock }));

import { ClearAllFormatBtn } from "./Buttons";
import { FormatContext } from "../index";

const letterState = (overrides: Record<string, unknown> = {}) => ({
  ctxHighlightedSoundChipIds: [] as string[],
  ctxSetHighlightedSoundChipIds: vi.fn(),
  ctxSetSelectedSoundChipIds: vi.fn(),
  ctxSoundHighlightEnabled: false,
  ctxSetSoundHighlightEnabled: vi.fn(),
  ctxHighlightedLetterChipIds: [] as string[],
  ctxSetHighlightedLetterChipIds: vi.fn(),
  ctxSetSelectedLetterChipIds: vi.fn(),
  ctxLetterHighlightEnabled: false,
  ctxSetLetterHighlightEnabled: vi.fn(),
  ctxHighlightedPgnAffixCodes: [] as string[],
  ctxSetHighlightedPgnAffixCodes: vi.fn(),
  ctxSetSelectedPgnAffixCodes: vi.fn(),
  ctxPgnAffixHighlightEnabled: false,
  ctxSetPgnAffixHighlightEnabled: vi.fn(),
  ...overrides,
});

const makeContext = (metadata: StudyMetadata, tick: number, letters: Record<string, unknown> = {}) => ({
  ...letterState(letters),
  ctxStudyId: "s1",
  ctxStudyMetadata: metadata,
  ctxWordsColorMap: new Map<number, ColorData>(),
  ctxSetColorFill: vi.fn(),
  ctxSetBorderColor: vi.fn(),
  ctxSetTextColor: vi.fn(),
  ctxAddToHistory: vi.fn(),
  ctxSetWordsColorMap: vi.fn(),
  ctxSetActiveHighlightId: vi.fn(),
  ctxHighlightCacheRef: { current: new Map() },
  ctxActiveHighlightIds: {},
  ctxSetStudyMetadata: vi.fn(),
  tick, // stands in for any other context change (e.g. the selected colour)
});

// The toolbar marks an unusable button aria-disabled (it still explains why on click).
const disabled = (c: HTMLElement) => c.querySelector("button")!.getAttribute("aria-disabled") === "true";

describe("ClearAllFormatBtn", () => {
  it("turns on for a strophe-only border written in place, and clears it", () => {
    const metadata = { words: { 1: { stropheMd: { expanded: true } } } } as unknown as StudyMetadata;
    const { container, rerender } = render(
      <FormatContext.Provider value={makeContext(metadata, 0) as any}>
        <ClearAllFormatBtn setColorAction={vi.fn()} />
      </FormatContext.Provider>,
    );
    expect(disabled(container)).toBe(true);

    // The toolbar colours a strophe by mutating the same metadata object.
    metadata.words[1]!.stropheMd!.color = { border: "#E0001B" };
    const ctx = makeContext(metadata, 1);
    rerender(
      <FormatContext.Provider value={ctx as any}>
        <ClearAllFormatBtn setColorAction={vi.fn()} />
      </FormatContext.Provider>,
    );
    expect(disabled(container)).toBe(false);

    fireEvent.click(container.querySelector("button")!);
    const saved = ctx.ctxSetStudyMetadata.mock.calls[0][0] as StudyMetadata;
    expect(saved.words[1]?.stropheMd).toEqual({ expanded: true });
    expect(updateMock).toHaveBeenCalled();
  });

  it("turns on for a strophe-only fill", () => {
    const metadata = { words: { 5: { stropheMd: { color: { fill: "#FFF176" } } } } } as unknown as StudyMetadata;
    const { container } = render(
      <FormatContext.Provider value={makeContext(metadata, 0) as any}>
        <ClearAllFormatBtn setColorAction={vi.fn()} />
      </FormatContext.Provider>,
    );
    expect(disabled(container)).toBe(false);
  });

  it.each([
    ["Sounds", { ctxSoundHighlightEnabled: true, ctxHighlightedSoundChipIds: ["sibilants"] }],
    ["Hebrew Letters Distribution", { ctxLetterHighlightEnabled: true, ctxHighlightedLetterChipIds: ["aleph"] }],
    ["PGN Hebrew Affixes", { ctxPgnAffixHighlightEnabled: true, ctxHighlightedPgnAffixCodes: ["3ms"] }],
  ])("turns on for %s letter colours alone, and clears every letter colour", (_name, letters) => {
    const metadata = { words: {} } as unknown as StudyMetadata;
    const ctx = makeContext(metadata, 0, letters);
    const { container } = render(
      <FormatContext.Provider value={ctx as any}>
        <ClearAllFormatBtn setColorAction={vi.fn()} />
      </FormatContext.Provider>,
    );
    expect(disabled(container)).toBe(false);

    fireEvent.click(container.querySelector("button")!);
    for (const setter of [
      ctx.ctxSetHighlightedSoundChipIds, ctx.ctxSetSelectedSoundChipIds,
      ctx.ctxSetHighlightedLetterChipIds, ctx.ctxSetSelectedLetterChipIds,
      ctx.ctxSetHighlightedPgnAffixCodes, ctx.ctxSetSelectedPgnAffixCodes,
    ]) {
      expect(setter).toHaveBeenCalledWith([]);
    }
    for (const setter of [ctx.ctxSetSoundHighlightEnabled, ctx.ctxSetLetterHighlightEnabled, ctx.ctxSetPgnAffixHighlightEnabled]) {
      expect(setter).toHaveBeenCalledWith(false);
    }
  });
});
