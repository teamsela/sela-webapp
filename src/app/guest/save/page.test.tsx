import React from "react";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { saveGuestStudy, router } = vi.hoisted(() => ({
  saveGuestStudy: vi.fn(),
  router: { replace: vi.fn() },
}));
vi.mock("@/lib/actions", () => ({ saveGuestStudy }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import SaveGuestStudyPage from "./page";
import { keepGuestWork, readGuestWork } from "@/lib/guestStudy";

const work = { book: "psalms", passage: "23", metadata: { words: {} }, notes: "" };

describe("saving a guest study after sign-in", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.clearAllMocks();
  });

  it("saves the kept work once and opens it", async () => {
    keepGuestWork(work);
    saveGuestStudy.mockResolvedValue({ id: "abc" });
    render(<React.StrictMode><SaveGuestStudyPage /></React.StrictMode>);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/study/abc/edit"));
    expect(saveGuestStudy).toHaveBeenCalledTimes(1);
    expect(saveGuestStudy).toHaveBeenCalledWith(work);
    expect(readGuestWork()).toBeNull();
  });

  it("goes to the dashboard when there is nothing to save", async () => {
    render(<SaveGuestStudyPage />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/dashboard/home"));
    expect(saveGuestStudy).not.toHaveBeenCalled();
  });

  it("keeps the work after a failure, to try again", async () => {
    keepGuestWork(work);
    saveGuestStudy.mockResolvedValueOnce({ message: "Database Error" }).mockResolvedValueOnce({ id: "abc" });
    render(<SaveGuestStudyPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Database Error");
    expect(readGuestWork()).toEqual(work);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/study/abc/edit"));
  });
});
