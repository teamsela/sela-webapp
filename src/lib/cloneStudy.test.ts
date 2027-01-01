import { beforeEach, expect, it, vi } from "vitest";

const { currentUser, row, values, redirect } = vi.hoisted(() => ({
  currentUser: vi.fn(),
  row: { current: {} as Record<string, unknown> },
  values: vi.fn((_row: Record<string, unknown>) => ({ returning: async () => [{ id: "rec_new" }] })),
  redirect: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ currentUser, clerkClient: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("../db", () => ({
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: async () => [row.current] }) }) }),
    insert: () => ({ values }),
  },
}));

import { cloneStudy } from "./actions";
import { DEMO_STUDY_ID } from "./data";

const copyAs = (user: string, id: string, study: Record<string, unknown>) => {
  currentUser.mockResolvedValue({ id: user });
  row.current = { id, owner: "owner", name: "Study", ...study };
  return cloneStudy({ id } as any, "Mine");
};

beforeEach(() => vi.clearAllMocks());

it("lets nobody but its owner copy the sample study, even if it is shared", async () => {
  expect(await copyAs("visitor", DEMO_STUDY_ID, {})).toHaveProperty("message");
  expect(await copyAs("visitor", DEMO_STUDY_ID, { public: true, model: true })).toHaveProperty("message");
  expect(values).not.toHaveBeenCalled();

  await copyAs("owner", DEMO_STUDY_ID, {});
  expect(values).toHaveBeenCalledTimes(1);
});

it("still copies other shared studies, and no private ones", async () => {
  expect(await copyAs("visitor", "rec_other", {})).toHaveProperty("message");
  expect(values).not.toHaveBeenCalled();
  await copyAs("visitor", "rec_other", { public: true });
  expect(values.mock.calls[0][0]).toMatchObject({ owner: "visitor", public: false });
});
