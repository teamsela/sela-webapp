import { beforeEach, expect, it, vi } from "vitest";

const { currentUser, getSampleStudy, setSampleStudy, set, remove } = vi.hoisted(() => ({
  currentUser: vi.fn(),
  getSampleStudy: vi.fn(async () => ({ id: "rec_old", name: "Psalm 51" })),
  setSampleStudy: vi.fn(async () => undefined),
  set: vi.fn(() => ({ where: async () => undefined })),
  remove: vi.fn(() => ({ where: () => ({ returning: async () => [{ id: "x" }] }) })),
}));
vi.mock("@clerk/nextjs/server", () => ({ currentUser, clerkClient: vi.fn() }));
vi.mock("./sampleStudyChoice", () => ({ getSampleStudy, setSampleStudy }));
// Every study belongs to user_1, who is in no classroom.
vi.mock("../db", () => {
  const rows = [{ owner: "user_1" }];
  const where = () => Object.assign(Promise.resolve([]), { limit: async () => rows, orderBy: async () => [] });
  return { db: { select: () => ({ from: () => ({ where }) }), update: () => ({ set }), delete: remove } };
});

import { deleteStudy } from "./actions";
import { fetchStudySharing, updateStudySharing } from "./classroomActions";

const signIn = (id: string, role?: string) =>
  currentUser.mockResolvedValue({ id, emailAddresses: [], publicMetadata: { role } });
const update = { public: false, sample: true, classroomIds: [] };

beforeEach(() => vi.clearAllMocks());

it("saves nothing until the admin agrees to replace the current study", async () => {
  signIn("user_1", "sys_admin");
  const ask = { sampleToReplace: { id: "rec_old", name: "Psalm 51" } };
  expect(await updateStudySharing("rec_new", update)).toEqual(ask);
  // Agreed to replace one that has itself been replaced since: asks again.
  expect(await updateStudySharing("rec_new", { ...update, replacesSample: "rec_older" })).toEqual(ask);
  expect(setSampleStudy).not.toHaveBeenCalled();
  expect(set).not.toHaveBeenCalled();

  expect(await updateStudySharing("rec_new", { ...update, replacesSample: "rec_old" })).toEqual({});
  expect(setSampleStudy).toHaveBeenCalledWith("rec_new", "user_1");
});

it("ignores the choice from anyone but a system admin, and refuses other people's studies", async () => {
  for (const role of [undefined, "class_admin"]) {
    signIn("user_1", role);
    expect(await updateStudySharing("rec_new", { ...update, replacesSample: "rec_old" })).toEqual({});
  }
  signIn("user_2", "sys_admin");
  expect(await updateStudySharing("rec_new", { ...update, replacesSample: "rec_old" })).toHaveProperty("message");
  expect(setSampleStudy).not.toHaveBeenCalled();
});

it("tells nobody but a system admin about the option or the current study", async () => {
  for (const role of [undefined, "class_admin"]) {
    signIn("user_1", role);
    const sharing = await fetchStudySharing("rec_old");
    expect(sharing).toMatchObject({ isSysAdmin: false, sample: false });
    expect(sharing).not.toHaveProperty("sampleName");
  }
  expect(getSampleStudy).not.toHaveBeenCalled();
  signIn("user_1", "sys_admin");
  expect(await fetchStudySharing("rec_old")).toMatchObject({ isSysAdmin: true, sample: true });
  expect(await fetchStudySharing("rec_new")).toMatchObject({ sample: false, sampleName: "Psalm 51" });
});

it("won't delete the study visitors see", async () => {
  signIn("user_1");
  expect(await deleteStudy("rec_old")).toHaveProperty("message");
  expect(remove).not.toHaveBeenCalled();
  expect(await deleteStudy("rec_new")).toBeUndefined();
});
