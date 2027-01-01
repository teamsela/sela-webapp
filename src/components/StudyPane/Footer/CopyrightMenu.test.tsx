// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { CopyrightMenu } from "./CopyrightMenu";

afterEach(cleanup);

const menuButton = () => screen.getByRole("button", { name: "Copyright information" });

describe("CopyrightMenu", () => {
  it("lists every source once opened, and closes on Escape", () => {
    render(<CopyrightMenu />);
    expect(menuButton().getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(menuButton());
    expect(menuButton().getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menuButton().getAttribute("aria-expanded")).toBe("false");
  });

  it("opens a source's notice and closes the list, leaving the notice up", () => {
    render(<CopyrightMenu />);
    fireEvent.click(menuButton());
    fireEvent.click(screen.getByRole("button", { name: "English Standard Version (ESV)" }));
    expect(menuButton().getAttribute("aria-expanded")).toBe("false");
    const notice = screen.getByRole("dialog");
    expect(notice.textContent).toContain("Crossway");
    fireEvent.mouseDown(notice);
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });
});
