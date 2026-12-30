import { describe, it, expect } from "vitest";
import { createGuestStudy, guestStudyPath, readGuestPassage } from "./guestStudy";

const readPath = (path: string) =>
  readGuestPassage(Object.fromEntries(new URL(path, "http://x").searchParams));

describe("guest study address", () => {
  it("carries the chosen passage to the guest page", () => {
    expect(readPath(guestStudyPath("1 samuel", " 2:1-10 "))).toEqual({ book: "1 samuel", passage: "2:1-10" });
    expect(readPath(guestStudyPath("psalms", "23"))).toEqual({ book: "psalms", passage: "23" });
  });

  it("rejects missing, unknown and malformed passages", () => {
    expect(readGuestPassage({})).toBeNull();
    expect(readGuestPassage({ book: "matthew", passage: "1" })).toBeNull();
    expect(readGuestPassage({ book: "psalms", passage: "151" })).toBeNull();
    expect(readGuestPassage({ book: "psalms", passage: "abc" })).toBeNull();
    expect(readGuestPassage({ book: ["psalms", "job"], passage: "1" })).toBeNull();
  });

  it("starts unmarked and unowned", () => {
    expect(createGuestStudy("psalms", "23")).toMatchObject({ owner: undefined, metadata: { words: {} }, notes: "" });
  });
});
