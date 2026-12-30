import React, { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { LanguageMode, NonEnglishDisplayMode } from "@/lib/types";
import type { StudyMetadata } from "@/lib/data";

vi.mock("../index", async () => {
  const ReactMod = await import("react");
  return { FormatContext: ReactMod.createContext({} as any) };
});
vi.mock("@/lib/studyPersistence", () => ({ updateMetadataInDb: vi.fn() }));

import LanguageSwitcher from "./LanguageSwitcher";
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { FormatContext } from "../index";

let metadata: StudyMetadata;

const Harness = ({ start, viewOnly = false }: { start: LanguageMode; viewOnly?: boolean }) => {
  const [mode, setMode] = useState(start);
  const [text, setText] = useState(NonEnglishDisplayMode.Hebrew);
  return (
    <FormatContext.Provider
      value={{
        ctxStudyId: "s1",
        ctxStudyMetadata: metadata,
        ctxLanguageMode: mode,
        ctxSetLanguageMode: setMode,
        ctxNonEnglishDisplayMode: text,
        ctxSetNonEnglishDisplayMode: setText,
        ctxInViewMode: viewOnly,
      } as any}
    >
      <LanguageSwitcher />
    </FormatContext.Provider>
  );
};

const button = (name: string) => screen.getByRole("button", { name });
const lit = () => ["Hebrew", "English"].filter((name) => button(name).getAttribute("aria-pressed") === "true");

describe("LanguageSwitcher", () => {
  beforeEach(() => {
    metadata = { words: {} } as StudyMetadata;
    vi.mocked(updateMetadataInDb).mockClear();
  });

  it.each([
    [LanguageMode.Hebrew, "Hebrew", ["English"], LanguageMode.English],
    [LanguageMode.Hebrew, "English", ["Hebrew", "English"], LanguageMode.Parallel],
    [LanguageMode.English, "Hebrew", ["Hebrew", "English"], LanguageMode.Parallel],
    [LanguageMode.English, "English", ["Hebrew"], LanguageMode.Hebrew],
    [LanguageMode.Parallel, "Hebrew", ["English"], LanguageMode.English],
    [LanguageMode.Parallel, "English", ["Hebrew"], LanguageMode.Hebrew],
  ])("from mode %i, clicking %s leaves %j", (start, click, expected, saved) => {
    render(<Harness start={start} />);
    fireEvent.click(button(click));
    expect(lit()).toEqual(expected);
    expect(metadata.lang).toBe(saved);
    expect(updateMetadataInDb).toHaveBeenCalledTimes(1);
  });

  it("choosing a Hebrew text while Hebrew is off also shows it", () => {
    render(<Harness start={LanguageMode.English} />);
    fireEvent.click(button("Hebrew text options"));
    expect(lit()).toEqual(["English"]);

    fireEvent.click(button("Transliteration"));
    expect(lit()).toEqual(["Hebrew", "English"]);
    expect(metadata.nonEnglishDisplayMode).toBe(NonEnglishDisplayMode.HebrewTransliteration);
    expect(screen.queryByRole("button", { name: "Transliteration" })).toBeNull();
  });

  it("doesn't save in view mode", () => {
    render(<Harness start={LanguageMode.English} viewOnly />);
    fireEvent.click(button("Hebrew"));
    expect(lit()).toEqual(["Hebrew", "English"]);
    expect(updateMetadataInDb).not.toHaveBeenCalled();
  });
});
