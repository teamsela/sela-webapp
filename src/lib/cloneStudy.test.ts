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
import { DEFAULT_SAMPLE_STUDY } from "./data";

const copyAs = (user: string, id: string, study: Record<string, unknown>) => {
  currentUser.mockResolvedValue({ id: user });
  row.current = { id, owner: "owner", name: "Study", ...study };
  return cloneStudy({ id } as any, "Mine");
};

beforeEach(() => vi.clearAllMocks());

it("lets others copy the sample study only once it is a pre-marked study", async () => {
  expect(await copyAs("visitor", DEFAULT_SAMPLE_STUDY.id, {})).toHaveProperty("message");
  expect(values).not.toHaveBeenCalled();

  await copyAs("visitor", DEFAULT_SAMPLE_STUDY.id, { model: true });
  await copyAs("owner", DEFAULT_SAMPLE_STUDY.id, {});
  expect(values).toHaveBeenCalledTimes(2);
});

it("still copies other shared studies, and no private ones", async () => {
  expect(await copyAs("visitor", "rec_other", {})).toHaveProperty("message");
  expect(values).not.toHaveBeenCalled();
  await copyAs("visitor", "rec_other", { public: true });
  expect(values.mock.calls[0][0]).toMatchObject({ owner: "visitor", public: false });
});
