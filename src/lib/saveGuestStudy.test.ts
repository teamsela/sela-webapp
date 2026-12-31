import { beforeEach, describe, it, expect, vi } from "vitest";

const { currentUser, values } = vi.hoisted(() => ({
  currentUser: vi.fn(),
  values: vi.fn(async (_row: Record<string, unknown>) => undefined),
}));
vi.mock("@clerk/nextjs/server", () => ({ currentUser, clerkClient: vi.fn() }));
vi.mock("../db", () => ({ db: { insert: () => ({ values }) } }));

import { saveGuestStudy } from "./actions";

const work = {
  book: "psalms",
  passage: "23",
  metadata: { words: { 5: { lineBreak: true } } } as any,
  notes: '{"main":"hello"}',
};

describe("saveGuestStudy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentUser.mockResolvedValue({ id: "user_1" });
  });

  it("stores the work as a private study of the signed-in user", async () => {
    const result = await saveGuestStudy({ ...work, owner: "user_2", public: true } as any);
    const row = values.mock.calls[0][0];
    expect(result).toEqual({ id: String(row.id).replace("rec_", "") });
    expect(row).toMatchObject({ book: "psalms", passage: "23", owner: "user_1", public: false, metadata: work.metadata });
    expect(JSON.parse(row.notes as string).main).toBe("hello");
  });

  it("refuses signed-out visitors and bad input", async () => {
    for (const bad of [
      { ...work, book: "matthew" },
      { ...work, passage: "151" },
      { ...work, metadata: undefined },
      { ...work, metadata: {} },
      { ...work, notes: "{oops" },
      null,
    ]) {
      expect(await saveGuestStudy(bad as any)).toHaveProperty("message");
    }
    currentUser.mockResolvedValue(null);
    expect(await saveGuestStudy(work)).toHaveProperty("message");
    expect(values).not.toHaveBeenCalled();
  });
});
