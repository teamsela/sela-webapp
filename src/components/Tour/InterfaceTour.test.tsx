import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/StudyPane", async () => {
  const ReactMod = await import("react");
  return { FormatContext: ReactMod.createContext({} as any) };
});

// The real modal pulls in server actions; a stand-in shows whether it opened.
vi.mock("@/components/Modals/NewStudy", () => ({
  default: ({ open }: { open: boolean }) => (open ? <div role="dialog" aria-label="Start a study" /> : null),
}));

import { FormatContext } from "@/components/StudyPane";
import { ColorActionType, InfoPaneActionType, LanguageMode, NonEnglishDisplayMode, BoxDisplayStyle } from "@/lib/types";
import { ORIENTATION_TOUR, ORIENTATION_TOUR_STEPS } from "@/lib/tutorials/orientationTour";
import type { TourDefinition } from "@/lib/tutorials/tour";
import InterfaceTour from "./InterfaceTour";

const stepIndex = (id: string) => ORIENTATION_TOUR_STEPS.findIndex((s) => s.id === id);

// A tiny tour for engine behaviour the Psalm 1 tour doesn't exercise in a
// test harness (a checklist, the "copy" closing card).
const MINI_TOUR: TourDefinition = {
  id: "mini-test",
  finish: "copy",
  steps: [
    { id: "hello", section: "Test", title: "Hello", body: "A card." },
    {
      id: "two",
      section: "Test",
      title: "Two things",
      body: "Color a word and add a strophe.",
      target: '[data-tour="boxes"]',
      checks: [
        { label: "Color a word", isDone: (s) => s.anyFill },
        { label: "Add a strophe", isDone: (s, start) => s.stropheCount > start.stropheCount },
      ],
      doneText: "Both done.",
    },
    { id: "end", section: "Test", title: "The end", body: "Bye." },
  ],
};

const baseCtx = {
  ctxLanguageMode: LanguageMode.English,
  ctxNonEnglishDisplayMode: NonEnglishDisplayMode.Hebrew,
  ctxPassageProps: { stanzaProps: [], stanzaCount: 1, stropheCount: 1 },
  ctxSelectedWords: [],
  ctxStudyMetadata: { words: {} },
  ctxBoxDisplayConfig: { style: BoxDisplayStyle.box },
  ctxStropheNoteBtnOn: false,
  ctxStudyNotes: "",
  ctxLayers: [{ id: 0 }],
  ctxActiveLayerId: 0,
};

const practice = {
  capture: vi.fn(() => ({ metadata: { words: {} }, notes: "", notesOn: false, infoPaneAction: InfoPaneActionType.none })),
  restore: vi.fn(),
  clearSelection: vi.fn(),
  closeInfoPane: vi.fn(),
  closeNotes: vi.fn(),
  setLanguage: vi.fn(),
};

/** Where the next Harness starts its tour (a real visit always starts at 0). */
let initialStep = 0;

const Harness = ({
  ctx,
  setCloneStudyOpen = vi.fn(),
  tour = ORIENTATION_TOUR,
}: {
  ctx: Record<string, unknown>;
  setCloneStudyOpen?: (o: boolean) => void;
  tour?: TourDefinition;
}) => (
  <FormatContext.Provider value={{ ...baseCtx, ...ctx } as any}>
    <div data-strophe-line="true">line one</div>
    <div data-tour="language-switcher"><span data-tour="lang-English">A</span><span data-tour="lang-Hebrew">א</span></div>
    <div data-tour="group-format">Format</div>
    <button type="button" data-tour="boxes">Boxes</button>
    <InterfaceTour tour={tour} studyId="rec_t" infoPaneAction={InfoPaneActionType.none} setCloneStudyOpen={setCloneStudyOpen} practice={practice as any} initialStep={initialStep} />
  </FormatContext.Provider>
);

