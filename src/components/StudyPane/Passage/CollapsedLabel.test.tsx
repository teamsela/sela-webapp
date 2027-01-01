import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CollapsedColumnLabel, CollapsedLabel } from "./CollapsedLabel";

describe("CollapsedLabel", () => {
  it("puts the verses before the heading in reading order: on the left, or on the right in Hebrew", () => {
    const { rerender } = render(<CollapsedLabel verses="10-12" heading="Clean heart" color="#000" />);
    const label = screen.getByText("10-12").parentElement!;
    expect(label).toHaveAttribute("dir", "ltr");
    expect(label).toHaveTextContent(/^10-12Clean heart$/);
    rerender(<CollapsedLabel verses="10-12" heading="Clean heart" color="#000" rtl />);
    expect(label).toHaveAttribute("dir", "rtl");
  });

  it("keeps room for the widest numbers of the group", () => {
    render(<CollapsedLabel verses="5" alignWith={["1-3", "5", "10-12"]} heading="Table" color="#000" />);
    expect(screen.getByText("5")).toHaveAttribute("data-room", "1-3\n5\n10-12");
  });

  it("names the verses without a heading, also in a narrow column", () => {
    render(<CollapsedLabel verses="4" color="#000" />);
    expect(screen.getByText("4")).toBeInTheDocument();
    render(<CollapsedColumnLabel verses="10-17" boxed={false} color="#000" />);
    expect(screen.getByText(/10-.*17/)).toBeInTheDocument();
  });
});
