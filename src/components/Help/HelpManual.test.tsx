import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { HelpManual } from "./HelpManual";
import { ManualInfoDialog } from "./ManualInfoDialog";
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
  it("has the three parts in order: Box Display, Toolbar, Smart Tools", () => {
    expect(MANUAL.map((p) => p.title)).toEqual(["Box Display", "Toolbar", "Smart Tools"]);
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

  it("has every section a pop-up opens", () => {
    ["color", "word-box", "line", "strophe", "stanza", "counter", "categories", "parts-of-speech", "verbal-stems", "read-aloud", "layers", "accents", "pausal", "verb-conjugations", "pgn"].forEach((id) =>
      expect(findSection(id), id).toBeDefined(),
    );
  });

  it("answers the structure questions step by step", () => {
    const line = findSection("line")!.section;
    expect(line.topics.map((t) => t.title)).toEqual([
      "How do I create a new line?",
      "How do I join a line to the line above?",
      "How do I join a line to the line below?",
    ]);
    line.topics.forEach((t) => expect(t.steps?.length).toBeGreaterThan(0));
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

describe("ManualInfoDialog", () => {
  it("shows a section's how-to steps", () => {
    render(<ManualInfoDialog sectionId="strophe" titleId="t" onClose={() => {}} />);
    const dialog = screen.getByRole("dialog", { name: "Strophe" });
    expect(within(dialog).getByRole("heading", { name: "How do I create a new strophe?" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /Open the full manual/ })).toBeInTheDocument();
  });
});
