import React, { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColorData, StudyMetadata } from "@/lib/data";
import { ColorActionType } from "@/lib/types";

vi.mock("../index", async () => {
  const ReactMod = await import("react");
  return {
    FormatContext: ReactMod.createContext({} as any),
    cloneHighlightCache: (c: unknown) => c,
    cloneWordsColorMap: (m: unknown) => m,
  };
});
const { saveMock } = vi.hoisted(() => ({ saveMock: vi.fn() }));
vi.mock("@/lib/studyPersistence", () => ({ updateMetadataInDb: saveMock }));

import { ColorActionBtn } from "./Buttons";
import { FormatContext } from "../index";

const context = (metadata: StudyMetadata, words: number[], strophes: number[][]) => ({
  ctxStudyId: "s1",
  ctxStudyMetadata: metadata,
  ctxColorAction: ColorActionType.colorFill,
  ctxColorFill: "",
  ctxBorderColor: "",
  ctxTextColor: "",
  ctxNumSelectedWords: words.length,
  ctxSelectedWords: words.map((wordId) => ({ wordId })),
  ctxNumSelectedStrophes: strophes.length,
  ctxSelectedStrophes: strophes.map((ids, stropheId) => ({
    stropheId,
    lines: [{ words: ids.map((wordId) => ({ wordId })) }],
  })),
  ctxNumSelectedLayers: 0,
  ctxAddToHistory: vi.fn(),
  ctxWordsColorMap: new Map<number, ColorData>(),
  ctxSetWordsColorMap: vi.fn(),
  ctxHighlightCacheRef: { current: new Map() },
  ctxSetActiveHighlightId: vi.fn(),
  ctxActiveHighlightIds: {},
  ctxAccentBorderWordIds: [],
});

// react-color calls onChange with the swatch's colour; drive it through the picker's swatch.
const pickFirstSwatch = (container: HTMLElement) => {
  const swatch = container.querySelector<HTMLElement>('.selaSwatches [title^="#"]')!;
  swatch.click();
  return swatch.getAttribute("title")!;
};

describe("colour picks", () => {
  it("each pick is its own undo step and is saved straight away, with the words still selected", () => {
    saveMock.mockClear();
    const metadata = { words: {} } as StudyMetadata;
    const ctx = context(metadata, [1, 2], []);
    const { container } = render(
      <FormatContext.Provider value={ctx as any}>
        <ColorActionBtn colorAction={ColorActionType.colorFill} setSelectedColor={vi.fn()} setColorAction={vi.fn()} />
      </FormatContext.Provider>,
    );
    const hex = pickFirstSwatch(container);
    expect(ctx.ctxAddToHistory).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(metadata.words[1]?.color?.fill?.toLowerCase()).toBe(hex.toLowerCase());
    const snapshotMap = ctx.ctxAddToHistory.mock.calls[0][1].wordsColorMap as Map<number, ColorData>;
    expect(snapshotMap.get(2)?.fill?.toLowerCase()).toBe(hex.toLowerCase());
  });

  it("colours every selected strophe in the same step", () => {
    saveMock.mockClear();
    const metadata = { words: {} } as StudyMetadata;
    const ctx = context(metadata, [], [[1, 2], [3, 4]]);
    const { container } = render(
      <FormatContext.Provider value={ctx as any}>
        <ColorActionBtn colorAction={ColorActionType.colorFill} setSelectedColor={vi.fn()} setColorAction={vi.fn()} />
      </FormatContext.Provider>,
    );
    const hex = pickFirstSwatch(container).toLowerCase();
    expect(metadata.words[1]?.stropheMd?.color?.fill?.toLowerCase()).toBe(hex);
    expect(metadata.words[3]?.stropheMd?.color?.fill?.toLowerCase()).toBe(hex);
    expect(ctx.ctxAddToHistory).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledTimes(1);
  });
});

describe("clicking off an open palette", () => {
  // The words stay selected throughout: closing must not rely on de-selecting.
  const Harness = () => {
    const [action, setAction] = useState<number>(ColorActionType.none);
    const [ctx] = useState(() => context({ words: {} } as StudyMetadata, [1], []));
    return (
      <FormatContext.Provider value={{ ...ctx, ctxColorAction: action } as any}>
        {[ColorActionType.colorFill, ColorActionType.borderColor, ColorActionType.textColor].map((kind) => (
          <ColorActionBtn key={kind} colorAction={kind} setSelectedColor={() => {}} setColorAction={setAction} />
        ))}
        <div data-testid="page" onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }} />
        <div data-tour-ui data-testid="bubble" />
      </FormatContext.Provider>
    );
  };
  const palettes = () => document.querySelectorAll(".selaSwatches").length;

  it.each(["Fill color", "Border color", "Font color"])("closes the %s palette", async (label) => {
    const user = userEvent.setup();
    render(<Harness />);
    const button = screen.getByRole("button", { name: label });
    await user.click(button);
    expect(palettes()).toBe(1);
    // Picking a colour, or using the tutorial's bubble, leaves it open.
    await user.click(document.querySelector('.selaSwatches [title^="#"]')!);
    await user.click(screen.getByTestId("bubble"));
    expect(palettes()).toBe(1);
    await user.click(screen.getByTestId("page"));
    expect(palettes()).toBe(0);
    // The button still toggles it.
    await user.click(button);
    expect(palettes()).toBe(1);
    await user.click(button);
    expect(palettes()).toBe(0);
  });

  it("switches straight from one palette to another", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Fill color" }));
    await user.click(screen.getByRole("button", { name: "Border color" }));
    expect(palettes()).toBe(1);
    expect(screen.getByRole("button", { name: "Border color" })).toHaveAttribute("aria-pressed", "true");
  });
});
