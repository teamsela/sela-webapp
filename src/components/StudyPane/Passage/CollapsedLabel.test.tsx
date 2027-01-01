import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CollapsedColumnLabel, CollapsedLabel } from "./CollapsedLabel";

describe("CollapsedLabel", () => {
  it("puts the heading first and the verses at the end, the other way round in Hebrew", () => {
    const { rerender } = render(<CollapsedLabel verses="10-12" heading="Clean heart" color="#000" />);
    const label = screen.getByText("10-12").parentElement!;
    expect(label).toHaveAttribute("dir", "ltr");
    expect(label).toHaveTextContent(/^Clean heart10-12$/);
    rerender(<CollapsedLabel verses="10-12" heading="Clean heart" color="#000" rtl />);
    expect(label).toHaveAttribute("dir", "rtl");
  });

  it("makes only the heading a button, not the verses", () => {
    render(<CollapsedLabel verses="10-12" heading="Clean heart" color="#000" edit={{ onClick: () => {}, placeholder: "Add heading..." }} />);
    expect(screen.getByRole("button", { name: "Clean heart" })).not.toContainElement(screen.getByText("10-12"));
  });

  it("names the verses without a heading, also in a narrow column", () => {
    render(<CollapsedLabel verses="4" color="#000" />);
    expect(screen.getByText("4")).toBeInTheDocument();
    render(<CollapsedColumnLabel verses="10-17" color="#000" level="row" />);
    expect(screen.getByText(/10-.*17/)).toBeInTheDocument();
  });
});
