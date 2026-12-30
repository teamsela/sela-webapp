import React, { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { LanguageMode } from "@/lib/types";
import type { StudyMetadata } from "@/lib/data";

vi.mock("../index", async () => {
  const ReactMod = await import("react");
  return { FormatContext: ReactMod.createContext({} as any) };
});
vi.mock("@/lib/studyPersistence", () => ({ updateMetadataInDb: vi.fn() }));

import { StanzaLayoutSwitch } from "./Buttons";
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { FormatContext } from "../index";

const metadata = { words: {} } as StudyMetadata;

const Harness = ({ language = LanguageMode.English, stanzas = 2, viewOnly = false }) => {
  const [stacked, setStacked] = useState(metadata.stackStanzas ?? false);
  return (
    <FormatContext.Provider
      value={{
        ctxStackStanzas: stacked,
        ctxSetStackStanzas: setStacked,
        ctxLanguageMode: language,
        ctxPassageProps: { stanzaProps: Array.from({ length: stanzas }, () => ({})) },
        ctxStudyId: "s1",
        ctxStudyMetadata: metadata,
        ctxInViewMode: viewOnly,
      } as any}
    >
      <StanzaLayoutSwitch />
    </FormatContext.Provider>
  );
};

const sideBySide = () => screen.getByRole("button", { name: "Stanzas side by side" });
const stack = () => screen.getByRole("button", { name: "Stack stanzas" });
const lit = (button: HTMLElement) => button.getAttribute("aria-pressed") === "true";

describe("StanzaLayoutSwitch", () => {
  beforeEach(() => {
    delete metadata.stackStanzas;
    vi.mocked(updateMetadataInDb).mockClear();
  });

  it("starts side by side in one language, and saves a change", () => {
    render(<Harness />);
    expect([lit(sideBySide()), lit(stack())]).toEqual([true, false]);

    fireEvent.click(sideBySide());
    expect(updateMetadataInDb).not.toHaveBeenCalled();

    fireEvent.click(stack());
    expect([lit(sideBySide()), lit(stack())]).toEqual([false, true]);
    expect(updateMetadataInDb).toHaveBeenCalledWith("s1", expect.objectContaining({ stackStanzas: true }));
  });

  it("is locked to stacked in parallel, and keeps the choice made for one language", () => {
    const { rerender } = render(<Harness language={LanguageMode.Parallel} />);
    expect([lit(sideBySide()), lit(stack())]).toEqual([false, true]);

    fireEvent.click(sideBySide());
    fireEvent.click(stack());
    expect(updateMetadataInDb).not.toHaveBeenCalled();

    rerender(<Harness language={LanguageMode.Hebrew} />);
    expect(lit(sideBySide())).toBe(true);
  });

  it("can't be used with only one stanza, and doesn't save in view mode", () => {
    const { rerender } = render(<Harness stanzas={1} />);
    expect(stack().getAttribute("aria-disabled")).toBe("true");

    rerender(<Harness viewOnly />);
    fireEvent.click(stack());
    expect(lit(stack())).toBe(true);
    expect(updateMetadataInDb).not.toHaveBeenCalled();
  });
});
