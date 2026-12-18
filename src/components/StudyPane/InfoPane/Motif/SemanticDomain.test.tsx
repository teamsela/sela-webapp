import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { WordProps } from "@/lib/data";

vi.mock("../..", async () => {
  const ReactMod = await import("react");
  return {
    FormatContext: ReactMod.createContext({} as never),
    DEFAULT_COLOR_FILL: "#FFFFFF",
    DEFAULT_BORDER_COLOR: "#D9D9D9",
    DEFAULT_TEXT_COLOR: "#656565",
  };
});

import { FormatContext } from "../..";
import SemanticDomain from "./SemanticDomain";

// Psalm 23:4 "your rod and your staff" plus a lone tree: only Tools has two different words.
const TOOLS = "001003001001016";
const TREES = "001002008002";
const word = (wordId: number, strongNumber: number, gloss: string, codes: string[]) =>
  ({ wordId, strongNumber, gloss, chapter: 23, verse: 4, motifData: { lemma: "", categories: [], semanticDomains: codes } }) as unknown as WordProps;
const words = [word(1, 7626, "rod", [TOOLS]), word(2, 4938, "staff", [TOOLS]), word(3, 6086, "tree", [TREES])];

function renderWith(setSelected = vi.fn()) {
  const ctx = {
    ctxPassageProps: { stanzaProps: [{ strophes: [{ lines: [{ words }] }] }] },
    ctxSelectedWords: [],
    ctxSetSelectedWords: setSelected,
    ctxSetNumSelectedWords: vi.fn(),
    ctxWordsColorMap: new Map(),
    ctxStudyMetadata: { words: {} },
  };
  render(
    <FormatContext.Provider value={ctx as never}>
      <SemanticDomain />
    </FormatContext.Provider>,
  );
  return setSelected;
}

describe("Semantic Domains labels", () => {
  it("shows domains with two or more different words, with a hover explanation", () => {
    renderWith();
    const label = screen.getByText("Tools");
    expect(screen.queryByText("Trees")).not.toBeInTheDocument();
    const tip = label.closest("[title]")!.getAttribute("title")!;
    expect(tip).toContain("Objects › Human-Made World");
    expect(tip).toContain("In this passage: rod, staff");
  });

  it("says where the groups come from", () => {
    renderWith();
    expect(screen.getByText(/classifies every use of a word by its meaning/)).toBeInTheDocument();
    expect(screen.getByText(/Reinier de Blois/)).toBeInTheDocument();
  });

  it("selects the domain's words when clicked", () => {
    const setSelected = renderWith();
    fireEvent.click(screen.getByText("Tools"));
    expect(setSelected).toHaveBeenCalledWith(words.slice(0, 2));
  });
});
