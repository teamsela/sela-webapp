import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./IdenticalWord", () => ({ default: () => <div>root chips</div> }));
vi.mock("./Category", () => ({ default: () => <div>categories</div> }));

import Motif from "./index";

describe("Motif tool: Repeated Roots", () => {
  it("titles the section Repeated Roots", () => {
    render(<Motif />);
    expect(screen.getByText("Repeated Roots")).toBeInTheDocument();
    expect(screen.queryByText("Identical Words")).not.toBeInTheDocument();
  });

  it("opens the info popup from the info icon without collapsing the section, and closes it", () => {
    render(<Motif />);
    fireEvent.click(screen.getByLabelText("About repeated roots"));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("How to use");
    expect(dialog).toHaveTextContent("double-click any word");
    expect(dialog).toHaveTextContent("Reading a root label");
    expect(dialog).toHaveTextContent("Smart Highlight");
    expect(dialog).toHaveTextContent("Proper names of people and places are matched only with the same name");
    expect(screen.getByText("root chips")).toBeInTheDocument(); // section stayed open

    fireEvent.click(screen.getByLabelText("Close manual"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps the grouping decisions behind an Additional notes toggle that expands in place", () => {
    render(<Motif />);
    fireEvent.click(screen.getByLabelText("About repeated roots"));
    const toggle = screen.getByRole("button", { name: "Additional notes" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(/match only the same name/)).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("dialog")).toHaveTextContent("match only the same name");
    expect(screen.getByRole("dialog")).toHaveTextContent("Grouped by meaning");
    expect(screen.getByRole("dialog")).toHaveTextContent("a label should help you see a real repetition");
    fireEvent.click(toggle);
    expect(screen.queryByText(/match only the same name/)).not.toBeInTheDocument();
  });

  it("closes the info popup with Escape", () => {
    render(<Motif />);
    fireEvent.click(screen.getByLabelText("About repeated roots"));
    act(() => screen.getByRole("dialog").focus());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
