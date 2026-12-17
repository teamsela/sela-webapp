/**
 * Regression suite for the Sounds InfoPane.
 *
 * The Sound and Letter distributions are mirror images: toggle-highlight,
 * Escape-to-close, click-outside-deselect, the count memos and the createPortal
 * tooltip modal each exist twice. This suite pins the OBSERVABLE behavior of both
 * sides so the planned refactor (sharing one implementation via a config object)
 * can be proven regression-free: the exact same tests must pass before and after.
 */
import React, { useState } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Mock the StudyPane index (".." from Sounds.tsx) so importing FormatContext does
// NOT pull in the heavy StudyPane module (DB server actions, Passage, etc.).
vi.mock("..", async () => {
  const ReactMod = await import("react");
  return { FormatContext: ReactMod.createContext({} as any) };
});

import Sounds from "./Sounds";
import { FormatContext } from "..";
import { SOUND_CHIPS, LETTER_CHIP_GROUPS } from "@/lib/hebrewHighlights";
import { PRESET_HIGHLIGHT_HINT } from "./common/presetHighlightCopy";

// ---------------------------------------------------------------------------
// Stateful harness: holds every ctx* value the Sounds component reads/writes so
// that clicks produce real React state transitions we can assert on. The live
// context state is mirrored into a hidden <pre> for deterministic readback.
// ---------------------------------------------------------------------------

type CtxState = {
  selectedSoundChipIds: string[];
  highlightedSoundChipIds: string[];
  soundHighlightEnabled: boolean;
  selectedLetterChipIds: string[];
  highlightedLetterChipIds: string[];
  letterHighlightEnabled: boolean;
  numSelectedWords: number;
  languageMode?: number;
};

const EMPTY_STATE: CtxState = {
  selectedSoundChipIds: [],
  highlightedSoundChipIds: [],
  soundHighlightEnabled: false,
  selectedLetterChipIds: [],
  highlightedLetterChipIds: [],
  letterHighlightEnabled: false,
  numSelectedWords: 0,
};

// A tiny passage: the word מָמָ (two mem) transliterated "mama" (two m). Lets us
// exercise both count memos from a single known word.
const PASSAGE_PROPS = {
  stanzaProps: [
    {
      strophes: [
        {
          lines: [
            {
              words: [
                { wlcWord: "מָמָ", passageTransliteration: "mama" },
              ],
            },
          ],
        },
      ],
    },
  ],
};

function Harness({ initial }: { initial?: Partial<CtxState> }) {
  const [s, setS] = useState<CtxState>({ ...EMPTY_STATE, ...initial });

  const patch = (p: Partial<CtxState>) => setS((prev) => ({ ...prev, ...p }));
  const asSetter =
    <K extends keyof CtxState>(key: K) =>
    (v: CtxState[K] | ((prev: CtxState[K]) => CtxState[K])) =>
      setS((prev) => ({
        ...prev,
        [key]: typeof v === "function" ? (v as any)(prev[key]) : v,
      }));

  const ctx = {
    ctxPassageProps: PASSAGE_PROPS,
    // Read Aloud (TTS) fields the merged Sounds component reads. No playback
    // happens in tests; empty selections keep the Read Aloud section inert.
    ctxSelectedWords: [],
    ctxSelectedStrophes: [],
    ctxSetCurrentSpokenWordIds: () => {},
    ctxSelectedSoundChipIds: s.selectedSoundChipIds,
    ctxSetSelectedSoundChipIds: asSetter("selectedSoundChipIds"),
    ctxHighlightedSoundChipIds: s.highlightedSoundChipIds,
    ctxSetHighlightedSoundChipIds: asSetter("highlightedSoundChipIds"),
    ctxSoundHighlightEnabled: s.soundHighlightEnabled,
    ctxSetSoundHighlightEnabled: asSetter("soundHighlightEnabled"),
    ctxSelectedLetterChipIds: s.selectedLetterChipIds,
    ctxSetSelectedLetterChipIds: asSetter("selectedLetterChipIds"),
    ctxHighlightedLetterChipIds: s.highlightedLetterChipIds,
    ctxSetHighlightedLetterChipIds: asSetter("highlightedLetterChipIds"),
    ctxLetterHighlightEnabled: s.letterHighlightEnabled,
    ctxSetLetterHighlightEnabled: asSetter("letterHighlightEnabled"),
    ctxSetSelectedPgnAffixCodes: () => {},
    ctxSetHighlightedPgnAffixCodes: () => {},
    ctxSetPgnAffixHighlightEnabled: () => {},
    ctxSetSelectedWords: () => patch({}),
    ctxSetNumSelectedWords: asSetter("numSelectedWords"),
    ctxLanguageMode: s.languageMode ?? 2,
  };

  return (
    <FormatContext.Provider value={ctx as any}>
      <div data-testid="outside">outside the accordion</div>
      <pre data-testid="ctx-state">{JSON.stringify(s)}</pre>
      <Sounds />
    </FormatContext.Provider>
  );
}

