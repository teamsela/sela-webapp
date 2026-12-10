import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { withControlChips } from "./controlChips";

const chips = (text: string, layout: "phone" | "tablet" | "desktop" = "desktop") => {
  const { container } = render(<p>{withControlChips(text, layout)}</p>);
  return {
    names: Array.from(container.querySelectorAll("span.inline-flex")).map((el) => el.textContent),
    text: container.textContent,
    icons: container.querySelectorAll("span.inline-flex svg").length,
  };
};

describe("control names drawn as the controls", () => {
  it("draws toolbar buttons with their icons, keeping the words", () => {
    const r = chips("In the bar at the bottom, open Strophe. Then tap New strophe. Merge with previous line joins it.", "phone");
    expect(r.names).toEqual(["Strophe", "New strophe", "Merge with previous line"]);
    expect(r.icons).toBe(3);
    expect(r.text).toBe("In the bar at the bottom, open Strophe. Then tap New strophe. Merge with previous line joins it.");
  });

  it("draws tabs as the bar's icons on phones and as pills elsewhere", () => {
    expect(chips("Tap Motif.", "phone")).toMatchObject({ names: ["Motif"], icons: 1 });
    expect(chips("Click Motif.", "desktop")).toMatchObject({ names: ["Motif"], icons: 0 });
  });

  it("draws the selection bar's and panel's buttons", () => {
    expect(chips("Tap Select repeats, then Done to close the colors.", "phone").names).toEqual(["Select repeats", "Done"]);
    expect(chips("Click Smart Highlight.").names).toEqual(["Smart Highlight"]);
    expect(chips("Try the Smart Highlighter. Smart Highlight replaces the colors.").names).toEqual([]);
    expect(chips("Click Fill color and pick a color.").names).toEqual(["Fill color"]);
  });

  it("draws the strophe selector and the note button with their icons", () => {
    expect(chips("Select strophe 2: click its strophe selector")).toMatchObject({ names: ["strophe selector"], icons: 1 });
    expect(chips("Open the note: click the note button")).toMatchObject({ names: ["Note"], icons: 1 });
  });

  it("draws Clear Highlight as the plain button it becomes, Smart Highlight as the blue one", () => {
    const { container } = render(<p>{withControlChips("Click Smart Highlight. Undo it: click Clear Highlight", "desktop")}</p>);
    const [smart, clear] = Array.from(container.querySelectorAll("span.inline-flex"));
    expect(smart.className).toContain("bg-primary");
    expect(clear.textContent).toBe("Clear Highlight");
    expect(clear.className).toContain("bg-white");
    expect(clear.className).toContain("text-slate-500");
  });

  it("bolds **marked** words", () => {
    const { container } = render(<p>{withControlChips("the Hebrew **word count** and **word order** are kept", "desktop")}</p>);
    expect(Array.from(container.querySelectorAll("strong")).map((b) => b.textContent)).toEqual(["word count", "word order"]);
    expect(container.textContent).not.toContain("*");
  });

  it("bolds and underlines Double-click, and Double-tap on touch", () => {
    for (const [text, layout] of [["Double-click “not” in verse 1", "desktop"], ["Double-tap “not” in verse 1", "tablet"]] as const) {
      const { container } = render(<p>{withControlChips(text, layout)}</p>);
      const strong = container.querySelector("strong");
      expect(strong?.textContent).toBe(text.split(" ")[0]);
      expect(strong?.className).toContain("underline");
    }
  });

  it("draws double-click in the app's blue, with a brief pulse when marked !!…!!", () => {
    const normal = render(<p>{withControlChips("Select every “not”: double-click it", "desktop")}</p>);
    const plain = normal.container.querySelector("strong");
    expect(plain?.className).toContain("text-primary");
    expect(plain?.className).not.toContain("tour-gesture-pulse");
    const wrong = render(<p>{withControlChips("Select every “not”: !!double-click!! it", "desktop")}</p>);
    const strong = wrong.container.querySelector("strong");
    expect(strong?.textContent).toBe("double-click");
    expect(strong?.className).toContain("text-primary");
    expect(strong?.className).toContain("tour-gesture-pulse");
    expect(wrong.container.textContent).not.toContain("!");
  });

  it("bolds and underlines __the thing to click__", () => {
    const { container } = render(<p>{withControlChips("Click the “__Default__” layer to switch back", "desktop")}</p>);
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
    expect(chips("Click א to show the Hebrew. Click Aא for both.").names).toEqual(["א", "Aא"]);
    expect(chips("A line is one row.").names).toEqual([]);
  });
});
