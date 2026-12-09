import { act, fireEvent, render, screen } from "@testing-library/react";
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
    expect(screen.getByRole("dialog", { name: "Orienting to the interface" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByRole("dialog", { name: "What are word boxes?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next" })).toBeTruthy();
  });

  it("waits for the action, confirms it, then continues on click", () => {
    startAt(stepIndex("boxes-off"));
    const { rerender } = render(<Harness ctx={{}} />);
    // No Skip: the way forward appears once the task is done.
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();

    act(() => { vi.advanceTimersByTime(200); });
    rerender(<Harness ctx={noBoxes} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getByRole("status").textContent).toMatch(/nice, that.s it\. take a look, then click continue/i);

    act(() => { vi.advanceTimersByTime(10000); });
    expect(screen.getByRole("dialog", { name: "The boxes can be turned off" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("dialog", { name: "And back on" })).toBeTruthy();
  });

  it("is no longer done if the user undoes the task before Continue", () => {
    startAt(stepIndex("boxes-off"));
    const { rerender } = render(<Harness ctx={{}} />);
    act(() => { vi.advanceTimersByTime(200); });
    rerender(<Harness ctx={noBoxes} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
    // Boxes back on: the step is to do again.
    rerender(<Harness ctx={{}} />);
    // (One act per reading: readings inside a single act are batched into one.)
    for (let i = 0; i < 3; i++) act(() => { vi.advanceTimersByTime(300); });
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    expect(screen.queryByRole("status")?.textContent ?? "").not.toMatch(/nice, that.s it/i);
  });

  it("starts a step over when going back to it", () => {
    startAt(stepIndex("boxes-off"));
    const { rerender } = render(<Harness ctx={{}} />);
    act(() => { vi.advanceTimersByTime(200); });
    rerender(<Harness ctx={noBoxes} />);
    act(() => { vi.advanceTimersByTime(400); });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    act(() => { vi.advanceTimersByTime(400); });
    // Back puts the screen back (the practice copy is restored) and the step is to do again.
    rerender(<Harness ctx={{}} />);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    act(() => { vi.advanceTimersByTime(400); });
    expect(practice.restore).toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "The boxes can be turned off" })).toBeTruthy();
    expect(screen.queryByRole("status")?.textContent ?? "").not.toMatch(/nice, that.s it/i);
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
  });

  it("doesn't call a step done before the user has done it", () => {
    // The boxes are already off when the step begins: nothing to confirm yet.
    startAt(stepIndex("boxes-off"));
    const { rerender } = render(<Harness ctx={noBoxes} />);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.queryByRole("status")?.textContent ?? "").not.toMatch(/nice, that.s it\. take a look, then click continue/i);
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();

    // Once it has been seen not done, doing it counts.
    rerender(<Harness ctx={{}} />);
    act(() => { vi.advanceTimersByTime(400); });
    rerender(<Harness ctx={noBoxes} />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getByRole("status").textContent).toMatch(/nice, that.s it\. take a look, then click continue/i);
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
    fireEvent.click(screen.getByRole("button", { name: /resume tutorial/i }));
    expect(screen.getByRole("dialog", { name: ORIENTATION_TOUR_STEPS[3].title })).toBeTruthy();
  });

  it("ends with More tutorials and Start your own study", () => {
    startAt(ORIENTATION_TOUR_STEPS.length - 1);
    render(<Harness ctx={{}} />);
    expect(screen.getByRole("dialog", { name: "You\u2019re all set!" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "More tutorials" }).getAttribute("href")).toBe("/dashboard/home");
    expect(screen.queryByRole("button", { name: "Copy to My Studies" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Start your own study" }));
    expect(screen.getByRole("dialog", { name: "Start a study" })).toBeTruthy();
  });

  it("offers Copy to My Studies at the end of a \"copy\" tour", () => {
    const setCloneStudyOpen = vi.fn();
    startAt(MINI_TOUR.steps.length - 1);
    render(<Harness ctx={{}} setCloneStudyOpen={setCloneStudyOpen} tour={MINI_TOUR} />);
    expect(screen.getByRole("dialog", { name: "The end" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy to My Studies" }));
    expect(setCloneStudyOpen).toHaveBeenCalledWith(true);
  });

  it("starts from the beginning every time the study is opened", () => {
    // Even after an earlier visit got further (older versions kept the place).
    window.localStorage.setItem(`sela.tour.${ORIENTATION_TOUR.id}.rec_t`, JSON.stringify({ step: 5, open: false }));
    const first = render(<Harness ctx={{}} />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    first.unmount();
    render(<Harness ctx={{}} />);
    expect(screen.getByRole("dialog", { name: "Orienting to the interface" })).toBeTruthy();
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
    startAt(stepIndex("boxes-off"));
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
