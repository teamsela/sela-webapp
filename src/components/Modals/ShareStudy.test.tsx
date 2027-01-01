import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { fetchStudySharing, updateStudySharing } = vi.hoisted(() => ({
  fetchStudySharing: vi.fn(),
  updateStudySharing: vi.fn(),
}));
vi.mock("@/lib/classroomActions", () => ({ fetchStudySharing, updateStudySharing }));

import ShareStudyModal from "./ShareStudy";

const sharing = { isSysAdmin: true, public: false, model: false, scriptura: false, sample: false, classrooms: [] };
const openDialog = async (over = {}) => {
  fetchStudySharing.mockResolvedValue({ ...sharing, ...over });
  render(<ShareStudyModal studyItem={{ id: "rec_new", name: "Psalm 23" } as any} />);
  await userEvent.click(screen.getByTitle("Share"));
  await screen.findByLabelText("Share as Public");
};
const guest = () => screen.queryByLabelText("Share as Guest Study");

describe("Guest Study in the share dialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("is offered to system admins only", async () => {
    await openDialog({ isSysAdmin: false });
    expect(guest()).toBeNull();
    expect(screen.queryByText("Systems Admin")).toBeNull();
  });

  it("has its own Systems Admin heading", async () => {
    await openDialog();
    expect(screen.getByRole("region", { name: "Systems Admin" })).toContainElement(guest());
    expect(screen.getByRole("region", { name: "Systems Admin" })).not.toContainElement(screen.getByLabelText("Share as Public"));
  });

  it("names the current one", async () => {
    await openDialog({ sampleName: "Psalm 51" });
    expect(screen.getByRole("region", { name: "Systems Admin" })).toHaveTextContent("Current: “Psalm 51”");
  });

  it("asks before replacing the current one, naming both", async () => {
    updateStudySharing
      .mockResolvedValueOnce({ sampleToReplace: { id: "rec_old", name: "Psalm 51" } })
      .mockResolvedValueOnce({});
    await openDialog();
    await userEvent.click(guest()!);
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));

    const prompt = await screen.findByRole("alertdialog", { name: "Replace the Guest Study?" });
    expect(prompt).toHaveTextContent("Psalm 51");
    expect(prompt).toHaveTextContent("Psalm 23");
    await userEvent.click(screen.getByRole("button", { name: "Replace" }));
    expect(updateStudySharing).toHaveBeenLastCalledWith("rec_new",
      expect.objectContaining({ sample: true, replacesSample: "rec_old" }));
    await waitFor(() => expect(screen.queryByText(/Psalm 23/)).toBeNull());
  });

  it("goes back without replacing", async () => {
    updateStudySharing.mockResolvedValue({ sampleToReplace: { id: "rec_old", name: "Psalm 51" } });
    await openDialog();
    await userEvent.click(guest()!);
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await userEvent.click(await screen.findByRole("button", { name: "Back" }));
    expect(guest()).toBeChecked();
    expect(updateStudySharing).toHaveBeenCalledTimes(1);
  });

  it("can't be switched off, only replaced by another study", async () => {
    await openDialog({ sample: true });
    expect(guest()).toBeChecked();
    expect(guest()).toBeDisabled();
  });
});
