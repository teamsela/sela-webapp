import type { ContextType } from "react";
import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

vi.mock("..", async () => {
  const { createContext } = await import("react");
  const colors = await import("@/lib/colors");
  return {
    FormatContext: createContext({} as ContextType<typeof import("..").FormatContext>),
    DEFAULT_COLOR_FILL: colors.DEFAULT_COLOR_FILL,
    DEFAULT_BORDER_COLOR: colors.DEFAULT_BORDER_COLOR,
    DEFAULT_TEXT_COLOR: colors.DEFAULT_TEXT_COLOR,
  };
});
vi.mock("./PassageBlock", async () => {
  const { createContext } = await import("react");
  return { LanguageContext: createContext({ ctxIsHebrew: false, ctxDisplayMode: "gloss" }) };
});
vi.mock("@/lib/studyPersistence", () => ({ updateMetadataInDb: vi.fn() }));
vi.mock("@/lib/actions", () => ({}));
vi.mock("./EsvPopover", () => ({ default: () => null, EsvPopover: () => null }));

import { FormatContext } from "..";
import { BoxDisplayStyle } from "@/lib/types";
import { WordBlock } from "./WordBlock";

const word = { wordId: 1, gloss: "Yahweh", wlcWord: "יהוה", strongNumber: 3068, morphology: "", chapter: 1, verse: 1, metadata: {}, showVerseNum: false } as never;

// Everything that decides how much room a word takes.
const room = (style: BoxDisplayStyle, selected: boolean) => {
  const ctx = {
    ctxStudyMetadata: { words: {} },
    ctxSelectedWords: selected ? [word] : [],
    ctxSetSelectedWords: () => {},
    ctxSetNumSelectedWords: () => {},
    ctxSetSelectedStrophes: () => {},
    ctxWordsColorMap: new Map(),
    ctxBoxDisplayConfig: { style },
    ctxCurrentSpokenWordIds: [],
    ctxSelectedSoundChipIds: [],
    ctxHighlightedSoundChipIds: [],
    ctxSelectedLetterChipIds: [],
    ctxHighlightedLetterChipIds: [],
    ctxHighlightedPgnAffixCodes: [],
    ctxLetterColorClearedWordIds: new Set(),
    ctxColorAction: 0,
    ctxIndentNum: 0,
    ctxSetIndentNum: () => {},
  } as unknown as ContextType<typeof FormatContext>;
  const { container, unmount } = render(
    <FormatContext.Provider value={ctx}><WordBlock wordProps={word} /></FormatContext.Provider>
  );
  const el = container.querySelector<HTMLElement>(".wordBlock")!;
  const result = {
    margin: el.className.match(/\bm[xy]?-(\[[^\]]+\]|[\d.]+)/g),
    padding: el.style.padding,
    border: el.style.borderWidth,
    ring: el.style.boxShadow !== "" || el.style.outline !== "",
  };
  unmount();
  return result;
};

describe("selecting a word", () => {
  it.each([BoxDisplayStyle.noBox, BoxDisplayStyle.box, BoxDisplayStyle.uniformBoxes])(
    "rings it without taking more room, so no word jumps to the next row (box style %s)",
    (style) => {
      const before = room(style, false);
      const after = room(style, true);
      expect(before.margin).not.toBeNull();
      expect(after).toEqual({ ...before, ring: true });
      expect(before.ring).toBe(false);
    }
  );
});