function renderHarness(initial?: Partial<CtxState>) {
  render(<Harness initial={initial} />);
}

function readState(): CtxState {
  return JSON.parse(screen.getByTestId("ctx-state").textContent || "{}");
}

// Return the chip <button> whose label span has exactly `label`.
function chipButton(label: string): HTMLButtonElement {
  const spans = screen.getAllByText(label, { selector: "span.text-black" });
  const btn = spans[0].closest("button");
  if (!btn) throw new Error(`chip button not found for label ${label}`);
  return btn as HTMLButtonElement;
}

function openLetterSection() {
  fireEvent.click(screen.getByText("Hebrew Letters Distribution"));
}

// The merged Sounds tab opens the "Read Aloud" section first, so the Sound
// Distribution body (chips + highlight button) must be expanded explicitly.
function openSoundSection() {
  fireEvent.click(screen.getByText("Hebrew Sound Distribution"));
}

const SOUND_IDS = SOUND_CHIPS.map((c) => c.id);
const LETTER_GROUP_MEMBERS = LETTER_CHIP_GROUPS.flatMap((g) => g.memberIds);

beforeEach(() => {
  document.body.innerHTML = "";
});

// ===========================================================================
// 1. toggleSoundHighlight / toggleLetterHighlight  (mirror pair :236 / :259)
// ===========================================================================

describe("toggle highlight — sound", () => {
  it("with chips selected: merges into highlighted, enables sound, clears all letter state and selection", () => {
    renderHarness({
      selectedSoundChipIds: ["m"],
      highlightedSoundChipIds: ["l"],
      // pre-existing letter highlight that must be cleared
      highlightedLetterChipIds: ["mem"],
      letterHighlightEnabled: true,
      selectedLetterChipIds: ["nun"],
    });
    openSoundSection();

    fireEvent.click(screen.getByRole("button", { name: "Smart Highlight" }));

    const st = readState();
    expect(st.highlightedSoundChipIds.sort()).toEqual(["l", "m"]);
    expect(st.soundHighlightEnabled).toBe(true);
    expect(st.selectedSoundChipIds).toEqual([]);
    // letter side fully cleared
    expect(st.selectedLetterChipIds).toEqual([]);
    expect(st.highlightedLetterChipIds).toEqual([]);
    expect(st.letterHighlightEnabled).toBe(false);
  });

  it("with nothing selected but highlight enabled: clears the highlight (Clear → off)", () => {
    renderHarness({ soundHighlightEnabled: true, highlightedSoundChipIds: ["m", "l"] });
    openSoundSection();

    fireEvent.click(screen.getByRole("button", { name: "Clear Highlight" }));

    const st = readState();
    expect(st.highlightedSoundChipIds).toEqual([]);
    expect(st.soundHighlightEnabled).toBe(false);
  });

  it("with nothing selected and nothing highlighted: highlights ALL sound chips and clears letters", () => {
    renderHarness({ highlightedLetterChipIds: ["mem"], letterHighlightEnabled: true });
    openSoundSection();

    fireEvent.click(screen.getByRole("button", { name: "Smart Highlight" }));

    const st = readState();
    expect(st.highlightedSoundChipIds.sort()).toEqual([...SOUND_IDS].sort());
    expect(st.soundHighlightEnabled).toBe(true);
    expect(st.highlightedLetterChipIds).toEqual([]);
    expect(st.letterHighlightEnabled).toBe(false);
  });
});

