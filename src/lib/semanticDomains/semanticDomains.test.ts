import { describe, expect, it } from "vitest";
import type { WordProps } from "@/lib/data";
import { lookupSemanticDomains, withSemanticDomains } from "./index";
import { semanticDomainLabel } from "./labels";

const labelsOf = (codes: string[]) => codes.map((c) => semanticDomainLabel(c)?.label);

describe("semantic domains", () => {
  it("puts staff and rod (Psalm 23:4) in Tools", () => {
    expect(labelsOf(lookupSemanticDomains("psalms", 23, 4, 7626, 0))).toContain("Tools"); // שֵׁבֶט
    expect(labelsOf(lookupSemanticDomains("psalms", 23, 4, 4938, 0))).toContain("Tools"); // מִשְׁעֶנֶת
  });

  it("follows the sense used in the verse", () => {
    // אַגְמוֹן: a reed in Job 41:20, but "palm branch and reed" (everyone) in Isaiah 9:14
    expect(labelsOf(lookupSemanticDomains("job", 41, 20, 100, 0))).toEqual(["Plants"]);
    expect(labelsOf(lookupSemanticDomains("isaiah", 9, 14, 100, 0))).toEqual(["Classes"]);
  });

  it("doesn't give a word the sense of its neighbour", () => {
    // SDBH has no entry for אַל "not" yet; a reference for "eye" that slipped one word once made every אַל Body Parts
    expect(lookupSemanticDomains("psalms", 51, 11, 408, 0)).toEqual([]);
    expect(lookupSemanticDomains("psalms", 51, 11, 408, 1)).toEqual([]);
    expect(lookupSemanticDomains("genesis", 22, 12, 408, 0)).toEqual([]);
    expect(lookupSemanticDomains("psalms", 1, 1, 4480, 0)).toEqual([]); // מִן "from"
    expect(lookupSemanticDomains("psalms", 14, 1, 369, 0)).toEqual([]); // אַיִן "there is not"
  });

  it("gives particles and names no domain", () => {
    expect(lookupSemanticDomains("psalms", 23, 1, 3808, 0)).toEqual([]); // לֹא
    expect(lookupSemanticDomains("psalms", 23, 1, 1732, 0)).toEqual([]); // דָּוִד
    expect(lookupSemanticDomains("psalms", 23, 1, 0, 0)).toEqual([]);
  });

  it("annotates a passage's words, counting repeats within a verse", () => {
    const word = (wordId: number, strongNumber: number, compoundPart?: boolean) =>
      ({ wordId, chapter: 23, verse: 4, strongNumber, motifData: { lemma: "", categories: [], compoundPart } }) as unknown as WordProps;
    const words = withSemanticDomains([word(1, 7626), word(2, 3808), word(3, 7626, true)], "psalms");
    expect(labelsOf(words[0].motifData.semanticDomains ?? [])).toContain("Tools");
    expect(words[1].motifData.semanticDomains).toBeUndefined();
    expect(words[2].motifData.semanticDomains).toBeUndefined(); // later part of a compound
  });
});
