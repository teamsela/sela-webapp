import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TutorialDetail, TutorialList } from "./TutorialsLibrary";

const psalm1 = { id: "rec_abc", name: "Psalm 1 tutorial", book: "psalms", passage: "1" };

describe("Tutorials page", () => {
  it("lists each tutorial as a card that opens its own view", () => {
    render(<TutorialList tutorials={[psalm1]} />);
    const card = screen.getByRole("link", { name: /Orienting to the Interface/ });
    expect(card.getAttribute("href")).toBe("/dashboard/tutorials?t=rec_abc");
    expect(card.textContent).toContain("Psalm 1");
    expect(card.textContent).toContain("About 15 minutes");
  });

  it("says when there are none", () => {
    render(<TutorialList tutorials={[]} />);
    expect(screen.getByText("No tutorials yet.")).toBeTruthy();
  });

  it("shows a tutorial's description, time, what it covers, and Start", () => {
    render(<TutorialDetail tutorial={psalm1} />);
    expect(screen.getByRole("heading", { name: "Orienting to the Interface" })).toBeTruthy();
    expect(screen.getByText("About 15 minutes")).toBeTruthy();
    expect(screen.getByText(/hands-on introduction to Sela’s workspace/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "What you’ll learn" })).toBeTruthy();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent?.split(":")[0])).toEqual([
      "Word boxes", "Structure", "Headings", "Color tools", "Smart tools", "Word data", "Layers",
    ]);
    expect(screen.getByRole("link", { name: "Start tutorial" }).getAttribute("href")).toBe("/study/abc/view");
    expect(screen.getByRole("link", { name: "All tutorials" }).getAttribute("href")).toBe("/dashboard/tutorials");
  });
});
