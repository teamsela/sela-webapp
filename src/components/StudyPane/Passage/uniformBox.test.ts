import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uniformBoxSize, uniformFontSize } from "./uniformBox";

describe("uniform word boxes", () => {
  beforeEach(() => {
    // Every letter is half as wide as the font is tall.
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => ({
      font: "",
      measureText(text: string) { return { width: (text.length * parseFloat(this.font)) / 2 }; },
    })) as any);
  });
  afterEach(() => vi.restoreAllMocks());

  it("are one line tall in Hebrew alone, and as tall as the English beside it", () => {
    expect(uniformBoxSize("hebrew", false).height).toBeLessThan(uniformBoxSize("gloss", false).height);
    expect(uniformBoxSize("hebrew", true).height).toBe(uniformBoxSize("gloss", true).height);
  });

  it("keep the text at full size while it fits on two lines, then shrink it", () => {
    expect(uniformFontSize("not", "gloss", null)).toBe("text-base");
    expect(uniformFontSize("the nearest", "gloss", null)).toBe("text-base");
    expect(uniformFontSize("righteousness", "gloss", null)).toBe("text-xs");
  });

  it("use a third line rather than very small text for a long phrase", () => {
    expect(uniformFontSize("and you shall regard him as holy", "gloss", null)).toBe("text-2xs");
  });

  it("leave room for the verse number", () => {
    expect(uniformFontSize("tenletters", "gloss", null)).toBe("text-base");
    expect(uniformFontSize("tenletters", "gloss", 1)).toBe("text-sm");
    expect(uniformFontSize("tenletters", "gloss", 176)).toBe("text-xs");
  });

  it("keep Hebrew on one line", () => {
    expect(uniformFontSize("אבגדהו", "hebrew", null)).toBe("text-base");
    expect(uniformFontSize("אבגד אבגד אבג", "hebrew", null)).toBe("text-2xs");
  });
});
