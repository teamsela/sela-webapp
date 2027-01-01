import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { withControlChips } from "./controlChips";

const chips = (text: string) => {
  const { container } = render(<p>{withControlChips(text)}</p>);
  return {
    names: Array.from(container.querySelectorAll("span.inline-flex")).map((el) => el.textContent),
    text: container.textContent,
    icons: container.querySelectorAll("span.inline-flex svg").length,
  };
};

describe("control names drawn as the controls", () => {
  it("draws toolbar buttons with their icons, keeping the words", () => {
    const r = chips("Click New strophe. Merge with previous line joins it.");
    expect(r.names).toEqual(["New strophe", "Merge with previous line"]);
    expect(r.icons).toBe(2);
    expect(r.text).toBe("Click New strophe. Merge with previous line joins it.");
  });

  it("draws tabs as pills", () => {
    expect(chips("Click Motif.")).toMatchObject({ names: ["Motif"], icons: 0 });
  });

  it("draws the panel's buttons", () => {
    expect(chips("Click Smart Highlight.").names).toEqual(["Smart Highlight"]);
    expect(chips("Try the Smart Highlighter. Smart Highlight replaces the colors.").names).toEqual([]);
    expect(chips("Click Fill color and pick a color.").names).toEqual(["Fill color"]);
  });

  it("draws the strophe selector and the heading button with their icons", () => {
    expect(chips("Select strophe 2: click its strophe selector")).toMatchObject({ names: ["strophe selector"], icons: 1 });
    expect(chips("Click the heading button on strophe 1")).toMatchObject({ names: ["Heading"], icons: 1 });
  });

  it("draws Clear Highlight as the plain button it becomes, Smart Highlight as the blue one", () => {
    const { container } = render(<p>{withControlChips("Click Smart Highlight. Undo it: click Clear Highlight")}</p>);
    const [smart, clear] = Array.from(container.querySelectorAll("span.inline-flex"));
    expect(smart.className).toContain("bg-primary");
    expect(clear.textContent).toBe("Clear Highlight");
    expect(clear.className).toContain("bg-white");
    expect(clear.className).toContain("text-slate-500");
  });

  it("bolds **marked** words", () => {
    const { container } = render(<p>{withControlChips("the Hebrew **word count** and **word order** are kept")}</p>);
    expect(Array.from(container.querySelectorAll("strong")).map((b) => b.textContent)).toEqual(["word count", "word order"]);
    expect(container.textContent).not.toContain("*");
  });

  it("bolds and underlines Double-click", () => {
    const { container } = render(<p>{withControlChips("Double-click “not” in verse 1")}</p>);
    const strong = container.querySelector("strong");
    expect(strong?.textContent).toBe("Double-click");
    expect(strong?.className).toContain("underline");
  });

  it("draws double-click in the app's blue, with a brief pulse when marked !!…!!", () => {
    const normal = render(<p>{withControlChips("Select every “not”: double-click it")}</p>);
    const plain = normal.container.querySelector("strong");
    expect(plain?.className).toContain("text-primary");
    expect(plain?.className).not.toContain("tour-gesture-pulse");
    const wrong = render(<p>{withControlChips("Select every “not”: !!double-click!! it")}</p>);
    const strong = wrong.container.querySelector("strong");
    expect(strong?.textContent).toBe("double-click");
    expect(strong?.className).toContain("text-primary");
    expect(strong?.className).toContain("tour-gesture-pulse");
    expect(wrong.container.textContent).not.toContain("!");
  });

  it("bolds and underlines __the thing to click__", () => {
    const { container } = render(<p>{withControlChips("Click the “__Default__” layer to switch back")}</p>);
    const strong = container.querySelector("strong");
    expect(strong?.textContent).toBe("Default");
    expect(strong?.className).toContain("underline");
    expect(container.textContent).toBe("Click the “Default” layer to switch back");
  });

  it("leaves ordinary words alone", () => {
    expect(chips("Word boxes can be toggled. A strophe is a group of lines. Each word has a gloss.").names).toEqual([]);
    expect(chips("Open Word Information to see that data.").names).toEqual(["Word Information"]);
  });

  it("draws the language letters only where they name the buttons", () => {
    expect(chips("Click א to show the Hebrew. Click אA for both.").names).toEqual(["א", "אA"]);
    expect(chips("in Hebrew (א), in both (אA) or in English (A)").names).toEqual(["א", "אA", "A"]);
    expect(chips("A line is one row.").names).toEqual([]);
  });
});
