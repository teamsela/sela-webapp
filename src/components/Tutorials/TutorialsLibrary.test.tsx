import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TutorialsLibrary } from "./TutorialsLibrary";

const psalm1 = { id: "rec_abc", name: "Psalm 1 tutorial", book: "psalms", passage: "1" };
const other = { id: "rec_def", name: "Another", book: "psalms", passage: "2" };

describe("Tutorials page", () => {
  it("opens the first tutorial by default: description, time, what it covers in order, and Start", () => {
    render(<TutorialsLibrary tutorials={[psalm1]} />);
    const open = screen.getByRole("article", { name: "Orienting to the Interface" });
    // (Twice: in the header on wider screens, under it on phones.)
    expect(within(open).getAllByText("About 10 minutes").length).toBeGreaterThan(0);
    expect(within(open).getByText(/hands-on introduction to Sela’s workspace/)).toBeTruthy();
    expect(within(open).getByRole("heading", { name: "What you’ll learn" })).toBeTruthy();
    expect(within(open).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "What word boxes are",
      "How to view the Hebrew or a translation alongside",
      "How to divide a poem into strophes",
      "How to group strophes into stanzas",
      "How to color repeated words",
      "What the smart tools do",
      "What layers are for",
    ]);
    expect(within(open).getByRole("link", { name: "Start tutorial" }).getAttribute("href")).toBe("/study/abc/view");
  });

  it("keeps the others closed; a closed card opens its tutorial", () => {
    render(<TutorialsLibrary tutorials={[psalm1, other]} openId="rec_def" />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    const closed = screen.getByRole("link", { name: /Orienting to the Interface/ });
    expect(closed.getAttribute("href")).toBe("/dashboard/tutorials?t=rec_abc");
    expect(closed.textContent).toContain("About 10 minutes");
  });

  it("says when there are none", () => {
    render(<TutorialsLibrary tutorials={[]} />);
    expect(screen.getByText("No tutorials yet.")).toBeTruthy();
  });
});
