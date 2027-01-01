import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, STUDY_DEFAULTS, TABLE_DEFAULTS, choicesFor, setOwn, setShared, type ExportSettings } from "./settings";

describe("export settings", () => {
  it("starts each output from its own defaults, until a choice is made, which then holds for all", () => {
    expect(choicesFor({}, TABLE_DEFAULTS, false)).toMatchObject({ colours: false, pointed: false, uniform: false });
    expect(choicesFor({}, STUDY_DEFAULTS, true)).toMatchObject({ colours: true, pointed: true, uniform: true });
    let s: ExportSettings = DEFAULT_SETTINGS;
    const update = (f: (x: ExportSettings) => ExportSettings) => (s = f(s));
    setShared(update)("colours", true);
    setShared(update)("pointed", false);
    expect(choicesFor(s.shared, TABLE_DEFAULTS, false)).toMatchObject({ colours: true, pointed: false });
    expect(choicesFor(s.shared, STUDY_DEFAULTS, false)).toMatchObject({ colours: true, pointed: false, highlights: true });
    setOwn(update, "slides")("per", "stanza");
    expect(s.slides.per).toBe("stanza");
    expect(s.table).toBe(DEFAULT_SETTINGS.table);
  });
});
