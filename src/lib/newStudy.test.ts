import { beforeEach, describe, expect, it, vi } from "vitest";

const { values, rows } = vi.hoisted(() => ({
  values: vi.fn((_row: Record<string, any>) => ({ returning: async () => [{ id: "rec_new" }] })),
  rows: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ currentUser: async () => ({ id: "user_1" }), clerkClient: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
// The passage's words, as the cache would hand them out.
vi.mock("next/cache", () => ({ unstable_cache: () => rows }));
vi.mock("./semanticDomains", () => ({ withSemanticDomains: (words: unknown) => words }));
vi.mock("../db", () => ({ db: { insert: () => ({ values }) } }));

import { createStudy } from "./actions";
import type { StudyMetadata, WordProps } from "./data";
import { chapterStanzas } from "./newStudy";
import { mergeData } from "./utils";

/** Words numbered from 10, given each one's chapter. */
const passage = (...chapters: number[]) =>
  chapters.map((chapter, i) => ({ wordId: 10 + i, chapter, verse: 1 }) as unknown as WordProps);

const stanzasOf = (words: WordProps[], metadata: StudyMetadata) =>
  mergeData(words, metadata, "psalms").stanzaProps.map((stanza) =>
    stanza.strophes.flatMap((strophe) => strophe.lines.flatMap((line) => line.words.map((w) => w.wordId)))
  );

describe("chapterStanzas", () => {
  it("starts each chapter in its own stanza", () => {
    const words = passage(1, 1, 2, 2, 3);
    expect(stanzasOf(words, { words: chapterStanzas(words) })).toEqual([[10, 11], [12, 13], [14]]);
  });

  it("leaves a passage within one chapter in one stanza", () => {
    expect(chapterStanzas(passage(3, 3, 3))).toEqual({});
    expect(chapterStanzas([])).toEqual({});
  });
});

describe("createStudy", () => {
  beforeEach(() => vi.clearAllMocks());

  it("stores a stanza break at each later chapter", async () => {
    rows.mockResolvedValue(passage(1, 1, 2));
    await createStudy("1-2", "psalms");
    expect(values.mock.calls[0][0]).toMatchObject({ passage: "1-2", metadata: { words: { 12: { stanzaDiv: true, stropheDiv: true } } } });
  });

  it("doesn't look up a passage within one chapter", async () => {
    await createStudy("23", "psalms");
    expect(rows).not.toHaveBeenCalled();
    expect(values.mock.calls[0][0].metadata).toEqual({ words: {} });
  });

  it("still makes the study when the passage can't be looked up", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rows.mockRejectedValue(new Error("offline"));
    await createStudy("1-2", "psalms");
    expect(values.mock.calls[0][0].metadata).toEqual({ words: {} });
  });
});
