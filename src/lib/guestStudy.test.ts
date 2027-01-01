import { beforeEach, describe, it, expect, vi } from "vitest";
import type { StudyMetadata } from "./data";
import {
  clearGuestWork, createGuestStudy, guestStudyPath, hasGuestWork, keepGuestWork, readGuestPassage, readGuestWork,
} from "./guestStudy";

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

describe("guest work kept through sign-in", () => {
  const work = {
    book: "psalms",
    passage: "23",
    metadata: { words: { 5: { lineBreak: true } } } as unknown as StudyMetadata,
    notes: '{"main":"hi"}',
  };
  beforeEach(() => window.sessionStorage.clear());

  it("comes back as it was, until cleared", () => {
    expect(readGuestWork()).toBeNull();
    expect(keepGuestWork(work)).toBe(true);
    expect(readGuestWork()).toEqual(work);
    clearGuestWork();
    expect(readGuestWork()).toBeNull();
  });

  it("ignores damaged work and reports a browser that keeps nothing", () => {
    keepGuestWork({ ...work, book: "matthew" });
    expect(readGuestWork()).toBeNull();
    window.sessionStorage.setItem("sela.guest.study", "{oops");
    expect(readGuestWork()).toBeNull();

    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(keepGuestWork(work)).toBe(false);
    setItem.mockRestore();
  });

  it("knows a study with work in it from an untouched one", () => {
    const layers = [{ id: 0, name: "Default" }] as any;
    const blank = { words: {}, layerDefs: layers, layerWordMaps: { 0: {} }, activeLayerId: 0, scaleValue: 2 } as StudyMetadata;
    expect(hasGuestWork({ words: {} }, "", layers)).toBe(false);
    expect(hasGuestWork(blank, "", layers)).toBe(false);
    expect(hasGuestWork({ ...blank, words: { 5: {} } } as StudyMetadata, "", layers)).toBe(false);
    expect(hasGuestWork(work.metadata, "", layers)).toBe(true);
    expect(hasGuestWork({ ...blank, layerWordMaps: { 1: work.metadata.words } }, "", layers)).toBe(true);
    expect(hasGuestWork({ ...blank, layerDefs: [{ ...layers[0], name: "A" }] }, "", layers)).toBe(true);
    expect(hasGuestWork(blank, work.notes, layers)).toBe(true);
  });

  it("doesn't count the stanzas a passage of several chapters starts with", () => {
    const layers = [{ id: 0, name: "Default" }] as any;
    const bibleData = [1, 2, 3].map((wordId) => ({ wordId, chapter: wordId < 3 ? 1 : 2 })) as any;
    const { metadata } = createGuestStudy("psalms", "1-2", bibleData);
    expect(metadata.words).toEqual({ 3: { stanzaDiv: true, stropheDiv: true } });
    expect(hasGuestWork(metadata, "", layers, metadata.words)).toBe(false);
    const merged = { words: { 1: { stanzaDiv: true } } } as unknown as StudyMetadata;
    expect(hasGuestWork(merged, "", layers, metadata.words)).toBe(true);
  });
});
