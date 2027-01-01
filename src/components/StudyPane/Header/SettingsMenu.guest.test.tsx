import React from "react";
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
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
    expect(screen.getByText("Sign in to save the study")).toBeInTheDocument();
    expect(screen.getByText(/will be saved to your account/)).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Sign up" })).toHaveAttribute("href", "/sign-up?redirect_url=%2Fguest%2Fsave");
    expect(screen.getByRole("menuitem", { name: "Sign in" })).toHaveAttribute("href", "/sign-in?redirect_url=%2Fguest%2Fsave");
    expect(screen.getByRole("menuitem", { name: /Hebrew font/ })).toBeInTheDocument();
  });

  it("keeps the work on the way to sign-up, and stays put if it can't and the guest says no", async () => {
    const onGuestAuth = vi.fn(() => false);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<SettingsMenu isGuest onGuestAuth={onGuestAuth} />);
    await userEvent.click(screen.getByRole("button", { name: /Guest study, not saved/ }));
    const link = screen.getByRole("menuitem", { name: "Sign up" });

    expect(fireEvent.click(link)).toBe(false); // navigation cancelled
    expect(onGuestAuth).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("says the sample study is never saved and offers an account for one's own", async () => {
    render(<SettingsMenu isSample />);
    expect(screen.queryByRole("button", { name: "Account and settings" })).toBeNull();
    const button = screen.getByRole("button", { name: /Sample study, not saved/ });
    expect(button).toHaveTextContent("Sample · Not saved");

    await userEvent.click(button);
    expect(screen.getByText("Sign in to create your own study")).toBeInTheDocument();
    expect(screen.getByText(/changes you make here are not saved/)).toBeInTheDocument();
    // Nothing is taken along, so these don't return to /guest/save.
    expect(screen.getByRole("menuitem", { name: "Sign up" })).toHaveAttribute("href", "/sign-up");
    expect(screen.getByRole("menuitem", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  });

  it("keeps the avatar everywhere else", () => {
    render(<SettingsMenu />);
    expect(screen.getByRole("button", { name: "Account and settings" })).toBeInTheDocument();
  });
});
