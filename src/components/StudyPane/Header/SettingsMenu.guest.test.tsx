import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({ isLoaded: true, isSignedIn: false, user: null }),
  useClerk: () => ({ openUserProfile: vi.fn(), signOut: vi.fn() }),
}));

import SettingsMenu from "./SettingsMenu";

describe("SettingsMenu in a guest study", () => {
  it("replaces the avatar with a not-saved button that explains and offers sign-in", async () => {
    render(<SettingsMenu isGuest />);
    expect(screen.queryByRole("button", { name: "Account and settings" })).toBeNull();
    const button = screen.getByRole("button", { name: /Guest study, not saved/ });
    expect(button).toHaveTextContent("Guest · Not saved");

    await userEvent.click(button);
    expect(screen.getByText(/Nothing in this study is saved/)).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Sign up" })).toHaveAttribute("href", "/sign-up");
    expect(screen.getByRole("menuitem", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
    expect(screen.getByRole("menuitem", { name: /Hebrew font/ })).toBeInTheDocument();
  });

  it("keeps the avatar everywhere else", () => {
    render(<SettingsMenu />);
    expect(screen.getByRole("button", { name: "Account and settings" })).toBeInTheDocument();
  });
});