describe("InterfaceTour", () => {
  beforeEach(() => {
    // jsdom reports the page as hidden, which pauses the tour's watching clock.
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    window.localStorage.clear();
    initialStep = 0;
    vi.useFakeTimers();
    practice.capture.mockClear();
    practice.restore.mockClear();
  });

  const checkpoint = (n: number) => ({ metadata: { words: { [n]: {} } }, notes: `cp${n}`, notesOn: false, infoPaneAction: InfoPaneActionType.none });

  /** Start the next Harness's tour at `step`. */
  const startAt = (step: number) => {
    initialStep = step;
  };
  afterEach(() => vi.useRealTimers());

  const noBoxes = { ctxBoxDisplayConfig: { style: BoxDisplayStyle.noBox } };

  it("starts with the welcome card, then a read-and-continue step", () => {
    render(<Harness ctx={{}} />);
    expect(screen.getByRole("dialog", { name: "Orientation" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByRole("dialog", { name: "What are word boxes?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next" })).toBeTruthy();
  });

  /** Turn the boxes off, then back on: the boxes task, done. (One act per reading.) */
  const toggleBoxes = (rerender: (ui: React.ReactElement) => void) => {
    act(() => { vi.advanceTimersByTime(200); });
    rerender(<Harness ctx={noBoxes} />);
    act(() => { vi.advanceTimersByTime(400); });
    rerender(<Harness ctx={{}} />);
    act(() => { vi.advanceTimersByTime(400); });
  };

  it("waits for the action, confirms it, then continues on click", () => {
    startAt(stepIndex("boxes-toggle"));
    const { rerender } = render(<Harness ctx={{}} />);
    // No Skip: the way forward appears once the task is done.
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();

    // Halfway: the first item is ticked, the task isn't done.
    act(() => { vi.advanceTimersByTime(200); });
    rerender(<Harness ctx={noBoxes} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getAllByText("(done)")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();

    rerender(<Harness ctx={{}} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getByRole("status").textContent).toMatch(/nice, that.s it\. take a look, then click continue/i);
    // The checklist stays, all ticked.
    expect(screen.getAllByText("(done)")).toHaveLength(2);

    act(() => { vi.advanceTimersByTime(10000); });
    expect(screen.getByRole("dialog", { name: "Word boxes can be turned off" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("dialog", { name: ORIENTATION_TOUR_STEPS[stepIndex("boxes-toggle") + 1].title as string })).toBeTruthy();
  });

  it("is no longer done if the user undoes the task before Continue", () => {
    startAt(stepIndex("boxes-toggle"));
    const { rerender } = render(<Harness ctx={{}} />);
    toggleBoxes(rerender);
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
    // Boxes off again: the last item is to do again.
    rerender(<Harness ctx={noBoxes} />);
    for (let i = 0; i < 3; i++) act(() => { vi.advanceTimersByTime(300); });
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    expect(screen.queryByRole("status")?.textContent ?? "").not.toMatch(/nice, that.s it/i);
  });

  it("starts a step over when going back to it", () => {
    startAt(stepIndex("boxes-toggle"));
    const { rerender } = render(<Harness ctx={{}} />);
    toggleBoxes(rerender);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    act(() => { vi.advanceTimersByTime(400); });
    // Back puts the screen back (the practice copy is restored) and the step is to do again.
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    act(() => { vi.advanceTimersByTime(400); });
    expect(practice.restore).toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Word boxes can be turned off" })).toBeTruthy();
    expect(screen.queryByRole("status")?.textContent ?? "").not.toMatch(/nice, that.s it/i);
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    expect(screen.queryAllByText("(done)")).toHaveLength(0);
  });

  it("doesn't call a step done before the user has done it", () => {
    // The boxes are on when the step begins, so "back on" is true already:
    // nothing to confirm until they have been turned off first.
    startAt(stepIndex("boxes-toggle"));
    const { rerender } = render(<Harness ctx={{}} />);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.queryAllByText("(done)")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    toggleBoxes(rerender);
    expect(screen.getByRole("status").textContent).toMatch(/nice, that.s it\. take a look, then click continue/i);
  });

  it("lights what a step shows besides its target, without making it clickable", () => {
    startAt(stepIndex("boxes-toggle"));
    render(<Harness ctx={{ ctxPassageProps: {
      stanzaCount: 1, stropheCount: 1,
      stanzaProps: [{ stanzaId: 0, metadata: {}, strophes: [{ stropheId: 0, metadata: {}, lines: [{ lineId: 0, words: [
        { wordId: 11, verse: 1, gloss: "Blessed", metadata: {} }, { wordId: 12, verse: 1, gloss: "the man", metadata: {} },
      ] }] }] }],
    } }} />);
    const word = document.createElement("span");
    word.setAttribute("data-word-id", "11");
    document.body.appendChild(word);
    const clicked = vi.fn();
    word.addEventListener("click", clicked);
    act(() => { vi.advanceTimersByTime(200); });
    fireEvent.click(word);
    expect(clicked).not.toHaveBeenCalled();
    word.remove();
  });

  it("gives a one-action task a one-item checklist", () => {
    const oneTour: TourDefinition = {
      ...MINI_TOUR,
      steps: [MINI_TOUR.steps[0], { id: "one", section: "Test", title: "One thing", body: "Open it.", checkLabel: "Open the Layer tab", isDone: () => false }],
    };
    startAt(1);
    render(<Harness ctx={{}} tour={oneTour} />);
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.getByText(/Open the/)).toBeTruthy();
    expect(screen.getAllByText("(to do)")).toHaveLength(1);
  });

  it("ticks checklist items one by one", () => {
    startAt(1);
    const { rerender } = render(<Harness ctx={{}} tour={MINI_TOUR} />);
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.getAllByText("(to do)")).toHaveLength(2);

    rerender(<Harness ctx={{ ctxStudyMetadata: { words: { 1: { color: { fill: "#ff0" } } } } }} tour={MINI_TOUR} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getAllByText("(to do)")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();

    rerender(<Harness ctx={{
      ctxStudyMetadata: { words: { 1: { color: { fill: "#ff0" } } } },
      ctxPassageProps: { stanzaProps: [], stanzaCount: 1, stropheCount: 2 },
    }} tour={MINI_TOUR} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.queryAllByText("(to do)")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
  });

  const withStep = (changes: Partial<TourDefinition["steps"][number]>): TourDefinition => ({
    ...MINI_TOUR,
    steps: MINI_TOUR.steps.map((st) => (st.id === "two" ? { ...st, ...changes } : st)),
  });
  const bothDone = {
    ctxStudyMetadata: { words: { 1: { color: { fill: "#ff0" } } } },
    ctxPassageProps: { stanzaProps: [], stanzaCount: 1, stropheCount: 2 },
  };

  it("keeps the step's text and ticked checklist once done, when asked to", () => {
    startAt(1);
    const tour = withStep({ keepTextWhenDone: true, doneTitle: "All done" });
    const { rerender } = render(<Harness ctx={{}} tour={tour} />);
    act(() => { vi.advanceTimersByTime(200); });
    rerender(<Harness ctx={bothDone} tour={tour} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getByRole("dialog", { name: "All done" })).toBeTruthy();
    expect(screen.getAllByText("(done)")).toHaveLength(2);
    expect(screen.queryByText(/both done\./i)).toBeNull();
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
  });

  it("moves on by itself once done, when asked to", () => {
    startAt(1);
    const tour = withStep({ advanceWhenDone: true });
    const { rerender } = render(<Harness ctx={{}} tour={tour} />);
    act(() => { vi.advanceTimersByTime(200); });
    rerender(<Harness ctx={bothDone} tour={tour} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getByRole("dialog", { name: "The end" })).toBeTruthy();
  });

  it("closes the color picker on a click off it, once the color is on", () => {
    startAt(1);
    const tour = withStep({ clickOffClosesPicker: true });
    const colored = { ...bothDone, ctxColorAction: ColorActionType.colorFill };
    const { rerender } = render(<Harness ctx={{}} tour={tour} />);
    act(() => { vi.advanceTimersByTime(200); });
    rerender(<Harness ctx={colored} tour={tour} />);
    act(() => { vi.advanceTimersByTime(400); });
    const clear = vi.fn();
    practice.clearSelection = clear;
    fireEvent.pointerDown(screen.getByText("line one"));
    expect(clear).toHaveBeenCalled();
  });

  it("closes to a resume pill and remembers where it was", () => {
    startAt(3);
    render(<Harness ctx={{}} />);
    act(() => { vi.advanceTimersByTime(200); });
    fireEvent.click(screen.getByRole("button", { name: "Close tour" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /resume orientation/i }));
    expect(screen.getByRole("dialog", { name: ORIENTATION_TOUR_STEPS[3].title as string })).toBeTruthy();
  });

  it("resumes a task where it left off: what began the task, and what was done while closed, still count", () => {
    startAt(1);
    const colored = { ctxStudyMetadata: { words: { 1: { color: { fill: "#ff0" } } } } };
    const { rerender } = render(<Harness ctx={{}} tour={MINI_TOUR} />);
    act(() => { vi.advanceTimersByTime(400); });
    rerender(<Harness ctx={colored} tour={MINI_TOUR} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getAllByText("(to do)")).toHaveLength(1);

    // Closed, and the second item (a strophe more than at the start) done meanwhile.
    fireEvent.click(screen.getByRole("button", { name: "Close tour" }));
    rerender(<Harness ctx={{ ...colored, ctxPassageProps: { stanzaProps: [], stanzaCount: 1, stropheCount: 2 } }} tour={MINI_TOUR} />);
    act(() => { vi.advanceTimersByTime(400); });
    fireEvent.click(screen.getByRole("button", { name: /resume orientation/i }));
    act(() => { vi.advanceTimersByTime(800); });
    expect(screen.queryAllByText("(to do)")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
  });

  it("ends with four ways on: Start a study, Keep exploring, Back to dashboard, Review orientation", () => {
    startAt(ORIENTATION_TOUR_STEPS.length - 1);
    render(<Harness ctx={{}} />);
    expect(screen.getByRole("dialog", { name: "You\u2019re all set!" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Review orientation/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /^Back to dashboard/ }).getAttribute("href")).toBe("/dashboard/home");
    expect(screen.queryByRole("button", { name: "Copy to My Studies" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Start a study/ }));
    expect(screen.getByRole("dialog", { name: "Start a study" })).toBeTruthy();
  });

  it("Review orientation lists the 10 tasks; a task picked is gone to, with the list folded in the corner", () => {
    const last = ORIENTATION_TOUR_STEPS.length - 1;
    const strophe = ORIENTATION_TOUR_STEPS.findIndex((st) => st.id === "v4-new-strophe");
    startAt(last);
    render(<Harness ctx={{}} />);
    fireEvent.click(screen.getByRole("button", { name: /^Review orientation/ }));
    const list = within(screen.getByRole("dialog", { name: "Review the orientation" })).getByRole("list", { name: "Tasks" });
    const items = within(list).getAllByRole("button").map((b) => b.textContent);
    expect(items).toHaveLength(10);
    expect(items[0]).toBe("1Turn the word boxes off and on");
    expect(items[9]).toBe("10Create a layer and switch back");
    expect(screen.getByRole("button", { name: "Start over" })).toBeTruthy();

    fireEvent.click(within(list).getByRole("button", { name: /Create a new strophe/ }));
    expect(screen.getByRole("dialog", { name: ORIENTATION_TOUR_STEPS[strophe].title as string })).toBeTruthy();
    // The list, folded in the corner: open it and go back to the end.
    const corner = screen.getByRole("button", { name: "Review orientation" });
    expect(corner.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(corner);
    const panel = screen.getByRole("dialog", { name: "Review orientation" });
    expect(within(panel).getByRole("button", { name: /Create a new strophe/ }).getAttribute("aria-current")).toBe("step");
    fireEvent.click(within(panel).getByRole("button", { name: "Go to the end" }));
    expect(screen.getByRole("dialog", { name: "You\u2019re all set!" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Review orientation" })).toBeNull();

    // Picked again: it starts from the same checkpoint (none are dropped while reviewing).
    practice.restore.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /^Review orientation/ }));
    fireEvent.click(screen.getByRole("button", { name: /Create a new strophe/ }));
    expect(practice.restore).toHaveBeenCalledTimes(1);
  });

  it("Keep exploring closes the tutorial and leaves the practice copy to try", () => {
    startAt(ORIENTATION_TOUR_STEPS.length - 1);
    render(<Harness ctx={{}} />);
    fireEvent.click(screen.getByRole("button", { name: /^Keep exploring/ }));
    expect(screen.queryByRole("dialog", { name: "You\u2019re all set!" })).toBeNull();
    // The pill left behind opens the list of tasks to review.
    fireEvent.click(screen.getByRole("button", { name: "Review orientation" }));
    expect(screen.getByRole("dialog", { name: "Review the orientation" })).toBeTruthy();
  });

  it("offers English or Hebrew for the rest of the tutorial, and switches the passage", () => {
    const at = ORIENTATION_TOUR_STEPS.findIndex((st) => st.id === "parallel-views");
    startAt(at);
    render(<Harness ctx={{}} />);
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(screen.getByRole("button", { name: "Continue in English" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue in Hebrew" }));
    expect(practice.setLanguage).toHaveBeenCalledWith("hebrew");
    expect(screen.getByRole("dialog", { name: ORIENTATION_TOUR_STEPS[at + 1].title as string })).toBeTruthy();
  });

  it("offers Copy to My Studies at the end of a \"copy\" tour", () => {
    const setCloneStudyOpen = vi.fn();
    startAt(MINI_TOUR.steps.length - 1);
    render(<Harness ctx={{}} setCloneStudyOpen={setCloneStudyOpen} tour={MINI_TOUR} />);
    expect(screen.getByRole("dialog", { name: "The end" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy to My Studies" }));
    expect(setCloneStudyOpen).toHaveBeenCalledWith(true);
  });

  it("closes any open strophe note on every step change, so the words stay clickable", () => {
    render(<Harness ctx={{}} />);
    practice.closeNotes.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(practice.closeNotes).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(practice.closeNotes).toHaveBeenCalledTimes(2);
  });

  it("starts from the beginning every time the study is opened", () => {
    // Even after an earlier visit got further (older versions kept the place).
    window.localStorage.setItem(`sela.tour.${ORIENTATION_TOUR.id}.rec_t`, JSON.stringify({ step: 5, open: false }));
    const first = render(<Harness ctx={{}} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    first.unmount();
    render(<Harness ctx={{}} />);
    expect(screen.getByRole("dialog", { name: "Orientation" })).toBeTruthy();
    expect(practice.restore).not.toHaveBeenCalled();
  });

  it("saves the passage at the start of each step and puts it back on Back", () => {
    render(<Harness ctx={{}} />);
    practice.capture.mockReturnValueOnce(checkpoint(1) as any);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    practice.capture.mockReturnValueOnce(checkpoint(2) as any);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(practice.restore).toHaveBeenCalledWith(checkpoint(1));
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(practice.restore).toHaveBeenLastCalledWith(expect.objectContaining({ notes: "" }));
  });

  it("blocks clicks outside the step and nudges the bubble", () => {
    startAt(stepIndex("boxes-toggle"));
    render(<Harness ctx={{}} />);
    act(() => { vi.advanceTimersByTime(200); });
    const outside = vi.fn();
    const inside = vi.fn();
    screen.getByText("Format").addEventListener("click", outside);
    const english = document.querySelector('[data-tour="lang-English"]') as HTMLElement;
    english.addEventListener("click", outside);
    const boxes = document.querySelector('[data-tour="boxes"]') as HTMLElement;
    boxes.addEventListener("click", inside);
    fireEvent.click(screen.getByText("Format"));
    fireEvent.click(english); // a real control, but not this step's
    fireEvent.click(boxes);
    expect(outside).not.toHaveBeenCalled();
    expect(inside).toHaveBeenCalledTimes(1);
  });
});
