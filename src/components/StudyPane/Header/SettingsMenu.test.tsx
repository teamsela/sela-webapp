import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Clerk: a signed-in user whose saved metadata says "full", with an update()
// that resolves and hands back a new user object (as Clerk does).
const update = vi.fn();
let currentUser: any;
const makeUser = (unsafeMetadata: Record<string, unknown>) => ({
  id: "user_1",
  fullName: "Test User",
  username: null,
  imageUrl: "",
  primaryEmailAddress: { emailAddress: "test@example.com" },
  unsafeMetadata,
  update,
});

vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({ isLoaded: true, isSignedIn: true, user: currentUser }),
  useClerk: () => ({ openUserProfile: vi.fn(), signOut: vi.fn() }),
}));

import SettingsMenu from "./SettingsMenu";
import { isManualBadgeNew } from "@/components/Help/manualAnnouncement";
import { UserPreferencesProvider, useUserPreferences } from "@/components/Settings/UserPreferencesProvider";
import { applyVocalization } from "@/lib/vocalization";

const WORD = "רֹ֝עִ֗י"; // Ps 23:1, as stored (wlcWord)

const Passage = () => {
  const { vocalization } = useUserPreferences();
  return <p data-testid="word">{applyVocalization(WORD, vocalization)}</p>;
};

const renderApp = () =>
  render(
    <UserPreferencesProvider>
      <SettingsMenu />
      <Passage />
    </UserPreferencesProvider>,
  );

const pickVocalization = async (label: string) => {
  const user = userEvent.setup();
  if (!screen.queryByRole("menu", { name: "Settings" })) {
    await user.click(screen.getByRole("button", { name: "Account and settings" }));
  }
  await user.click(screen.getByRole("menuitem", { name: /Vocalization/ }));
  await user.click(screen.getByRole("menuitemradio", { name: new RegExp(label) }));
};

describe("SettingsMenu vocalization", () => {
  beforeEach(() => {
    window.localStorage.clear();
    // These tests are about the menu itself: the one-time manual announcement is already seen.
    window.localStorage.setItem("sela.helpManualAnnounced", "seen");
    update.mockReset();
    update.mockImplementation(async ({ unsafeMetadata }) => {
      currentUser = makeUser(unsafeMetadata);
      return currentUser;
    });
    currentUser = makeUser({ vocalization: "full" });
  });

  it("tells a signed-in visitor to the sample, its owner too, that nothing is saved", async () => {
    currentUser = makeUser({});
    render(<SettingsMenu isSample />);
    await userEvent.click(screen.getByRole("button", { name: /Sample study, not saved/ }));
    expect(screen.getByText("Sample study")).toBeInTheDocument();
    expect(screen.getByText(/changes you make here are not saved/)).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Sign in" })).toBeNull();
    expect(screen.getByRole("menuitem", { name: "Manage account" })).toBeInTheDocument();
  });

  it("starts from the account's saved choice", () => {
    renderApp();
    expect(screen.getByTestId("word").textContent).toBe(WORD);
  });

  it("each option changes the passage text and is saved to the account", async () => {
    renderApp();

    await pickVocalization("Niqqud only");
    expect(screen.getByTestId("word").textContent).toBe("רֹעִי".normalize("NFC"));
    expect(update).toHaveBeenLastCalledWith({ unsafeMetadata: { vocalization: "niqqud" } });

    await pickVocalization("Consonants only");
    expect(screen.getByTestId("word").textContent).toBe("רעי");
    expect(update).toHaveBeenLastCalledWith({ unsafeMetadata: { vocalization: "consonants" } });

    await pickVocalization("Niqqud \\+ cantillation");
    expect(screen.getByTestId("word").textContent).toBe(WORD);
    expect(window.localStorage.getItem("sela.vocalization")).toBe("full");
  });

  it("keeps a new choice when Clerk hands out a refreshed user with older metadata", async () => {
    const { rerender } = renderApp();
    await pickVocalization("Consonants only");

    // e.g. a session refresh delivering a user object built before the update landed
    currentUser = makeUser({ vocalization: "full" });
    rerender(
      <UserPreferencesProvider>
        <SettingsMenu />
        <Passage />
      </UserPreferencesProvider>,
    );
    expect(screen.getByTestId("word").textContent).toBe("רעי");
  });

  it("Sela Manual shows a New badge, even after the manual is opened, until the end date", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-15T12:00:00"));
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "Account and settings" }));
    expect(screen.getByRole("menuitem", { name: /Sela Manual/ })).toHaveTextContent("New");
    await user.click(screen.getByRole("menuitem", { name: /Sela Manual/ }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Account and settings" }));
    expect(screen.getByRole("menuitem", { name: /Sela Manual/ })).toHaveTextContent("New");
    vi.useRealTimers();
  });

  it("the New badge goes away by itself after its end date", () => {
    expect(isManualBadgeNew(new Date("2027-03-16T23:59:00"))).toBe(true);
    expect(isManualBadgeNew(new Date("2027-03-17T00:00:00"))).toBe(false);
  });

  it("Sela Manual opens the manual", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole("button", { name: "Account and settings" }));
    await user.click(screen.getByRole("menuitem", { name: /Sela Manual/ }));
    expect(screen.getByRole("dialog", { name: "Sela Manual" })).toBeInTheDocument();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