describe("toggle highlight — letter", () => {
  it("with chips selected: merges into highlighted, enables letter, clears all sound state and selection", () => {
    renderHarness({
      selectedLetterChipIds: ["mem"],
      highlightedLetterChipIds: ["lamed"],
      highlightedSoundChipIds: ["m"],
      soundHighlightEnabled: true,
      selectedSoundChipIds: ["n"],
    });
    openLetterSection();

    fireEvent.click(screen.getByRole("button", { name: "Smart Highlight" }));

    const st = readState();
    expect(st.highlightedLetterChipIds.sort()).toEqual(["lamed", "mem"]);
    expect(st.letterHighlightEnabled).toBe(true);
    expect(st.selectedLetterChipIds).toEqual([]);
    // sound side fully cleared
    expect(st.selectedSoundChipIds).toEqual([]);
    expect(st.highlightedSoundChipIds).toEqual([]);
    expect(st.soundHighlightEnabled).toBe(false);
  });

  it("with nothing selected but highlight enabled: clears the highlight (Clear → off)", () => {
    renderHarness({ letterHighlightEnabled: true, highlightedLetterChipIds: ["mem", "lamed"] });
    openLetterSection();

    fireEvent.click(screen.getByRole("button", { name: "Clear Highlight" }));

    const st = readState();
    expect(st.highlightedLetterChipIds).toEqual([]);
    expect(st.letterHighlightEnabled).toBe(false);
  });

  it("with nothing selected and nothing highlighted: highlights ALL letter members and clears sounds", () => {
    renderHarness({ highlightedSoundChipIds: ["m"], soundHighlightEnabled: true });
    openLetterSection();

    fireEvent.click(screen.getByRole("button", { name: "Smart Highlight" }));

    const st = readState();
    expect(st.highlightedLetterChipIds.sort()).toEqual([...LETTER_GROUP_MEMBERS].sort());
    expect(st.letterHighlightEnabled).toBe(true);
    expect(st.highlightedSoundChipIds).toEqual([]);
    expect(st.soundHighlightEnabled).toBe(false);
  });
});

// ===========================================================================
// 2. chip selection toggles (toggleSoundChip / toggleLetterChip)
// ===========================================================================

describe("chip selection", () => {
  it("sound chip click toggles its id in selectedSoundChipIds", () => {
    renderHarness();
    openSoundSection();
    fireEvent.click(chipButton("m"));
    expect(readState().selectedSoundChipIds).toEqual(["m"]);
    fireEvent.click(chipButton("m"));
    expect(readState().selectedSoundChipIds).toEqual([]);
  });

  it("letter group click toggles all its memberIds together", () => {
    renderHarness();
    openLetterSection();
    fireEvent.click(chipButton("מ ם")); // mem-group → ["mem","final-mem"]
    expect(readState().selectedLetterChipIds.sort()).toEqual(["final-mem", "mem"]);
    fireEvent.click(chipButton("מ ם"));
    expect(readState().selectedLetterChipIds).toEqual([]);
  });
});

// ===========================================================================
// 3. count memos  (soundCounts :193 / letterCounts :206)
// ===========================================================================

describe("count memos", () => {
  it("sound 'm' chip shows the transliteration occurrence count (2 for 'mama')", () => {
    renderHarness();
    openSoundSection();
    expect(within(chipButton("m")).getByText("2")).toBeInTheDocument();
  });

  it("letter 'מ ם' group shows the Hebrew occurrence count (2 mem in מָמָ)", () => {
    renderHarness();
    openLetterSection();
    expect(within(chipButton("מ ם")).getByText("2")).toBeInTheDocument();
  });
});

// ===========================================================================
// 4. createPortal tooltip modal  (sound :315 / letter :403)
// ===========================================================================

