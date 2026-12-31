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

import { StanzaLayoutBtn } from "./Buttons";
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
      <StanzaLayoutBtn />
    </FormatContext.Provider>
  );
};

const button = () => screen.getByRole("button");
const name = () => button().getAttribute("aria-label");

describe("StanzaLayoutBtn", () => {
  beforeEach(() => {
    delete metadata.stackStanzas;
    vi.mocked(updateMetadataInDb).mockClear();
  });

  it("starts side by side in one language, and saves each change", () => {
    render(<Harness />);
    expect(name()).toMatch(/^Stanzas stacked horizontally/);

    fireEvent.click(button());
    expect(name()).toMatch(/^Stanzas stacked vertically/);
    expect(updateMetadataInDb).toHaveBeenCalledWith("s1", expect.objectContaining({ stackStanzas: true }));

    fireEvent.click(button());
    expect(name()).toMatch(/^Stanzas stacked horizontally/);
    expect(metadata.stackStanzas).toBe(false);
  });

  it("shows stacked and can't be used in parallel, and keeps the choice made for one language", () => {
    const { rerender } = render(<Harness language={LanguageMode.Parallel} />);
    expect(name()).toBe("Stanzas stacked vertically");
    expect(button().getAttribute("aria-disabled")).toBe("true");

    fireEvent.click(button());
    expect(updateMetadataInDb).not.toHaveBeenCalled();

    rerender(<Harness language={LanguageMode.Hebrew} />);
    expect(name()).toMatch(/^Stanzas stacked horizontally/);
  });

  it("can't be used with only one stanza, and doesn't save in view mode", () => {
    const { rerender } = render(<Harness stanzas={1} />);
    expect(button().getAttribute("aria-disabled")).toBe("true");

    rerender(<Harness viewOnly />);
    fireEvent.click(button());
    expect(name()).toMatch(/^Stanzas stacked vertically/);
    expect(updateMetadataInDb).not.toHaveBeenCalled();
  });
});
