import { describe, it, expect } from "vitest";
import type { ColorData, StudyMetadata } from "@/lib/data";
import { clearAllFormattingState, hasAnyColorFormatting } from "./formatting";

const meta = (words: StudyMetadata["words"]): StudyMetadata => ({ words } as StudyMetadata);
const noMap = () => new Map<number, ColorData>();

describe("hasAnyColorFormatting", () => {
  it("is false for a study with no colours", () => {
    expect(hasAnyColorFormatting(meta({}), noMap())).toBe(false);
    expect(hasAnyColorFormatting(meta({ 1: { stropheMd: { expanded: true } } }), noMap())).toBe(false);
    expect(hasAnyColorFormatting(meta({ 1: { color: {}, stropheMd: { color: {} } } }), noMap())).toBe(false);
  });

  it("counts a strophe border on its own", () => {
    expect(hasAnyColorFormatting(meta({ 1: { stropheMd: { color: { border: "#E0001B" } } } }), noMap())).toBe(true);
  });

  it("counts a strophe fill on its own", () => {
    expect(hasAnyColorFormatting(meta({ 1: { stropheMd: { color: { fill: "#FFF176" } } } }), noMap())).toBe(true);
  });

  it("counts word colours and highlights in the colour map", () => {
    expect(hasAnyColorFormatting(meta({ 1: { color: { fill: "#FFF176" } } }), noMap())).toBe(true);
    expect(hasAnyColorFormatting(meta({}), new Map([[1, { fill: "#FFF176" }]]))).toBe(true);
  });
});

describe("clearAllFormattingState", () => {
  it("clears strophe-only fills and borders and keeps other strophe data", () => {
    const m = meta({
      1: { stropheMd: { color: { border: "#E0001B" }, expanded: false } },
      9: { stropheMd: { color: { fill: "#FFF176" } } },
    });
    expect(clearAllFormattingState(m, noMap())).toBe(true);
    expect(m.words[1]?.stropheMd).toEqual({ expanded: false });
    expect(m.words[9]?.stropheMd).toBeUndefined();
    expect(hasAnyColorFormatting(m, noMap())).toBe(false);
  });
});
