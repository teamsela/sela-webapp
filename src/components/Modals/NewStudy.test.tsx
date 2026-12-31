import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const createStudy = vi.hoisted(() => vi.fn());
vi.mock("@/lib/actions", () => ({ createStudy }));

import NewStudyModal from "./NewStudy";

const fill = async (book: string | null, passage: string) => {
  const user = userEvent.setup();
  if (book) await user.selectOptions(screen.getByRole("combobox"), book);
  await user.type(screen.getByRole("textbox"), passage);
  await user.click(screen.getByRole("button", { name: "OK" }));
};

describe("NewStudyModal", () => {
  beforeEach(() => createStudy.mockReset());

  it("hands a guest's passage to onStart and creates nothing", async () => {
    const onStart = vi.fn();
    render(<NewStudyModal open setOpen={vi.fn()} onStart={onStart} note="Not saved" />);
    expect(screen.getByText("Not saved")).toBeInTheDocument();
    await fill("psalms", "23");
    expect(onStart).toHaveBeenCalledWith("psalms", "23");
    expect(createStudy).not.toHaveBeenCalled();
  });

  it("still creates a study for signed-in users", async () => {
    render(<NewStudyModal open setOpen={vi.fn()} />);
    await fill("psalms", "23");
    expect(createStudy).toHaveBeenCalledWith("23", "psalms");
  });

  it("asks for a book instead of getting stuck", async () => {
    const onStart = vi.fn();
    render(<NewStudyModal open setOpen={vi.fn()} onStart={onStart} />);
    await fill(null, "23");
    expect(screen.getByText("Choose a book")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "OK" })).toBeInTheDocument();
    expect(onStart).not.toHaveBeenCalled();
  });
});
