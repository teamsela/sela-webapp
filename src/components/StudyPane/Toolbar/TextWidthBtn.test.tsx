import React, { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import type { StudyMetadata } from "@/lib/data";

vi.mock("../index", async () => {
  const ReactMod = await import("react");
  return { FormatContext: ReactMod.createContext({} as any) };
});
vi.mock("@/lib/studyPersistence", () => ({ updateMetadataInDb: vi.fn() }));

import { TextWidthBtn } from "./Buttons";
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { FormatContext } from "../index";

const metadata = { words: {} } as StudyMetadata;

const Harness = ({ viewOnly = false }) => {
  const [width, setWidth] = useState(metadata.readingWidth);
  return (
    <FormatContext.Provider
      value={{
        ctxReadingWidth: width,
        ctxSetReadingWidth: setWidth,
        ctxStudyId: "s1",
        ctxStudyMetadata: metadata,
        ctxInViewMode: viewOnly,
      } as any}
    >
      <TextWidthBtn />
    </FormatContext.Provider>
  );
};

const button = () => screen.getByRole("button");
const name = () => button().getAttribute("aria-label");

describe("TextWidthBtn", () => {
  beforeEach(() => {
    delete metadata.readingWidth;
    vi.mocked(updateMetadataInDb).mockClear();
  });

  it("switches between compact and full width, and saves each change", () => {
    render(<Harness />);
    expect(name()).toMatch(/^Compact width/);

    fireEvent.click(button());
    expect(name()).toMatch(/^Full width/);
    expect(updateMetadataInDb).toHaveBeenCalledWith("s1", expect.objectContaining({ readingWidth: "full" }));

    fireEvent.click(button());
    expect(name()).toMatch(/^Compact width/);
    expect(metadata.readingWidth).toBeUndefined();
  });

  it("resets a dragged width to compact", () => {
    metadata.readingWidth = 1000;
    render(<Harness />);
    expect(name()).toMatch(/^Custom width \(click to reset/);
    fireEvent.click(button());
    expect(metadata.readingWidth).toBeUndefined();
    expect(name()).toMatch(/^Compact width/);
  });

  it("doesn't save in view mode", () => {
    render(<Harness viewOnly />);
    fireEvent.click(button());
    expect(name()).toMatch(/^Full width/);
    expect(updateMetadataInDb).not.toHaveBeenCalled();
  });
});
