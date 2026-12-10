import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const update = vi.fn();
let currentUser: any;
const DAY = 24 * 60 * 60 * 1000;
const makeUser = (createdAt: Date, unsafeMetadata: Record<string, unknown> = {}) => ({
  id: "user_1",
  createdAt,
  unsafeMetadata,
  update,
});

vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({ isLoaded: true, isSignedIn: true, user: currentUser }),
}));
vi.mock("@/lib/actions", () => ({
  fetchTutorialStudies: async () => [{ id: "rec_ps1", name: "Psalm 1 tutorial", book: "psalms", passage: "1" }],
}));

import {
  OrientationWelcome,
  WELCOME_METADATA_KEY,
  WELCOME_PREVIEW_EVENT,
  WELCOME_STORAGE_KEY,
  shouldWelcome,
} from "./OrientationWelcome";
import { SecretTap } from "./SecretTap";

describe("shouldWelcome", () => {
  it("welcomes anyone who hasn't seen it, new account or not", () => {
    expect(shouldWelcome({ metadata: {}, seenHere: false })).toBe(true);
    expect(shouldWelcome({ metadata: { vocalization: "niqqud" }, seenHere: false })).toBe(true);
  });
  it("only once: not after it was seen on the account or in this browser", () => {
    expect(shouldWelcome({ metadata: { [WELCOME_METADATA_KEY]: "x" }, seenHere: false })).toBe(false);
    expect(shouldWelcome({ metadata: {}, seenHere: true })).toBe(false);
  });
});

describe("OrientationWelcome", () => {
  beforeEach(() => {
    window.localStorage.clear();
    update.mockReset();
    update.mockResolvedValue(undefined);
  });

  it("invites a new account to the Orientation, and Start goes to it", async () => {
    currentUser = makeUser(new Date(Date.now() - DAY));
    render(<OrientationWelcome />);
    expect(screen.getByRole("dialog", { name: "Start with the Orientation" })).toBeTruthy();
    const start = screen.getByRole("link", { name: /Start orientation/ });
    await waitFor(() => expect(start.getAttribute("href")).toBe("/study/ps1/view"));
    expect(screen.queryByText(/Preview/)).toBeNull();
  });

  it("Maybe later closes it and remembers, keeping what else the account saved", () => {
    currentUser = makeUser(new Date(Date.now() - DAY), { vocalization: "niqqud" });
    render(<OrientationWelcome />);
    fireEvent.click(screen.getByRole("button", { name: "Maybe later" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.localStorage.getItem(WELCOME_STORAGE_KEY)).toBeTruthy();
    expect(update).toHaveBeenCalledWith({
      unsafeMetadata: { vocalization: "niqqud", [WELCOME_METADATA_KEY]: expect.any(String) },
    });
  });

  it("Escape counts as seen too", () => {
    currentUser = makeUser(new Date(Date.now() - DAY));
    render(<OrientationWelcome />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("welcomes an existing account too, once", () => {
    currentUser = makeUser(new Date(Date.now() - 400 * DAY));
    const a = render(<OrientationWelcome />);
    expect(screen.getByRole("dialog", { name: "Start with the Orientation" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Maybe later" }));
    a.unmount();
    // Next visit: seen (in this browser, and on the account).
    render(<OrientationWelcome />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says nothing to an account that has seen it, on another device", () => {
    currentUser = makeUser(new Date(Date.now() - DAY), { [WELCOME_METADATA_KEY]: "2026-12-01" });
    render(<OrientationWelcome />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a preview shows it to anyone, marked as a preview, and saves nothing", () => {
    currentUser = makeUser(new Date(Date.now() - 60 * DAY), { [WELCOME_METADATA_KEY]: "2026-12-01" });
    render(<OrientationWelcome />);
    act(() => {
      window.dispatchEvent(new Event(WELCOME_PREVIEW_EVENT));
    });
    expect(screen.getByRole("dialog", { name: "Start with the Orientation" })).toBeTruthy();
    expect(screen.getByText(/Preview: every user sees this once/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(update).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(WELCOME_STORAGE_KEY)).toBeNull();
  });
});

describe("SecretTap", () => {
  const setup = () => {
    currentUser = makeUser(new Date(Date.now() - 60 * DAY), { [WELCOME_METADATA_KEY]: "2026-12-01" });
    render(
      <>
        <SecretTap>
          <h2>Tutorials</h2>
          <a href="#x">Dashboard</a>
        </SecretTap>
        <OrientationWelcome />
      </>,
    );
    return screen.getByRole("heading", { name: "Tutorials" });
  };

  it("seven clicks on the heading preview the welcome; six don't", () => {
    const heading = setup();
    for (let i = 0; i < 6; i++) fireEvent.click(heading);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(heading);
    expect(screen.getByRole("dialog", { name: "Start with the Orientation" })).toBeTruthy();
  });

  it("clicks elsewhere don't count", () => {
    setup();
    for (let i = 0; i < 7; i++) fireEvent.click(screen.getByText("Dashboard"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
