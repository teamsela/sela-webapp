import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PassageTip } from "./PassageTip";

describe("PassageTip", () => {
  it("gives a passage button its own hover tooltip, drawn like the toolbar's", () => {
    render(
      <>
        <PassageTip text="Select strophe"><button aria-label="Select strophe" /></PassageTip>
        <PassageTip text="Collapse strophe"><button aria-label="Collapse strophe" /></PassageTip>
      </>,
    );
    const tip = screen.getByText("Select strophe").closest("[data-tooltip]")!;
    expect(tip.className).toContain("group-hover:opacity-100");
    // Each button is its own hover group, so only the hovered one shows its tip.
    expect(screen.getByRole("button", { name: "Select strophe" }).parentElement).not.toBe(
      screen.getByRole("button", { name: "Collapse strophe" }).parentElement,
    );
    expect(screen.getByRole("button", { name: "Select strophe" }).parentElement?.className).toContain("group");
  });
});