describe("tooltip modal — open / content / close", () => {
  it.each([
    { title: "Hebrew Sound Distribution", label: "About sound distribution" },
    { title: "Hebrew Letters Distribution", label: "About letter distribution" },
  ])("$title uses the shared blue info icon without toggling the section (127.5)", async ({ title, label }) => {
    renderHarness();
    const user = userEvent.setup();
    const header = screen.getByRole("button", { name: title });
    const info = screen.getByRole("button", { name: label });
    expect(info.tagName).toBe("BUTTON");
    expect(info).toHaveAttribute("aria-haspopup", "dialog");
    expect(info).toHaveClass("text-primary");
    expect(info.querySelector("svg")).toHaveAttribute("width", "18px");
    expect(info.querySelector("svg")).toHaveAttribute("height", "18px");
    expect(info.parentElement?.closest("button")).toBeNull();
    expect(header.nextElementSibling).toBe(info);
    expect(header).toHaveAttribute("aria-expanded", "false");

    await user.click(info);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(header).toHaveAttribute("aria-expanded", "false");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close manual" }));

    await user.click(header);
    expect(header).toHaveAttribute("aria-expanded", "true");
    info.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(header).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(header).toHaveAttribute("aria-expanded", "true");
  });

  it("sound: info button opens dialog with the sound title; X closes it", () => {
    renderHarness();
    fireEvent.click(screen.getByRole("button", { name: "About sound distribution" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Hebrew Sound Distribution")).toBeInTheDocument();
    expect(within(dialog).getByText(/Poets link words that sound alike/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Close manual" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("letter: info button opens dialog with the letter title; X closes it", () => {
    renderHarness();
    openLetterSection();
    fireEvent.click(screen.getByRole("button", { name: "About letter distribution" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Hebrew Letters Distribution")).toBeInTheDocument();
    expect(within(dialog).getByText(/Some wordplay is seen rather than heard/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Close manual" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens as a small window that leaves the study usable (no backdrop)", () => {
    renderHarness();
    fireEvent.click(screen.getByRole("button", { name: "About sound distribution" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "false");
    fireEvent.click(dialog);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

// ===========================================================================
// 5. Escape-key handlers  (sound :129 / letter :138)
// ===========================================================================

describe("Escape closes the tooltip", () => {
  it("sound tooltip closes on Escape", () => {
    renderHarness();
    fireEvent.click(screen.getByRole("button", { name: "About sound distribution" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("letter tooltip closes on Escape", () => {
    renderHarness();
    openLetterSection();
    fireEvent.click(screen.getByRole("button", { name: "About letter distribution" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

// ===========================================================================
// 6. click-outside-to-deselect handlers  (sound :158 / letter :171)
// ===========================================================================

describe("click outside deselects chips", () => {
  it("sound: clicking outside the section clears selectedSoundChipIds", () => {
    renderHarness();
    openSoundSection();
    fireEvent.click(chipButton("m"));
    expect(readState().selectedSoundChipIds).toEqual(["m"]);
    fireEvent.click(screen.getByTestId("outside"));
    expect(readState().selectedSoundChipIds).toEqual([]);
  });

  it("letter: clicking outside the section clears selectedLetterChipIds", () => {
    renderHarness();
    openLetterSection();
    fireEvent.click(chipButton("מ ם"));
    expect(readState().selectedLetterChipIds.length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId("outside"));
    expect(readState().selectedLetterChipIds).toEqual([]);
  });

  it("sound: an open tooltip suppresses click-outside deselect", () => {
    renderHarness();
    openSoundSection();
    fireEvent.click(chipButton("m"));
    fireEvent.click(screen.getByRole("button", { name: "About sound distribution" }));
    // With the tooltip open, an outside click must NOT clear the selection.
    fireEvent.click(screen.getByTestId("outside"));
    expect(readState().selectedSoundChipIds).toEqual(["m"]);
  });
});

describe("Hebrew Letters Distribution visibility note", () => {
  it("says letter highlights show in the Hebrew text only", () => {
    renderHarness();
    openLetterSection();
    expect(
      screen.getByText(
        `Hebrew text only. ${PRESET_HIGHLIGHT_HINT}`,
      ),
    ).toBeInTheDocument();
  });

  it("warns when viewing English only", () => {
    renderHarness({ languageMode: 0 });
    openLetterSection();
    expect(screen.getByRole("status")).toHaveTextContent(
      "You are viewing English only. Switch to Hebrew or Parallel to see these highlights.",
    );
  });

});

describe("Hebrew Sound Distribution visibility note", () => {
  it("says sound highlights show in Hebrew and transliteration", () => {
    renderHarness();
    openSoundSection();
    expect(
      screen.getByText(
        `Hebrew and transliteration only. ${PRESET_HIGHLIGHT_HINT}`,
      ),
    ).toBeInTheDocument();
  });

  it("warns when viewing English only", () => {
    renderHarness({ languageMode: 0 });
    openSoundSection();
    expect(screen.getByRole("status")).toHaveTextContent(
      "You are viewing English only. Switch to Hebrew or Parallel to see these highlights.",
    );
  });
});

describe("distribution chip borders", () => {
  it("highlighted chips have no grey edge; unhighlighted chips keep it", () => {
    renderHarness({ highlightedSoundChipIds: ["m"], soundHighlightEnabled: true });
    openSoundSection();
    const on = chipButton("m");
    const off = chipButton("l");
    expect(on.style.background).not.toBe("rgb(255, 255, 255)");
    expect(on.style.border).toBe(`2px solid ${on.style.background}`);
    expect(off.style.border).toBe("2px solid rgb(217, 217, 217)");
  });
});

describe("preset-only instructions", () => {
  it.each([
    ["sound", openSoundSection, "About sound distribution"],
    ["letter", openLetterSection, "About letter distribution"],
  ])("%s: panel shows the one-liner; info pop-up has the full how-to", (_n, open, infoLabel) => {
    renderHarness();
    open();
    expect(screen.getByText((t) => t.endsWith(PRESET_HIGHLIGHT_HINT))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: infoLabel }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/Its colors are preset/)).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "How to use" })).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "Why it matters" })).toBeInTheDocument();
  });

  it("viewing English only, the note gives way to the switch-language warning", () => {
    renderHarness({ languageMode: 0 });
    openLetterSection();
    expect(screen.getByRole("status")).toHaveTextContent("Switch to Hebrew or Parallel");
    expect(screen.queryByText((t) => t.endsWith(PRESET_HIGHLIGHT_HINT))).toBeNull();
  });
});
