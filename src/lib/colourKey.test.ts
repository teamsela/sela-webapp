import { describe, expect, it } from "vitest";
import type { PassageProps, WordProps } from "@/lib/data";
import { bringBack, buildKey, colourUsage, combine, isNeutral, leaveOut, split, withKeySettings, keySettings } from "./colourKey";

let id = 0;
const w = (color?: object): WordProps => ({ wordId: ++id, chapter: 1, verse: 1, wlcWord: "א", gloss: "x", metadata: color ? { color } : {} }) as unknown as WordProps;

/** Five words: two pink with black text, one blue with black text, one red-outlined, one plain; a strophe shaded. */
const passage = (): PassageProps => {
  id = 0;
  return {
    stanzaProps: [{ stanzaId: 0, metadata: {}, strophes: [
      { stropheId: 0, metadata: { color: { fill: "#FFF1DD" } }, lines: [{ lineId: 0, words: [
        w({ fill: "#F8BBD0", text: "#000000" }), w({ fill: "#F8BBD0", text: "#000000" }), w({ fill: "#C5CAE9", text: "#000000" }),
        w({ border: "#C2185B", text: "#C2185B" }), w(),
      ] }] },
    ] }],
  } as unknown as PassageProps;
};

const keyOf = (settings = {}, labels = {}) => buildKey(colourUsage(passage(), 0, undefined), settings, labels);

describe("the legend", () => {
  it("leaves neutral colours out: black or grey text, grey outlines, near-white", () => {
    expect(isNeutral("text", "#000000")).toBe(true);
    expect(isNeutral("text", "#525A66")).toBe(true);
    expect(isNeutral("border", "#BDBDBD")).toBe(true);
    expect(isNeutral("fill", "#FCFCFC")).toBe(true);
    expect(isNeutral("text", "#C2185B")).toBe(false);
    expect(isNeutral("fill", "#FFF1DD")).toBe(false);
    const black = keyOf().find((e) => e.id === "0/text|#000000")!;
    expect(black.out).toBe("neutral");
  });

  it("combines colours that always go together, and keeps the rest apart", () => {
    const e = keyOf();
    const inKey = e.filter((x) => !x.out).map((x) => [x.id, x.made, x.members.length]);
    expect(inKey).toEqual([
      ["0/sfill|#FFF1DD", "single", 1],
      ["0/fill|#F8BBD0", "single", 1],
      ["0/fill|#C5CAE9", "single", 1],
      // the red outline and red text mark the same word: one entry
      ["0/border|#C2185B", "auto", 2],
    ]);
  });

  it("lets the user's choices win: leave out, keep in, combine, split", () => {
    let s = {};
    const find = (key: ReturnType<typeof keyOf>, id: string) => key.find((x) => x.members.some((m) => m.id === id))!;
    // keep black text in (a real category after all)
    s = bringBack(s, find(keyOf(s), "0/text|#000000"));
    expect(find(keyOf(s), "0/text|#000000").out).toBe(false);
    // leave the strophe shading out
    s = leaveOut(s, find(keyOf(s), "0/sfill|#FFF1DD"));
    expect(find(keyOf(s), "0/sfill|#FFF1DD").out).toBe("user");
    // pink and blue mean the same thing: combine, named as pink is
    s = combine(s, find(keyOf(s), "0/fill|#F8BBD0"), find(keyOf(s), "0/fill|#C5CAE9"));
    const both = find(keyOf(s, { "0": { "fill|#C5CAE9": "Places" } }), "0/fill|#C5CAE9");
    expect(both).toMatchObject({ id: "0/fill|#F8BBD0", made: "user", label: "Places" });
    // split the automatic red pair, and it stays split
    s = split(s, find(keyOf(s), "0/border|#C2185B"));
    expect(find(keyOf(s), "0/border|#C2185B").members).toHaveLength(1);
    expect(find(keyOf(s), "0/text|#C2185B").members).toHaveLength(1);
    // undoing the combination
    s = split(s, find(keyOf(s), "0/fill|#F8BBD0"));
    expect(find(keyOf(s), "0/fill|#C5CAE9").members).toHaveLength(1);
  });

  it("stores the settings per layer, and drops empty ones", () => {
    const m = withKeySettings({ words: {} }, 1, { out: ["1/fill|#000000"] });
    expect(keySettings(m, 1)).toEqual({ out: ["1/fill|#000000"] });
    expect(withKeySettings(m, 1, {}).colorKey).toEqual({});
  });
});
