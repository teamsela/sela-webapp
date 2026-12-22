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
vi.mock("./WordBlock", () => ({ WordBlock: () => <span /> }));
vi.mock("@/lib/studyPersistence", () => ({ updateMetadataInDb: vi.fn() }));

import { FormatContext } from "..";
import { LanguageContext } from "./PassageBlock";
import { StropheBlock } from "./StropheBlock";
import { CounterStropheBlock } from "./CounterStropheBlock";
import { StropheAlignContext, createHeadingDraftStore } from "./stropheAlign";

const strophe = (stropheId: number) =>
  ({
    stropheId,
    metadata: {},
    lines: [{ lineId: 0, words: [{ wordId: stropheId + 1, stanzaId: 0, stropheId, lineId: 0, metadata: {} }] }],
  }) as never;

// Two strophes in each language column, with the counter column between them.
const Harness = () => {
  const [notes, setNotes] = useState("");
  const [headingDrafts] = useState(createHeadingDraftStore);
  const ctx = {
    ctxStudyId: "study-1",
    ctxStudyMetadata: { words: {} },
    ctxSelectedStrophes: [],
    ctxSetNumSelectedStrophes: () => {},
    ctxColorAction: 0,
    ctxStudyNotes: notes,
    ctxSetStudyNotes: setNotes,
    ctxBoxDisplayConfig: { style: 1 },
    ctxScaleValue: 1,
    ctxActiveLayerId: 0,
    ctxAddToHistory: () => {},
  } as unknown as ContextType<typeof FormatContext>;
  const column = (ctxIsHebrew: boolean) => (
    <div data-testid={ctxIsHebrew ? "hebrew" : "english"}>
      <LanguageContext.Provider value={{ ctxIsHebrew, ctxDisplayMode: ctxIsHebrew ? "hebrew" : "gloss" }}>
        {[0, 1].map((id) => <StropheBlock key={id} stropheProps={strophe(id)} stanzaExpanded />)}
      </LanguageContext.Provider>
    </div>
  );
  return (
    <FormatContext.Provider value={ctx}>
      <StropheAlignContext.Provider value={{ headingHeights: {}, reportHeadingHeight: () => {}, headingDrafts }}>
        {/* The passage cancels mousedown for drag-to-select (useDragToSelect). */}
        <div data-testid="workspace" onMouseDown={(e) => e.preventDefault()}>
        {column(true)}
        <div data-testid="counter">
          {[0, 1].map((id) => <CounterStropheBlock key={id} stropheProps={strophe(id)} stanzaExpanded />)}
        </div>
        {column(false)}
        </div>
      </StropheAlignContext.Provider>
    </FormatContext.Provider>
  );
};

const BOX_HEIGHT = 52;
const mirrors = (column: string) =>
  Array.from(screen.getByTestId(column).querySelectorAll<HTMLElement>("[data-heading-mirror]"));
const counterSpaces = () =>
  Array.from(screen.getByTestId("counter").querySelectorAll<HTMLElement>('[aria-hidden="true"]'));

describe("typing a strophe heading in parallel display", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
    // jsdom has no layout: give the text box a height to pass on.
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(BOX_HEIGHT);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([
    ["english", "hebrew"],
    ["hebrew", "english"],
  ])("a box opened in the %s column opens the same space in the %s and counter columns", async (from, to) => {
    const user = userEvent.setup();
    render(<Harness />);
    const button = screen.getByTestId(from).querySelector('[data-tour="strophe-heading-btn"][data-strophe-id="1"]')!;
    await user.click(button);

    // Only the strophe being edited, only in the other column, at the box's height.
    expect(mirrors(from)).toHaveLength(0);
    expect(mirrors(to).map((el) => [el.dataset.headingMirror, el.style.height])).toEqual([["1", `${BOX_HEIGHT}px`]]);
    expect(counterSpaces().map((el) => el.style.height)).toEqual([`${BOX_HEIGHT}px`]);

    await user.keyboard("The wicked");
    expect(mirrors(to)[0]).toHaveTextContent("The wicked");
    expect(screen.getAllByRole("textbox")).toHaveLength(1);

    // Saved: the real heading replaces the mirrored one in both columns.
    await user.keyboard("{Enter}");
    expect(mirrors(to)).toHaveLength(0);
    expect(screen.getAllByRole("button", { name: "The wicked" })).toHaveLength(2);
  });

  it("closes the space everywhere when the edit is dropped", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getAllByRole("button", { name: "Strophe heading" })[0]);
    expect(counterSpaces()).toHaveLength(1);
    await user.keyboard("Draft{Escape}");
    expect([...mirrors("hebrew"), ...mirrors("english"), ...counterSpaces()]).toHaveLength(0);
  });

  it("clicking elsewhere in the workspace saves and closes the box", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getAllByRole("button", { name: "Strophe heading" })[0]);
    await user.keyboard("Kept");
    await user.click(screen.getByRole("textbox"));
    expect(screen.getByRole("textbox")).toHaveValue("Kept");
    await user.click(screen.getByTestId("workspace"));
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Kept" })).toHaveLength(2);
  });

  it("clicking the same strophe's heading button in the other column carries the heading over", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const button = (column: string) =>
      screen.getByTestId(column).querySelector('[data-tour="strophe-heading-btn"][data-strophe-id="0"]')!;
    await user.click(button("english"));
    await user.keyboard("Kept");
    await user.click(button("hebrew"));
    expect(screen.getByTestId("hebrew")).toContainElement(screen.getByRole("textbox"));
    expect(screen.getByRole("textbox")).toHaveValue("Kept");
    // Its own button closes it, without reopening.
    await user.click(button("hebrew"));
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});
