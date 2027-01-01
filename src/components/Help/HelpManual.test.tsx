import React from "react";
import { describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { HelpManual, HelpManualHost, openHelpManual, openManualPopup } from "./HelpManual";
import { ManualInfoButton, ManualInfoDialog } from "./ManualInfoDialog";
import { MANUAL, MANUAL_ICONS, findSection, searchManual, splitIconTokens, stripIconTokens } from "@/lib/help/manual";

const allTexts = () =>
  MANUAL.flatMap((part) => [
    part.intro,
    ...part.sections.flatMap((s) => [
      ...(s.intro ?? []),
      ...s.topics.flatMap((t) => [t.summary ?? "", ...(t.steps ?? []), t.result ?? "", ...(t.details ?? []), t.needs ?? ""]),
    ]),
  ]);

describe("manual content", () => {
  it("has its parts in order, one per Smart Tool after the overview", () => {
    expect(MANUAL.map((p) => p.title)).toEqual([
      "Box Display",
      "Toolbar",
      "Smart Tools",
      "Layers",
      "Smart Tool: Structure",
      "Smart Tool: Motif",
      "Smart Tool: Syntax",
      "Smart Tool: Sounds",
    ]);
  });

  it("uses unique section and topic ids", () => {
    const sections = MANUAL.flatMap((p) => p.sections.map((s) => s.id));
    const topics = MANUAL.flatMap((p) => p.sections.flatMap((s) => s.topics.map((t) => t.id)));
    expect(new Set(sections).size).toBe(sections.length);
    expect(new Set(topics).size).toBe(topics.length);
  });

  it("only uses known {{icon}} tokens", () => {
    const tokens = allTexts().flatMap((t) => [...t.matchAll(/\{\{([^}]*)\}\}/g)].map((m) => m[1]));
    expect(tokens.length).toBeGreaterThan(0);
    tokens.forEach((t) => expect(MANUAL_ICONS).toContain(t));
  });

  it("puts heading how-tos in the Strophe and Stanza pop-ups, not in Box Display", () => {
    const ids = (sectionId: string) => findSection(sectionId)!.section.topics.map((t) => t.id);
    expect(ids("strophe")).toContain("strophe-heading");
    expect(ids("stanza")).toContain("stanza-heading");
    const boxDisplay = MANUAL.find((p) => p.id === "box-display")!.sections.flatMap((s) => s.topics.map((t) => t.id));
    expect(boxDisplay).not.toContain("strophe-heading");
    expect(boxDisplay).not.toContain("stanza-heading");
  });

  it("has every section a pop-up opens", () => {
    ["color", "word-box", "line", "strophe", "stanza", "counter", "categories", "semantic-domains", "parts-of-speech", "verbal-stems", "read-aloud", "layers", "accents", "pausal", "verb-conjugations", "pgn"].forEach((id) =>
      expect(findSection(id), id).toBeDefined(),
    );
  });

  it("answers the structure questions step by step", () => {
    const line = findSection("line")!.section;
    expect(line.topics.map((t) => t.title)).toEqual([
      "How do I create a new line?",
      "How do I join a line to the line above?",
      "How do I join a line to the line below?",
      "Pro tip: you can also change lines by dragging a selection",
    ]);
    line.topics.forEach((t) => expect(t.steps?.length).toBeGreaterThan(0));
  });

  it("teaches the buttons first, and dragging as a pro tip after them", () => {
    ["line", "strophe", "stanza"].forEach((id) => {
      const { topics } = findSection(id)!.section;
      expect(topics.at(-1)).toMatchObject({ id: `${id}-drag`, title: expect.stringMatching(/^Pro tip/) });
      topics.slice(0, 3).forEach((t) => expect(t.button, t.id).toBeTruthy());
    });
    expect(searchManual("drag new line")[0].section.id).toBe("line");
  });

  it("splits and strips icon tokens", () => {
    expect(splitIconTokens("Click {{line-new}} New line.")).toEqual(["Click ", { icon: "line-new" }, " New line."]);
    expect(stripIconTokens("Click {{line-new}} New line.")).toBe("Click New line.");
  });

  it("searches every word of the query, best match first", () => {
    const results = searchManual("merge strophe");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].section.id).toBe("strophe");
    expect(searchManual("zzzz-not-there")).toEqual([]);
    expect(searchManual("   ")).toEqual([]);
  });
});

describe("HelpManual", () => {
  it("opens at Box Display and moves between sections", async () => {
    const user = userEvent.setup();
    render(<HelpManual open onClose={() => {}} />);
    const dialog = screen.getByRole("dialog", { name: "Sela Manual" });
    expect(within(dialog).getByRole("heading", { name: "The passage" })).toBeInTheDocument();

    const nav = within(dialog).getByRole("navigation", { name: "Manual contents" });
    await user.click(within(nav).getByRole("button", { name: "Stanza" }));
    expect(within(dialog).getByRole("heading", { name: "How do I create a new stanza?" })).toBeInTheDocument();
  });

  it("filters topics with the search box", async () => {
    const user = userEvent.setup();
    render(<HelpManual open onClose={() => {}} />);
    await user.type(screen.getByRole("searchbox"), "indent");
    expect(screen.getByRole("status")).toHaveTextContent(/result/);
    expect(screen.getByRole("heading", { name: "How do I indent a word?" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "How do I create a new stanza?" })).not.toBeInTheDocument();
  });

  it("draws icons inline in the steps", () => {
    render(<HelpManual open initialSectionId="line" onClose={() => {}} />);
    expect(document.querySelector('[data-manual-topic="line-new"] li [data-manual-icon="line-new"]')).not.toBeNull();
  });

  it("closes on Escape", async () => {
    const user = userEvent.setup();
    let closed = false;
    render(<HelpManual open onClose={() => { closed = true; }} />);
    await user.keyboard("{Escape}");
    expect(closed).toBe(true);
  });
});

