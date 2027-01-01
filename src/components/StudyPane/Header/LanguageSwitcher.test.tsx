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
const lit = () =>
  ["Hebrew", "Hebrew and English", "English"].filter((name) => button(name).getAttribute("aria-pressed") === "true");

describe("LanguageSwitcher", () => {
  beforeEach(() => {
    metadata = { words: {} } as StudyMetadata;
    vi.mocked(updateMetadataInDb).mockClear();
  });

  it("reaches every view in one click, with only that one lit", () => {
    render(<Harness start={LanguageMode.Hebrew} />);
    const clicks: [string, LanguageMode][] = [
      ["English", LanguageMode.English],
      ["Hebrew", LanguageMode.Hebrew],
      ["Hebrew and English", LanguageMode.Parallel],
      ["English", LanguageMode.English],
      ["Hebrew and English", LanguageMode.Parallel],
      ["Hebrew", LanguageMode.Hebrew],
    ];
    clicks.forEach(([name, mode], i) => {
      fireEvent.click(button(name));
      expect(lit()).toEqual([name]);
      expect(metadata.lang).toBe(mode);
      expect(updateMetadataInDb).toHaveBeenCalledTimes(i + 1);
    });

    fireEvent.click(button("Hebrew")); // already showing
    expect(lit()).toEqual(["Hebrew"]);
    expect(updateMetadataInDb).toHaveBeenCalledTimes(clicks.length);
  });

  it.each([
    [LanguageMode.Parallel, "Hebrew and English"],
    [LanguageMode.Hebrew, "Hebrew"],
  ])("in mode %i, choosing transliteration stays in %s", (start, shown) => {
    render(<Harness start={start} />);
    fireEvent.click(button("Hebrew text options"));
    fireEvent.click(button("Transliteration"));
    expect(lit()).toEqual([shown]);
    expect(metadata.nonEnglishDisplayMode).toBe(NonEnglishDisplayMode.HebrewTransliteration);
    expect(screen.queryByRole("button", { name: "Transliteration" })).toBeNull();
  });

  it("offers the Hebrew texts only while Hebrew is showing", () => {
    render(<Harness start={LanguageMode.Parallel} />);
    fireEvent.click(button("Hebrew text options"));
    fireEvent.click(button("English"));
    expect(screen.queryByRole("button", { name: "Hebrew text options" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Transliteration" })).toBeNull();

    fireEvent.click(button("Hebrew"));
    expect(button("Hebrew text options")).toBeTruthy();
  });

  it("doesn't save in view mode", () => {
    render(<Harness start={LanguageMode.English} viewOnly />);
    fireEvent.click(button("Hebrew"));
    expect(lit()).toEqual(["Hebrew"]);
    expect(updateMetadataInDb).not.toHaveBeenCalled();
  });
});
