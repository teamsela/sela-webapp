import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useClearStrayTextSelection } from "./useClearStrayTextSelection";

const Page = () => {
  useClearStrayTextSelection();
  return (
    <>
      <h2>Repeated Roots</h2>
      <div data-testid="passage" onMouseDown={(e) => e.preventDefault()}>words</div>
      <div contentEditable="true" suppressContentEditableWarning data-testid="note">my note</div>
    </>
  );
};
const highlight = (element: Element) => {
  window.getSelection()!.selectAllChildren(element);
  expect(window.getSelection()!.isCollapsed).toBe(false);
};

describe("highlighted interface text", () => {
  it("is dropped by a click, even on the passage", () => {
    render(<Page />);
    highlight(screen.getByText("Repeated Roots"));
    fireEvent.mouseDown(screen.getByTestId("passage"), { button: 2 });
    expect(window.getSelection()!.isCollapsed).toBe(false);
    fireEvent.mouseDown(screen.getByTestId("passage"));
    expect(window.getSelection()!.toString()).toBe("");
  });

  it("leaves text selected in a note for the toolbar to act on", () => {
    render(<Page />);
    highlight(screen.getByTestId("note"));
    fireEvent.mouseDown(screen.getByText("Repeated Roots"));
    expect(window.getSelection()!.isCollapsed).toBe(false);
  });
});
