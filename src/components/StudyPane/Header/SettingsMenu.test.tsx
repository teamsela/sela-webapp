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
    update.mockReset();
    update.mockImplementation(async ({ unsafeMetadata }) => {
      currentUser = makeUser(unsafeMetadata);
      return currentUser;
    });
    currentUser = makeUser({ vocalization: "full" });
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
