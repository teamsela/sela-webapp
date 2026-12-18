import React, { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("../..", async () => {
  const ReactMod = await import("react");
  return { FormatContext: ReactMod.createContext({} as any) };
});

import { FormatContext } from "../..";
import { WordProps } from "@/lib/data";
import { PGN_AFFIX_CHIPS } from "@/lib/pgnAffixes";
import { LanguageMode } from "@/lib/types";
import PgnAffixes from "./PgnAffixes";
import { PRESET_HIGHLIGHT_HINT } from "../common/presetHighlightCopy";

const word = (wordId: number, wlcWord: string, morphology: string) =>
  ({ wordId, wlcWord, morphology }) as unknown as WordProps;

// Psalm 23:2-3: 3ms subject + 1cs object, 1cs possessive, 3ms possessive.
const WORDS = [
  word(1, "יַרְבִּיצֵ֑נִי", "V-Hifil-Imperf-3ms | 1cs"),
  word(2, "נַפְשִׁ֥י", "N-fsc | 1cs"),
  word(3, "שְׁמֽוֹ׃", "N-msc | 3ms"),
  word(4, "צֶ֝֗דֶק", "N-ms"),
];

type State = {
  selected: string[];
  highlighted: string[];
  enabled: boolean;
  soundEnabled: boolean;
  letterEnabled: boolean;
};

function Harness({ languageMode = LanguageMode.Parallel, initial = {} }: {
  languageMode?: LanguageMode;
  initial?: Partial<State>;
}) {
  const [s, setS] = useState<State>({
    selected: [], highlighted: [], enabled: false, soundEnabled: true, letterEnabled: true, ...initial,
  });
  const set = <K extends keyof State>(key: K) => (value: State[K]) =>
    setS((prev) => ({ ...prev, [key]: value }));
  const ctx = {
    ctxLanguageMode: languageMode,
    ctxSelectedPgnAffixCodes: s.selected,
    ctxSetSelectedPgnAffixCodes: set("selected"),
    ctxHighlightedPgnAffixCodes: s.highlighted,
    ctxSetHighlightedPgnAffixCodes: set("highlighted"),
    ctxPgnAffixHighlightEnabled: s.enabled,
    ctxSetPgnAffixHighlightEnabled: set("enabled"),
    ctxSetSelectedSoundChipIds: () => {},
    ctxSetHighlightedSoundChipIds: () => {},
    ctxSetSoundHighlightEnabled: set("soundEnabled"),
    ctxSetSelectedLetterChipIds: () => {},
    ctxSetHighlightedLetterChipIds: () => {},
    ctxSetLetterHighlightEnabled: set("letterEnabled"),
  };
  return (
    <FormatContext.Provider value={ctx as any}>
      <PgnAffixes words={WORDS} isOpen onToggle={() => {}} />
      <pre data-testid="state">{JSON.stringify(s)}</pre>
    </FormatContext.Provider>
  );
}

const state = (): State => JSON.parse(screen.getByTestId("state").textContent ?? "{}");
const chip = (code: string) => screen.getByRole("button", { name: new RegExp(`^${code} `) });
const highlightButton = () => screen.getByRole("button", { name: /Smart Highlight|Clear Highlight/ });

describe("PGN Hebrew Affixes", () => {
  it("shows all eleven chips, with 3cp separate, and counts words with letters", () => {
    render(<Harness />);
    expect(screen.getByRole("button", { name: "PGN Hebrew Affixes" })).toBeTruthy();
    PGN_AFFIX_CHIPS.forEach(({ code }) => expect(chip(code)).toBeTruthy());
    expect(within(chip("1cs")).getByText("2")).toBeTruthy();
    expect(within(chip("3ms")).getByText("2")).toBeTruthy();
    expect(within(chip("3cp")).getByText("0")).toBeTruthy();
    expect((chip("3cp") as HTMLButtonElement).disabled).toBe(true);
  });

  it("highlights every available chip when none is selected, then clears", () => {
    render(<Harness />);
    fireEvent.click(highlightButton());
    expect(state()).toMatchObject({ enabled: true, highlighted: ["3ms", "1cs"] });
    // Letter highlights share the Hebrew text: Sounds/Letters are turned off.
    expect(state()).toMatchObject({ soundEnabled: false, letterEnabled: false });
    expect(chip("1cs").style.background).toBe("rgb(255, 235, 59)"); // #FFEB3B
    // Highlighted chips have no grey edge; unavailable chips keep the grey outline.
    expect(chip("1cs").style.border).toBe("2px solid rgb(255, 235, 59)");
    expect(chip("3cp").style.border).not.toBe("2px solid rgb(233, 30, 99)");
    expect(highlightButton().textContent).toBe("Clear Highlight");
    fireEvent.click(highlightButton());
    expect(state()).toMatchObject({ enabled: false, highlighted: [] });
  });

  it("adds selected chips to the current highlight", () => {
    render(<Harness />);
    fireEvent.click(chip("1cs"));
    expect(state().selected).toEqual(["1cs"]);
    expect(highlightButton().textContent).toBe("Smart Highlight");
    fireEvent.click(highlightButton());
    expect(state()).toMatchObject({ enabled: true, highlighted: ["1cs"], selected: [] });
    fireEvent.click(chip("3ms"));
    fireEvent.click(highlightButton());
    expect(state().highlighted).toEqual(["1cs", "3ms"]);
  });

  it("explains that it does not show in English", () => {
    const { unmount } = render(<Harness />);
    expect(screen.getByText(/^Hebrew and transliteration only\./)).toBeTruthy();
    unmount();
    render(<Harness languageMode={LanguageMode.English} />);
    expect(screen.getByRole("status").textContent).toMatch(/viewing English only/);
  });
});

describe("PGN Hebrew Affixes preset-only instructions", () => {
  it("shows the one-liner in the panel and the full how-to in the info pop-up", () => {
    render(<Harness />);
    expect(screen.getByText(`Hebrew and transliteration only. ${PRESET_HIGHLIGHT_HINT}`)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "About PGN Hebrew Affixes" }));
    const dialog = screen.getByRole("dialog", { name: "PGN Hebrew Affixes" });
    expect(within(dialog).getByText(/Its colors are preset/)).toBeTruthy();
    expect(within(dialog).getByRole("heading", { name: "Legend" })).toBeTruthy();
  });
});