describe("SettingsMenu export", () => {
  beforeEach(() => {
    currentUser = makeUser({});
  });

  it("opens the export when the study can be exported, and closes the menu", async () => {
    const onExport = vi.fn();
    render(
      <UserPreferencesProvider>
        <SettingsMenu onExport={onExport} />
      </UserPreferencesProvider>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Account and settings" }));
    await user.click(screen.getByRole("menuitem", { name: "Export study…" }));
    expect(onExport).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu", { name: "Settings" })).toBeNull();
  });

  it("shows export as coming soon where there is nothing to export", async () => {
    renderApp();
    await userEvent.setup().click(screen.getByRole("button", { name: "Account and settings" }));
    expect(screen.getByRole("menuitem", { name: /Export study…/ })).toBeDisabled();
  });
});

describe("SettingsMenu: the one-time manual announcement", () => {
  beforeEach(() => {
    window.localStorage.clear();
    update.mockReset();
    update.mockImplementation(async ({ unsafeMetadata }) => {
      currentUser = makeUser(unsafeMetadata);
      return currentUser;
    });
    currentUser = makeUser({});
  });

  it("dims the page, opens the menu and points at Sela Manual", async () => {
    renderApp();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(await screen.findByRole("dialog", { name: "New: the Sela Manual" }, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByTestId("manual-announcement-dim")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Sela Manual/ })).toHaveTextContent("New");
  });

  it("Got it closes it and remembers it on the account and in this browser", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole("dialog", { name: "New: the Sela Manual" }, { timeout: 3000 });
    await user.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.queryByTestId("manual-announcement-dim")).not.toBeInTheDocument();
    expect(window.localStorage.getItem("sela.helpManualAnnounced")).toBeTruthy();
    expect(update).toHaveBeenCalledWith({
      unsafeMetadata: expect.objectContaining({ helpManualAnnounced: expect.any(String) }),
    });
  });

  it("Open the manual opens it", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole("dialog", { name: "New: the Sela Manual" }, { timeout: 3000 });
    await user.click(screen.getByRole("button", { name: "Open the manual" }));
    expect(screen.getByRole("dialog", { name: "Sela Manual" })).toBeInTheDocument();
    expect(window.localStorage.getItem("sela.helpManualAnnounced")).toBeTruthy();
  });

  it("is not shown again once seen", async () => {
    currentUser = makeUser({ helpManualAnnounced: "2026-12-17T00:00:00.000Z" });
    renderApp();
    await new Promise((r) => setTimeout(r, 1500));
    expect(screen.queryByRole("dialog", { name: "New: the Sela Manual" })).not.toBeInTheDocument();
  });
});

