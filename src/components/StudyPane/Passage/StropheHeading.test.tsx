import React, { useState } from "react";
import type { ContextType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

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
vi.mock("./WordBlock", () => ({
  WordBlock: ({ wordProps }: { wordProps: { gloss: string } }) => <span>{wordProps.gloss}</span>,
}));
vi.mock("@/lib/studyPersistence", () => ({ updateMetadataInDb: vi.fn() }));

import { FormatContext } from "..";
import { StropheBlock } from "./StropheBlock";
import { ORIENTATION_TOUR_STEPS } from "@/lib/tutorials/orientationTour";

const word = (wordId: number, gloss: string) =>
  ({ wordId, gloss, stanzaId: 0, stropheId: 0, lineId: 0, metadata: {} }) as never;
const strophe = {
  stropheId: 0,
  metadata: {},
  lines: [{ lineId: 0, words: [word(1, "Blessed"), word(2, "is")] }],
} as never;

const fetchMock = vi.fn().mockResolvedValue({ ok: true });
const addToHistory = vi.fn();

const Harness = ({ initialNotes = "", viewMode = false }: { initialNotes?: string; viewMode?: boolean }) => {
  const [notes, setNotes] = useState(initialNotes);
  const ctx = {
    ctxStudyId: "study-1",
    ctxStudyMetadata: { words: {} },
    ctxSelectedStrophes: [],
    ctxSelectedWords: [],
    ctxSetSelectedStrophes: () => {},
    ctxSetNumSelectedStrophes: () => {},
    ctxSetSelectedWords: () => {},
    ctxSetNumSelectedWords: () => {},
    ctxColorAction: 0,
    ctxSelectedColor: "",
    ctxInViewMode: viewMode,
    ctxStudyNotes: notes,
    ctxSetStudyNotes: setNotes,
    ctxBoxDisplayConfig: { style: 1 },
    ctxLanguageMode: 0,
    ctxScaleValue: 1,
    ctxActiveLayerId: 0,
    ctxWrapText: false,
    ctxInTextCounterOn: false,
    ctxCloseHeadingBoxesKey: 0,
    ctxPracticeMode: false,
    ctxAddToHistory: addToHistory,
  } as unknown as ContextType<typeof FormatContext>;
  return (
    <FormatContext.Provider value={ctx}>
      <StropheBlock stropheProps={strophe} stanzaExpanded verses="1-2" />
      <output data-testid="notes">{notes}</output>
    </FormatContext.Provider>
  );
};

const storedTitle = () => {
  const raw = screen.getByTestId("notes").textContent;
  return raw ? JSON.parse(raw).layerStrophes?.["0"]?.[0]?.title : undefined;
};

describe("strophe heading button", () => {
  beforeEach(() => {
    (strophe as { metadata: object }).metadata = {};
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("opens a heading box above the words, saves on Enter, and edits on click", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.queryByRole("textbox", { name: "Strophe heading" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Strophe heading" }));
    const box = screen.getByRole("textbox", { name: "Strophe heading" });
    expect(box).toHaveFocus();
    // The box sits above the strophe's words (it pushes them down).
    expect(box.compareDocumentPosition(screen.getByText("Blessed")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.type(box, "The righteous{Enter}");
    expect(screen.queryByRole("textbox", { name: "Strophe heading" })).toBeNull();
    expect(storedTitle()).toBe("The righteous");
    expect(fetchMock).toHaveBeenCalledWith("/api/noteSync", expect.objectContaining({ method: "POST" }));
    // The edit is one undo step that carries the new heading.
    const lastStep = addToHistory.mock.calls.at(-1)!;
    expect(JSON.parse(lastStep[1].headings).layerStrophes["0"][0].title).toBe("The righteous");

    // Click the heading to edit it.
    await user.click(screen.getByRole("button", { name: "The righteous" }));
    const editBox = screen.getByRole("textbox", { name: "Strophe heading" });
    expect(editBox).toHaveValue("The righteous");
    await user.clear(editBox);
    await user.type(editBox, "The wicked{Enter}");
    expect(storedTitle()).toBe("The wicked");
  });

  it("collapses back when Enter is pressed on an empty box, or the heading is cleared", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Strophe heading" }));
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("textbox", { name: "Strophe heading" })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Strophe heading" }));
    await user.keyboard("Heading{Enter}");
    await user.click(screen.getByRole("button", { name: "Heading" }));
    await user.clear(screen.getByRole("textbox", { name: "Strophe heading" }));
    await user.keyboard("{Enter}");
    expect(storedTitle()).toBe("");
    expect(screen.queryByRole("button", { name: "Heading" })).toBeNull();
  });

  it("edits the heading of a collapsed strophe in place, its verse numbers still showing", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Collapse strophe" }));
    await user.click(screen.getByRole("button", { name: "Add strophe heading" }));
    await user.keyboard("First{Enter}");
    expect(storedTitle()).toBe("First");
    await user.click(screen.getByRole("button", { name: "First" }));
    expect(screen.getByText("1-2")).toBeInTheDocument();
    await user.clear(screen.getByRole("textbox", { name: "Strophe heading" }));
    await user.keyboard("Second{Enter}");
    expect(storedTitle()).toBe("Second");
    expect(screen.getByRole("button", { name: "Expand strophe" })).toBeInTheDocument();
  });

  it("offers no edit on a collapsed strophe in view mode", async () => {
    const user = userEvent.setup();
    render(<Harness viewMode />);
    await user.click(screen.getByRole("button", { name: "Collapse strophe" }));
    expect(screen.queryByRole("button", { name: "Add strophe heading" })).toBeNull();
  });

  it("Escape drops the edit", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Strophe heading" }));
    await user.keyboard("Draft{Escape}");
    expect(screen.queryByRole("textbox", { name: "Strophe heading" })).toBeNull();
    expect(storedTitle()).toBeUndefined();
  });

  it("clicking the heading button again while typing keeps the heading", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const btn = screen.getByRole("button", { name: "Strophe heading" });
    await user.click(btn);
    await user.keyboard("Kept");
    await user.click(btn);
    expect(screen.queryByRole("textbox", { name: "Strophe heading" })).toBeNull();
    expect(storedTitle()).toBe("Kept");
  });

  it("shows an existing heading read-only in view mode, with no heading button", () => {
    const notes = JSON.stringify({ main: "", strophes: [{ title: "Shared heading", text: "", firstWordId: 1, lastWordId: 2 }] });
    render(<Harness initialNotes={notes} viewMode />);
    expect(screen.getByText("Shared heading").tagName).toBe("SPAN");
    expect(screen.queryByRole("button", { name: "Strophe heading" })).toBeNull();
    fireEvent.click(screen.getByText("Shared heading"));
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("matches what the tutorial's heading step points at and reads", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    const step = ORIENTATION_TOUR_STEPS.find((st) => st.id === "strophe-heading")!;
    const target = typeof step.target === "function"
      ? step.target({} as never, { strophes: [{ stropheId: 0 }], stanzas: [{ stanzaId: 0, strophes: [] }] } as never)
      : step.target;
    // Before: the tour lights the heading button.
    expect(container.querySelector(target as string)).toBe(screen.getByRole("button", { name: "Strophe heading" }));
    await user.click(screen.getByRole("button", { name: "Strophe heading" }));
    // While typing: the open box (InterfaceTour reads it as an open heading box).
    const open = container.querySelectorAll('textarea[data-tour="strophe-heading"]');
    expect(Array.from(open).map((el) => el.getAttribute("data-strophe-id"))).toEqual(["0"]);
    expect(container.querySelector('[data-strophe-block="0"] [data-tour="strophe-heading"]')).toBe(open[0]);
  });
});