describe("HelpManual minimized", () => {
  it("shrinks to a small, non-blocking window with the current page, and expands back", async () => {
    const user = userEvent.setup();
    render(<HelpManual open initialSectionId="line" onClose={() => {}} />);
    await user.click(screen.getByRole("button", { name: /Follow along in my study/ }));

    const mini = screen.getByRole("dialog", { name: "Line" });
    expect(mini).toHaveAttribute("aria-modal", "false");
    expect(mini).toHaveAttribute("data-minimized");
    // Just the page: no contents list or search box.
    expect(screen.queryByRole("navigation", { name: "Manual contents" })).not.toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(within(mini).getByText("How do I create a new line?")).toBeInTheDocument();

    // Escape belongs to the study while minimized.
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog", { name: "Line" })).toBeInTheDocument();

    await user.click(within(mini).getByRole("button", { name: /Full manual/ }));
    expect(screen.getByRole("navigation", { name: "Manual contents" })).toBeInTheDocument();
  });

  it("moves when its title bar is dragged", async () => {
    render(<HelpManual open initialSectionId="line" onClose={() => {}} />);
    await userEvent.setup().click(screen.getByRole("button", { name: /Follow along in my study/ }));
    const mini = screen.getByRole("dialog", { name: "Line" });
    const bar = within(mini).getByTitle("Drag to move");
    // jsdom has no PointerEvent, so send mouse events under the pointer names.
    const send = (target: EventTarget, type: string, x: number, y: number) =>
      act(() => {
        target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }));
      });
    send(bar, "pointerdown", 100, 100);
    send(window, "pointermove", 160, 220);
    send(window, "pointerup", 160, 220);
    // jsdom lays nothing out (the window starts at 0,0), so it moves by the drag: +60, +120.
    expect(mini.style.left).toBe("60px");
    expect(mini.style.top).toBe("120px");
  });
});

describe("ManualInfoDialog", () => {
  it("shows a section's how-to steps", () => {
    render(<ManualInfoDialog sectionId="strophe" onClose={() => {}} />);
    const dialog = screen.getByRole("dialog", { name: "Strophe" });
    expect(within(dialog).getByRole("heading", { name: "How do I create a new strophe?" })).toBeInTheDocument();
    // It is the manual's small window, so it doesn't block the study and can expand in place.
    expect(dialog).toHaveAttribute("aria-modal", "false");
    expect(dialog).toHaveAttribute("data-minimized");
    expect(dialog.style.transform).toBe("translate(-50%, -50%)");
  });

  it("expands into the full manual on the same section", async () => {
    const user = userEvent.setup();
    render(<ManualInfoDialog sectionId="accents" onClose={() => {}} />);
    const dialog = screen.getByRole("dialog", { name: "Accents in Poetry" });
    await user.click(within(dialog).getByRole("button", { name: /Full manual/ }));
    expect(screen.getByRole("navigation", { name: "Manual contents" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Accents in Poetry" })).toBeInTheDocument();
  });

  it("closes on Escape while focus is in it", () => {
    const onClose = vi.fn();
    render(<ManualInfoDialog sectionId="strophe" onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "Strophe" });
    act(() => dialog.focus());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});

describe("ⓘ pop-ups on a page with a HelpManualHost", () => {
  it("stay open when the panel that opened them goes away (e.g. switching tabs)", async () => {
    const user = userEvent.setup();
    const Page = ({ showPanel }: { showPanel: boolean }) => (
      <>
        <HelpManualHost />
        {showPanel && <ManualInfoButton sectionId="accents" label="About accents" />}
      </>
    );
    const { rerender } = render(<Page showPanel />);
    await user.click(screen.getByRole("button", { name: "About accents" }));
    expect(screen.getByRole("dialog", { name: "Accents in Poetry" })).toHaveAttribute("data-minimized");

    rerender(<Page showPanel={false} />);
    expect(screen.getByRole("dialog", { name: "Accents in Poetry" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close manual" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("opening from an info button", () => {
  it("never shows the full manual first, even if that was open last", () => {
    render(<HelpManualHost />);
    act(() => openHelpManual());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.querySelector("[data-help-manual]")).toBeNull();

    // Its size as it goes on the page: the same element may shrink afterwards.
    const drawnSmall: boolean[] = [];
    const append = document.body.appendChild.bind(document.body);
    const spy = vi.spyOn(document.body, "appendChild").mockImplementation((node) => {
      if (node instanceof HTMLElement && node.matches("[data-help-manual]")) drawnSmall.push(node.hasAttribute("data-minimized"));
      return append(node);
    });
    act(() => openManualPopup("strophe"));
    spy.mockRestore();
    expect(drawnSmall).toEqual([true]);
  });
});
