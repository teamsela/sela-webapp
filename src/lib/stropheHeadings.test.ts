import { describe, expect, it } from "vitest";
import { migrateStropheNotesToHeadings, sanitizeStudyNotes, plainTextToDoc } from "./richText";
import { headingsOf, withHeadings, withStropheHeading } from "./stropheHeadings";

const richNote = (title: string, body: string) => ({
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: title }] },
    { type: "paragraph", content: [{ type: "text", text: body }] },
  ],
});

describe("strophe notes -> strophe headings", () => {
  it("keeps each strophe's heading and drops the note body, in every layer", () => {
    const notes = JSON.stringify({
      main: "study note",
      strophes: [{ title: "Legacy heading", text: "legacy body", firstWordId: 1, lastWordId: 5 }],
      layerStrophes: {
        "0": [{ title: "The righteous", text: richNote("The righteous", "long note"), firstWordId: 1, lastWordId: 5 }],
        "2": [
          { title: "", text: richNote("From first line", "more"), firstWordId: 1, lastWordId: 5 },
          { title: "", text: "a body with no heading", firstWordId: 6, lastWordId: 9 },
        ],
      },
      layerNotes: { "2": "layer note stays" },
    });
    const out = JSON.parse(migrateStropheNotesToHeadings(notes));
    expect(out.main).toBe("study note");
    expect(out.layerNotes).toEqual({ "2": "layer note stays" });
    expect(out.strophes[0]).toEqual({ title: "Legacy heading", text: "", firstWordId: 1, lastWordId: 5 });
    expect(out.layerStrophes["0"][0]).toMatchObject({ title: "The righteous", text: "" });
    expect(out.layerStrophes["2"][0]).toMatchObject({ title: "From first line", text: "" });
    expect(out.layerStrophes["2"][1]).toMatchObject({ title: "", text: "" });
  });

  it("leaves already-migrated, empty or malformed notes untouched", () => {
    const done = JSON.stringify({ main: "", layerStrophes: { "0": [{ title: "H", text: "", firstWordId: 1, lastWordId: 2 }] } });
    expect(migrateStropheNotesToHeadings(done)).toBe(done);
    expect(migrateStropheNotesToHeadings("")).toBe("");
    expect(migrateStropheNotesToHeadings("not json")).toBe("not json");
  });

  it("the server keeps the heading a user typed, not an old note's first line", () => {
    const old = JSON.stringify({ main: "", layerStrophes: { "0": [{ title: "Old", text: richNote("Old", "body"), firstWordId: 1, lastWordId: 3 }] } });
    const next = withStropheHeading(old, 0, 0, "New heading", 1, 3);
    const stored = JSON.parse(sanitizeStudyNotes(next));
    expect(stored.layerStrophes["0"][0]).toMatchObject({ title: "New heading", text: "" });
  });

  it("adds a heading to a strophe in another layer without touching layer 0", () => {
    const notes = JSON.stringify({ main: plainTextToDoc("x"), strophes: [{ title: "Base", text: "", firstWordId: 1, lastWordId: 3 }] });
    const out = JSON.parse(withStropheHeading(notes, 3, 1, "Layer three", 4, 7));
    expect(out.layerStrophes["0"][0].title).toBe("Base");
    expect(out.layerStrophes["3"][1]).toEqual({ title: "Layer three", text: "", firstWordId: 4, lastWordId: 7 });
    // Clearing the heading leaves an empty title (the strophe shows none).
    const cleared = JSON.parse(withStropheHeading(JSON.stringify(out), 3, 1, "", 4, 7));
    expect(cleared.layerStrophes["3"][1].title).toBe("");
  });
});
describe("headingsOf / withHeadings", () => {
  const notes = JSON.stringify({
    main: "main note",
    layerNotes: { "0": "layer note" },
    strophes: [{ title: "Root", text: "", firstWordId: 1, lastWordId: 5 }],
    layerStrophes: { "0": [{ title: "A", text: "", firstWordId: 1, lastWordId: 5 }] },
  });

  it("round-trips only the headings, keeping every other part of the notes", () => {
    const saved = headingsOf(notes);
    const edited = JSON.stringify({
      ...JSON.parse(notes),
      main: "main note, edited later",
      layerStrophes: { "0": [{ title: "B", text: "", firstWordId: 1, lastWordId: 5 }] },
    });
    const restored = JSON.parse(withHeadings(edited, saved));
    expect(restored.layerStrophes["0"][0].title).toBe("A");
    expect(restored.strophes[0].title).toBe("Root");
    expect(restored.main).toBe("main note, edited later");
    expect(restored.layerNotes).toEqual({ "0": "layer note" });
  });

  it("removes headings that did not exist yet", () => {
    const restored = JSON.parse(withHeadings(notes, headingsOf("")));
    expect(restored.layerStrophes).toBeUndefined();
    expect(restored.strophes).toBeUndefined();
    expect(restored.main).toBe("main note");
  });
});
