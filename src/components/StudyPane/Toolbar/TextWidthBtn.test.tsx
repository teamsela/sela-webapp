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

const Harness = ({ oneRow = false, viewOnly = false }) => {
  const [width, setWidth] = useState(metadata.readingWidth);
  return (
    <FormatContext.Provider
      value={{
        ctxReadingWidth: width,
        ctxSetReadingWidth: setWidth,
        ctxPassageProps: { stanzaProps: [{ strophes: [{ lines: [{ oneRow }] }] }] },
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

  it("goes from a dragged width to full width", () => {
    metadata.readingWidth = 1000;
    render(<Harness />);
    expect(name()).toMatch(/^Custom width/);
    fireEvent.click(button());
    expect(metadata.readingWidth).toBe("full");
  });

  it("can't be used for poetry, and doesn't save in view mode", () => {
    const { rerender } = render(<Harness oneRow />);
    expect(button().getAttribute("aria-disabled")).toBe("true");

    rerender(<Harness viewOnly />);
    fireEvent.click(button());
    expect(name()).toMatch(/^Full width/);
    expect(updateMetadataInDb).not.toHaveBeenCalled();
  });
});
