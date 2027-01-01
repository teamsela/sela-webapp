// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { ScrollRow } from "./ScrollRow";

const sizes = (row: number, screenWidth: number) => {
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(row);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(screenWidth);
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ScrollRow", () => {
  it("is a plain row when everything fits", () => {
    sizes(400, 400);
    render(<ScrollRow><button>Tool</button></ScrollRow>);
    expect(screen.queryByLabelText("Show more tools")).toBeNull();
    expect(screen.queryByLabelText("Show earlier tools")).toBeNull();
  });

  it("shows an arrow only at an end that has more", () => {
    sizes(900, 400);
    render(<ScrollRow><button>Tool</button></ScrollRow>);
    expect(screen.queryByLabelText("Show more tools")).not.toBeNull();
    expect(screen.queryByLabelText("Show earlier tools")).toBeNull();

    const scroller = screen.getByText("Tool").parentElement!.parentElement!;
    scroller.scrollLeft = 500;
    fireEvent.scroll(scroller);
    expect(screen.queryByLabelText("Show more tools")).toBeNull();
    expect(screen.queryByLabelText("Show earlier tools")).not.toBeNull();
  });
});
