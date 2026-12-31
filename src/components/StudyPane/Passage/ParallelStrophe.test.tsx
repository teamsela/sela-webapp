import React, { useState } from "react";
import type { ContextType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("..", async () => {
  const { createContext } = await import("react");
  const colors = await import("@/lib/colors");
  return {
    FormatContext: createContext({} as ContextType<typeof import("..").FormatContext>),
    DEFAULT_COLOR_FILL: colors.DEFAULT_COLOR_FILL,
    DEFAULT_BORDER_COLOR: colors.DEFAULT_BORDER_COLOR,
  };
});
vi.mock("./PassageBlock", async () => {
  const { createContext } = await import("react");
  return { LanguageContext: createContext({ ctxIsHebrew: false, ctxDisplayMode: "gloss" }) };
});
vi.mock("./WordBlock", async () => {
  const { useContext } = await import("react");
  const { LanguageContext } = await import("./PassageBlock");
  return {
    WordBlock: ({ wordProps }: { wordProps: { wordId: number } }) => (
      <span>{`${useContext(LanguageContext).ctxDisplayMode} ${wordProps.wordId}`}</span>
    ),
  };
});
vi.mock("@/lib/studyPersistence", () => ({ updateMetadataInDb: vi.fn() }));

import { FormatContext } from "..";
import { LanguageMode, NonEnglishDisplayMode } from "@/lib/types";
import { StropheBlock } from "./StropheBlock";
import { CounterStropheBlock } from "./CounterStropheBlock";
import { StropheAlignContext, createHeadingDraftStore } from "./stropheAlign";

const strophe = (stropheId: number) =>
  ({
    stropheId,
    metadata: {},
    lines: [{ lineId: 0, oneRow: true, words: [{ wordId: stropheId + 1, stanzaId: 0, stropheId, lineId: 0, metadata: {} }] }],
  }) as never;

// Two strophes: in parallel, or in English with the counts beside them.
const Harness = ({ mode, nonEnglish = NonEnglishDisplayMode.Hebrew, counts = false }: {
  mode: LanguageMode;
  nonEnglish?: NonEnglishDisplayMode;
  counts?: boolean;
}) => {
  const [notes, setNotes] = useState("");
  const [headingDrafts] = useState(createHeadingDraftStore);
  const ctx = {
    ctxStudyId: "study-1",
    ctxStudyMetadata: { words: {} },
    ctxSelectedStrophes: [],
    ctxSelectedWords: [],
    ctxSetNumSelectedStrophes: () => {},
    ctxColorAction: 0,
    ctxStudyNotes: notes,
    ctxSetStudyNotes: setNotes,
    ctxBoxDisplayConfig: { style: 1 },
    ctxScaleValue: 1,
    ctxActiveLayerId: 0,
    ctxAddToHistory: () => {},
    ctxLanguageMode: mode,
    ctxNonEnglishDisplayMode: nonEnglish,
    ctxInTextCounterOn: counts,
    ctxCounterMode: "words",
  } as unknown as ContextType<typeof FormatContext>;
  return (
    <FormatContext.Provider value={ctx}>
      <StropheAlignContext.Provider value={{ headingHeights: {}, reportHeadingHeight: () => {}, headingDrafts }}>
        {/* The passage cancels mousedown for drag-to-select (useDragToSelect). */}
        <div data-testid="workspace" onMouseDown={(e) => e.preventDefault()}>
          {[0, 1].map((id) => <StropheBlock key={id} stropheProps={strophe(id)} stanzaExpanded />)}
          {mode !== LanguageMode.Parallel && (
            <div data-testid="counter">
              {[0, 1].map((id) => <CounterStropheBlock key={id} stropheProps={strophe(id)} stanzaExpanded />)}
            </div>
          )}
        </div>
      </StropheAlignContext.Provider>
    </FormatContext.Provider>
  );
};

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("a strophe in parallel display", () => {
  it("is one box with one set of buttons, and a row per verse in both languages", () => {
    const { container } = render(<Harness mode={LanguageMode.Parallel} />);
    expect(container.querySelectorAll("[data-strophe-block]")).toHaveLength(2);
    for (const name of ["Select strophe", "Strophe heading", "Collapse strophe"]) {
      expect(screen.getAllByRole("button", { name })).toHaveLength(2);
    }
    const rows = Array.from(container.querySelectorAll("[data-verse-row]"));
    expect(rows.map((row) => Array.from(row.children, (cell) => cell.textContent))).toEqual([
      ["hebrew 1", "gloss 1"],
      ["hebrew 2", "gloss 2"],
    ]);
  });

  it("leaves a gap for the buttons in the first English line only, until there is a heading", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness mode={LanguageMode.Parallel} />);
    const gaps = () =>
      Array.from(container.querySelectorAll<HTMLElement>("[data-strophe-block]"), (strophe) =>
        Array.from(strophe.querySelectorAll<HTMLElement>("[data-strophe-line]"), (line) => line.style.paddingInlineEnd));
    expect(gaps()).toEqual([["", "56px"], ["", "56px"]]);
    await user.click(screen.getAllByRole("button", { name: "Strophe heading" })[0]);
    await user.keyboard("The wicked{Enter}");
    expect(gaps()).toEqual([["", ""], ["", "56px"]]);
  });

  it("shows the transliteration, and the counts before the languages", () => {
    const { container } = render(
      <Harness mode={LanguageMode.Parallel} nonEnglish={NonEnglishDisplayMode.Transliteration} counts />
    );
    const row = container.querySelector("[data-verse-row]")!;
    expect(Array.from(row.children, (cell) => cell.textContent)).toEqual(["1", "transliteration 1", "gloss 1"]);
  });

  it("has one heading, saved by Enter or by clicking elsewhere, and dropped by Escape", async () => {
    const user = userEvent.setup();
    render(<Harness mode={LanguageMode.Parallel} />);
    const button = () => screen.getAllByRole("button", { name: "Strophe heading" })[0];
    await user.click(button());
    await user.keyboard("The wicked{Enter}");
    expect(screen.getAllByText("The wicked")).toHaveLength(1);

    await user.click(button());
    await user.keyboard(" fall");
    await user.click(screen.getByTestId("workspace"));
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getAllByText("The wicked fall")).toHaveLength(1);

    await user.click(button());
    await user.keyboard(" again{Escape}");
    expect(screen.getAllByText("The wicked fall")).toHaveLength(1);
  });
});

describe("typing a strophe heading beside the counts", () => {
  const BOX_HEIGHT = 52;
  const spaces = () =>
    Array.from(screen.getByTestId("counter").querySelectorAll<HTMLElement>('[aria-hidden="true"]'));

  it("opens the same space beside that strophe, and closes it when the edit is dropped", async () => {
    // jsdom has no layout: give the text box a height to pass on.
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(BOX_HEIGHT);
    const user = userEvent.setup();
    render(<Harness mode={LanguageMode.English} counts />);
    await user.click(screen.getAllByRole("button", { name: "Strophe heading" })[1]);
    expect(spaces().map((el) => el.style.height)).toEqual([`${BOX_HEIGHT}px`]);
    await user.keyboard("Draft{Escape}");
    expect(spaces()).toHaveLength(0);
  });
});
