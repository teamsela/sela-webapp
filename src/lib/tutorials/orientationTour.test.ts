import { describe, expect, it } from "vitest";

import { BoxDisplayStyle, ColorActionType, InfoPaneActionType, LanguageMode, NonEnglishDisplayMode } from "@/lib/types";
import { ORIENTATION_TOUR, ORIENTATION_TOUR_STEPS } from "./orientationTour";
import { advanceChecks, buildTourSnapshot, resolveKeepClear, resolveShow, resolveLabel, resolveTitle, stepChecks, isActionStep, resolveAction, resolveBody, resolveCallout, resolveDoneText, resolveMissGlow, resolvePlacement, resolveResult, resolveTarget, type TourSources } from "./tour";
import { tourForStudy } from "./tours";

// A small Psalm 1: "not" (3808) in verses 1, 3, 4 and 5, "way" (1870) in
// verses 1 and 6, "does walk" (1980) in verse 1.
const w = (wordId: number, verse: number, strongNumber: number, gloss: string) =>
  ({ wordId, verse, strongNumber, gloss, metadata: {} }) as any;
const WORDS = {
  not1: w(1, 1, 3808, "not"),
  walk: w(2, 1, 1980, "does walk"),
  way1: w(3, 1, 1870, "and in the path"),
  not2: w(4, 1, 3808, "nor"),
  not3: w(5, 3, 3808, "not"),
  not4: w(6, 4, 3808, "Not"),
  so: w(7, 4, 3651, "so"),
  not5: w(8, 5, 3808, "not"),
  way2: w(9, 6, 1870, "the way"),
  way3: w(10, 6, 1870, "but the way"),
};
const line = (...words: any[]) => ({ lineId: 0, words });

/** One stanza; `split` puts verse 4 onwards in a second strophe (and `stanzas` in a second stanza). */
const passage = ({ split = false, stanzas = false } = {}) => {
  const a = line(WORDS.not1, WORDS.walk, WORDS.way1, WORDS.not2);
  const b = line(WORDS.not3);
  const c = line(WORDS.not4, WORDS.so);
  const d = line(WORDS.not5, WORDS.way2, WORDS.way3);
  const first = { stropheId: 0, metadata: {}, lines: split ? [a, b] : [a, b, c, d] };
  const second = { stropheId: 1, metadata: {}, lines: [c, d] };
  if (!split) return { stanzaCount: 1, stropheCount: 1, stanzaProps: [{ stanzaId: 0, metadata: {}, strophes: [first] }] };
  if (!stanzas) return { stanzaCount: 1, stropheCount: 2, stanzaProps: [{ stanzaId: 0, metadata: {}, strophes: [first, second] }] };
  return {
    stanzaCount: 2,
    stropheCount: 2,
    stanzaProps: [
      { stanzaId: 0, metadata: {}, strophes: [first] },
      { stanzaId: 1, metadata: {}, strophes: [second] },
    ],
  };
};

const sources = (over: Partial<TourSources> = {}): TourSources => ({
  languageMode: LanguageMode.English,
  nonEnglishDisplayMode: NonEnglishDisplayMode.Hebrew,
  passageProps: passage() as any,
  selectedWords: [],
  studyMetadata: { words: {} },
  boxStyle: BoxDisplayStyle.box,
  studyNotes: "",
  layers: [{ id: 0 } as any],
  activeLayerId: 0,
  infoPaneAction: InfoPaneActionType.none,
  esvOpen: false,
  wordInfoOpen: false,
  ...over,
});
const snap = (over: Partial<TourSources> = {}) => buildTourSnapshot(sources(over));
const step = (id: string) => {
  const found = ORIENTATION_TOUR_STEPS.find((s) => s.id === id);
  if (!found) throw new Error(`no step ${id}`);
  return found;
};
/**
  Feeds a step's checklist one screen after another (as the tour reads the
  screen a few times a second) and gives what is ticked after the last.
*/
const run = (id: string, screens: ReturnType<typeof snap>[], start = screens[0]) => {
  const st = step(id);
  const checks = stepChecks(st);
  let progress: Parameters<typeof advanceChecks>[3];
  let ticked: boolean[] = [];
  for (const screen of screens) ({ progress, ticked } = advanceChecks(checks, screen, start, progress));
  return ticked;
};
/** A step's checklist labels as shown on this screen. */
const labels = (id: string, s = snap(), start = s) => stepChecks(step(id)).map((c) => resolveLabel(c, s, start));
const colored = (...words: any[]) => ({ words: Object.fromEntries(words.map((x) => [x.wordId, { color: { fill: "#f00" } }])) });
const nots = [WORDS.not1, WORDS.not2, WORDS.not3, WORDS.not4, WORDS.not5];
const ways = [WORDS.way1, WORDS.way2, WORDS.way3];

describe("tourForStudy", () => {
  it("runs the Psalm 1 orientation tour on every tutorial study", () => {
    expect(tourForStudy({ book: "psalms", passage: "1" })).toBe(ORIENTATION_TOUR);
    expect(tourForStudy({ book: "psalms", passage: "23" })).toBe(ORIENTATION_TOUR);
    expect(tourForStudy({})).toBe(ORIENTATION_TOUR);
  });
});

describe("Psalm 1 orientation tour", () => {
  it("has unique step ids, starts with a welcome and ends with the closing card", () => {
    const ids = ORIENTATION_TOUR_STEPS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe("welcome");
    expect(ids.at(-1)).toBe("finish");
    expect(ORIENTATION_TOUR.finish).toBe("next");
  });

  it("has 10 tasks, each a checklist, related actions folded together", () => {
    const tasks = ORIENTATION_TOUR_STEPS.filter(isActionStep).map((s) => s.id);
    expect(tasks).toEqual([
      "boxes-toggle",
      "word-info",
      "v4-new-strophe",
      "stanza-new",
      "strophe-heading",
      "stanza-heading",
      "not-color",
      "way-color",
      "verb-conjugations",
      "layers-tab",
    ]);
    expect(labels("layers-tab")).toHaveLength(5);
  });

  it("writes key presses as [ENTER]", () => {
    const texts = ORIENTATION_TOUR_STEPS.map(
      (s) => `${resolveBody(s, snap())} ${resolveAction(s, snap()) ?? ""} ${stepChecks(s).map((c) => resolveLabel(c, snap())).join(" ")}`
    );
    expect(texts.join(" ")).not.toMatch(/press enter/i);
    // The strophe heading, the stanza heading and the new layer's name.
    expect(texts.filter((b) => b.includes("[ENTER]"))).toHaveLength(3);
  });

  it("says what to do in each task's checklist, with no separate call to action repeating it", () => {
    const tasks = ORIENTATION_TOUR_STEPS.filter(isActionStep);
    expect(tasks.filter((st) => resolveAction(st, snap())).map((st) => st.id)).toEqual([]);
    expect(tasks.filter((st) => stepChecks(st).length === 0).map((st) => st.id)).toEqual([]);
  });

  it("names the controls in checklist items, so they are drawn with their icons", () => {
    expect(labels("stanza-new")[0]).toContain("strophe selector");
    expect(labels("strophe-heading")[0]).toContain("the heading button");
    expect(labels("not-color")[1]).toContain("Fill color");
    expect(labels("way-color")[2]).toMatch(/Fill color, Border color or Font color/);
    expect(labels("verb-conjugations")[2]).toBe("Click Smart Highlight");
  });

  it("writes headings in one style: sentence case, with on-screen names (Smart Tools, Motif, Syntax, Verb Conjugations) capitalized", () => {
    const titles = ORIENTATION_TOUR_STEPS.flatMap((st) => [
      resolveTitle(st, snap()),
      resolveTitle(st, snap({ infoPaneAction: InfoPaneActionType.motif })),
      ...(st.reviewLabel ? [st.reviewLabel] : []),
    ]);
    for (const t of titles) {
      expect(t[0]).toBe(t[0].toUpperCase());
      expect(t).not.toMatch(/smart tools|verbal conjugations|verb conjugations|, and /);
    }
    expect(resolveTitle(step("verb-conjugations"), snap())).toBe("Try Verb Conjugations in the Syntax Smart Tools");
  });

  it("keeps every title and description static: what responds to the user's steps is in the green box", () => {
    const start = snap();
    const screens = [
      snap(),
      snap({ selectedWords: [WORDS.not4] }),
      snap({ infoPaneAction: InfoPaneActionType.motif }),
      snap({ infoPaneAction: InfoPaneActionType.syntax, activeHighlights: { syntax: "verb-conjugations" } }),
      snap({ passageProps: passage({ split: true }) as any, selectedStropheIds: [1] }),
    ];
    for (const st of ORIENTATION_TOUR_STEPS) {
      const titles = new Set(screens.map((sc) => resolveTitle(st, sc, start)));
      const bodies = new Set(screens.map((sc) => resolveBody(st, sc, start)));
      expect([st.id, titles.size]).toEqual([st.id, 1]);
      expect([st.id, bodies.size]).toEqual([st.id, 1]);
    }
  });

  it("asks questions in the titles the reader asked for", () => {
    const titles = ORIENTATION_TOUR_STEPS.map((st) => st.title);
    for (const t of [
      "What are word boxes?",
      "Word boxes can be turned off",
      "The data behind the word boxes",
      "What are lines, strophes and stanzas?",
      "You can give strophes headings",
      "You can give stanzas headings",
      "Here are your color tools",
      "What are Smart Tools?",
      "What are layers?",
    ]) expect(titles).toContain(t);
    expect(resolveTitle(step("way-color"), snap())).toBe("Try the Motif Smart Tools");
    expect(step("verb-conjugations").title).toBe("Try Verb Conjugations in the Syntax Smart Tools");
  });

  it("leads the word boxes card with one word box per Hebrew word, and bolds word count and order", () => {
    expect(step("word-boxes").lead).toBe("One word box equals one Hebrew word.");
    expect(resolveBody(step("word-boxes"), snap())).toContain("**word count** and **word order**");
  });

  it("names the Hebrew word in the select-every checklist items", () => {
    expect(labels("not-color")[0]).toMatch(/^Select every “not” \(לא\): /);
    expect(labels("way-color")[1]).toBe("Select every “way” (דרך): click the “way” chip");
  });

  it("pulses “double-click” when a single click picked just one “not”", () => {
    expect(labels("not-color")[0]).toContain(": double-click ");
    expect(labels("not-color", snap({ selectedWords: [WORDS.not1] }))[0]).toContain(": !!double-click!! ");
    // Every "not" selected (the double-click worked): back to normal.
    expect(labels("not-color", snap({ selectedWords: nots }))[0]).toContain(": double-click ");
  });

  it("says how many times “way” appears", () => {
    expect(resolveBody(step("way-color"), snap())).toMatch(/This one is “way” \(דרך\), which appears three times in the psalm\.$/);
  });

  it("offers English or Hebrew in place of Next on the Hebrew and translations card", () => {
    expect(step("parallel-views").choices).toEqual([
      { label: "Continue in English", language: "english" },
      { label: "Continue in Hebrew", language: "hebrew" },
    ]);
  });

  it("toggles the word boxes off, then back on, in one task", () => {
    const on = snap();
    const off = snap({ boxStyle: BoxDisplayStyle.noBox });
    expect(run("boxes-toggle", [on])).toEqual([false, false]);
    expect(run("boxes-toggle", [on, off])).toEqual([true, false]);
    expect(run("boxes-toggle", [on, off, on])).toEqual([true, true]);
    // The first two words stay lit while the boxes are toggled.
    expect(resolveShow(step("boxes-toggle"), on)).toBe('[data-word-id="1"], [data-word-id="2"]');
  });

  it("starts a strophe at verse 4: the word, then New strophe", () => {
    const start = snap();
    expect(resolveTarget(step("v4-new-strophe"), start)).toBe('[data-word-id="6"], [data-tour="structure-newStrophe"]');
    expect(labels("v4-new-strophe", start)[0]).toContain("“Not”");
    const picked = snap({ selectedWords: [WORDS.not4] });
    // Said in the green box, the description unchanged.
    expect(resolveCallout(step("v4-new-strophe"), picked, start)).toMatch(/yellow outline shows the word/);
    expect(resolveCallout(step("v4-new-strophe"), start, start)).toBeUndefined();
    expect(resolveBody(step("v4-new-strophe"), picked, start)).toBe(resolveBody(step("v4-new-strophe"), start, start));
    const split = snap({ passageProps: passage({ split: true }) as any });
    expect(run("v4-new-strophe", [start, picked])).toEqual([true, false]);
    expect(run("v4-new-strophe", [start, picked, split])).toEqual([true, true]);
    // The whole stanza (verses 1–6), so both strophes show.
    expect(resolveResult(step("v4-new-strophe"), split)).toBe('[data-stanza-block="0"]');
  });

  it("makes strophe 2 a stanza: the strophe selector, then New stanza", () => {
    const split = snap({ passageProps: passage({ split: true }) as any });
    expect(resolveTarget(step("stanza-new"), split)).toBe(
      '[data-tour="strophe-select"][data-strophe-id="1"], [data-tour="structure-newStanza"]'
    );
    const picked = snap({ passageProps: passage({ split: true }) as any, selectedStropheIds: [1] });
    // Once selected: lit a little beyond the strophe, so its yellow outline shows.
    expect(resolveTarget(step("stanza-new"), picked, split)).toBe('outset:[data-strophe-block="1"], [data-tour="structure-newStanza"]');
    expect(resolveCallout(step("stanza-new"), picked, split)).toMatch(/yellow outline shows the whole strophe/);
    expect(resolveCallout(step("stanza-new"), split, split)).toBeUndefined();
    expect(resolveBody(step("stanza-new"), picked, split)).toBe(resolveBody(step("stanza-new"), split, split));
    expect(resolveKeepClear(step("stanza-new"), split)).toBe('all:[data-strophe-block], [data-tour="strophe-select"][data-strophe-id="1"]');
    const stanzas = snap({ passageProps: passage({ split: true, stanzas: true }) as any });
    expect(run("stanza-new", [split, picked], split)).toEqual([true, false]);
    expect(run("stanza-new", [split, picked, stanzas], split)).toEqual([true, true]);
    expect(resolveResult(step("stanza-new"), stanzas)).toBe('[data-stanza-block="0"], [data-stanza-block="1"]');
  });

  it("opens a strophe heading box, types, takes the heading on [ENTER], in one task", () => {
    const start = snap();
    expect(resolveTarget(step("strophe-heading"), start)).toBe(
      '[data-tour="strophe-heading-btn"][data-strophe-id="0"], [data-strophe-block="0"] [data-tour="strophe-heading"]',
    );
    const opened = snap({ editingHeadingStropheIds: [0], stropheHeadingDrafts: { 0: "" } });
    const typed = snap({ editingHeadingStropheIds: [0], stropheHeadingDrafts: { 0: "The blessed" } });
    const notes = JSON.stringify({ strophes: [{ title: "The blessed" }] });
    const saved = snap({ studyNotes: notes });
    expect(run("strophe-heading", [start, opened])).toEqual([true, false, false]);
    expect(run("strophe-heading", [start, opened, typed])).toEqual([true, true, false]);
    // Enter saves the heading and closes the box.
    expect(run("strophe-heading", [start, opened, typed, saved])).toEqual([true, true, true]);
    expect(step("strophe-heading").placement).toBe("over");
  });

  it("titles the first stanza: click the space, type, press [ENTER]", () => {
    const start = snap();
    expect(resolveTarget(step("stanza-heading"), start)).toBe('[data-tour="stanza-heading"][data-stanza-id="0"]');
    const editing = snap({ stanzaHeadingDraft: "" });
    const typed = snap({ stanzaHeadingDraft: "Stanza One" });
    const headed = snap({ passageProps: { ...passage(), stanzaProps: [{ ...passage().stanzaProps[0], metadata: { title: "Stanza One" } }] } as any });
    expect(run("stanza-heading", [start, editing])).toEqual([true, false, false]);
    expect(run("stanza-heading", [start, editing, typed])).toEqual([true, true, false]);
    expect(run("stanza-heading", [start, editing, typed, headed])).toEqual([true, true, true]);
    expect(labels("stanza-heading", start)[1]).toContain("Stanza One");
  });

  it("selects every “not”, fills them, and closes the picker, in one task", () => {
    const start = snap();
    expect(resolveTarget(step("not-color"), start)).toContain('[data-word-id="1"]');
    expect(resolveBody(step("not-color"), start)).toContain("all 5 of them");
    const some = snap({ selectedWords: nots.slice(0, 3) });
    const all = snap({ selectedWords: nots });
    const open = snap({ selectedWords: nots, studyMetadata: colored(...nots), colorAction: ColorActionType.colorFill });
    const closed = snap({ studyMetadata: colored(...nots) });
    expect(run("not-color", [start, some])).toEqual([false, false, false]);
    expect(run("not-color", [start, all])).toEqual([true, false, false]);
    // Every selected "not" is lit, and the bubble keeps off all of them.
    expect(resolveShow(step("not-color"), all)).toBe(nots.map((x) => `[data-word-id="${x.wordId}"]`).join(", "));
    expect(resolveKeepClear(step("not-color"), start)).toBe(nots.map((x) => `[data-word-id="${x.wordId}"]`).join(", "));
    expect(run("not-color", [start, all, open])).toEqual([true, true, false]);
    expect(run("not-color", [start, all, open, closed])).toEqual([true, true, true]);
    expect(step("not-color").clickOffClosesPicker).toBe(true);
    // Once done, a pause on the whole colored passage, the bubble in the corner.
    expect(step("not-color").advanceWhenDone).toBeFalsy();
    expect(resolveResult(step("not-color"), closed)).toBe('[data-tour="passage-area"]');
    expect(resolvePlacement(step("not-color"), closed, start, true)).toBe("corner");
    expect(resolveDoneText(step("not-color"), closed, start)).toMatch(/^You colored every selected word box: all 5 “not”s \(לא\)/);
    expect(labels("not-color", start)[2]).toMatch(/click anywhere off it/);
  });

  it("ends the Smart Tools card with “Take a look” in a green box", () => {
    expect(resolveBody(step("smart-tools"), snap())).not.toMatch(/Take a look/);
    expect(resolveCallout(step("smart-tools"), snap())).toBe("Take a look, then click Next.");
  });

  it("pauses on the colored passage once every “way” is colored", () => {
    expect(step("way-color").advanceWhenDone).toBeFalsy();
    expect(resolveResult(step("way-color"), snap())).toBe('[data-tour="passage-area"]');
    expect(resolvePlacement(step("way-color"), snap(), snap(), true)).toBe("corner");
    expect(step("way-color").doneText).toMatch(/^You colored every “way” \(דרך\)/);
  });

  it("ends centred on the whole screen", () => {
    expect(resolvePlacement(step("finish"), snap())).toBe("center");
  });

  it("shows the smart tool tabs, to look at only", () => {
    expect(isActionStep(step("smart-tools"))).toBe(false);
    expect(resolveTarget(step("smart-tools"), snap())).toBe(
      ["layer", "structure", "motif", "syntax", "sounds"].map((t) => `[data-tour="tab-${t}"]`).join(", ")
    );
  });

  it("opens Motif, selects the “way” chip, colors every “way”, and closes the picker", () => {
    const motif = { infoPaneAction: InfoPaneActionType.motif };
    expect(resolveTarget(step("way-color"), snap())).toBe('[data-tour="tab-motif"]');
    expect(resolveTarget(step("way-color"), snap(motif))).toContain('[data-tour="motif-chip"][data-strong="1870"]');
    const picked = snap({ ...motif, selectedWords: ways });
    const open = snap({ ...motif, studyMetadata: colored(...ways), selectedWords: ways, colorAction: ColorActionType.colorFill });
    expect(run("way-color", [snap(), snap(motif), picked])).toEqual([true, true, false, false]);
    expect(run("way-color", [snap(), snap(motif), picked, open, snap({ ...motif, studyMetadata: colored(...ways) })])).toEqual([true, true, true, true]);
    // Each selected "way" is lit, and the bubble keeps off all of them.
    expect(resolveShow(step("way-color"), picked)).toBe(ways.map((x) => `[data-word-id="${x.wordId}"]`).join(", "));
    expect(resolveKeepClear(step("way-color"), snap())).toBe(ways.map((x) => `[data-word-id="${x.wordId}"]`).join(", "));
    expect(labels("way-color")[3]).toMatch(/click anywhere off it/);
  });

  it("opens Syntax and Verb Conjugations and turns Smart Highlight on, with no step to undo it", () => {
    const syntax = { infoPaneAction: InfoPaneActionType.syntax };
    const opened = snap({ ...syntax, openSyntaxSections: ["verb-conjugations"] });
    const on = snap({ ...syntax, openSyntaxSections: ["verb-conjugations"], activeHighlights: { syntax: "verb-conjugations" } });
    expect(resolveTarget(step("verb-conjugations"), snap())).toBe('[data-tour="tab-syntax"]');
    expect(labels("verb-conjugations")).toEqual(["Open the Syntax tab", "Open Verb Conjugations", "Click Smart Highlight"]);
    expect(run("verb-conjugations", [snap(), snap(syntax), opened])).toEqual([true, true, false]);
    expect(run("verb-conjugations", [snap(), snap(syntax), opened, on])).toEqual([true, true, true]);
    // Once the highlight is on, the whole workspace is lit, and the whole Verb Conjugations section.
    const VERBS = '[data-tour="passage-area"], [data-tour="syntax-section-block"][data-section-id="verb-conjugations"]';
    const twoStanzas = snap({ ...syntax, passageProps: passage({ split: true, stanzas: true }) as any, activeHighlights: { syntax: "verb-conjugations" } });
    expect(resolveShow(step("verb-conjugations"), twoStanzas)).toBe(VERBS);
    expect(resolveResult(step("verb-conjugations"), on)).toBe(VERBS);
    expect(resolvePlacement(step("verb-conjugations"), on, on, true)).toBe("corner");
    expect(resolveShow(step("verb-conjugations"), opened)).toBeUndefined();
    // The warning comes only once the colors have been replaced, in the done message.
    expect(resolveBody(step("verb-conjugations"), on)).not.toMatch(/replace/);
    expect(step("verb-conjugations").doneText).toMatch(/replaced your earlier colors.*Clear Highlight/);
  });

  it("doesn't count Word Information opened before “does walk” is selected", () => {
    // Opened with nothing selected (it shows nothing): neither item ticks.
    expect(run("word-info", [snap(), snap({ wordInfoOpen: true })])).toEqual([false, false]);
    // Then the word selected: both.
    expect(run("word-info", [snap(), snap({ wordInfoOpen: true }), snap({ selectedWords: [WORDS.walk], wordInfoOpen: true })])).toEqual([true, true]);
  });

  it("names the “way” chip as it reads: דרך when the passage is in Hebrew", () => {
    expect(resolveLabel(stepChecks(step("way-color"))[1], snap())).toBe("Select every “way” (דרך): click the “way” chip");
    expect(resolveLabel(stepChecks(step("way-color"))[1], snap({ languageMode: LanguageMode.Hebrew }))).toBe("Select every “way” (דרך): click the “דרך” chip");
  });

  it("selects “does walk” and opens Word Information", () => {
    expect(resolveTarget(step("word-info"), snap())).toBe('[data-word-id="2"], [data-tour="word-info"]');
    expect(resolveKeepClear(step("word-info"), snap())).toBe('[data-word-id="2"]');
    const picked = snap({ selectedWords: [WORDS.walk] });
    expect(run("word-info", [snap(), picked, snap({ selectedWords: [WORDS.walk], wordInfoOpen: true })])).toEqual([true, true]);
  });

  it("takes a tick away when the user undoes it before moving on", () => {
    const start = snap();
    const all = snap({ selectedWords: nots });
    const none = snap();
    // Every "not" selected, then let go of (two readings, as the tour reads a few times a second).
    expect(run("not-color", [start, all])).toEqual([true, false, false]);
    expect(run("not-color", [start, all, none])).toEqual([true, false, false]);
    expect(run("not-color", [start, all, none, none])).toEqual([false, false, false]);
    // Selected again: ticked again.
    expect(run("not-color", [start, all, none, none, all])).toEqual([true, false, false]);
  });

  it("keeps a tick once the user has moved past it, or when the next step briefly clears it", () => {
    const on = snap();
    const off = snap({ boxStyle: BoxDisplayStyle.noBox });
    // Turning the boxes back on undoes "off", but "on" is ticked: both stay.
    expect(run("boxes-toggle", [on, off, on, on, on])).toEqual([true, true]);
    // The "not"s colored (the next item) while none is selected any more: the first stays ticked.
    const start = snap();
    const all = snap({ selectedWords: nots });
    const filled = snap({ studyMetadata: colored(...nots), colorAction: ColorActionType.colorFill });
    expect(run("not-color", [start, all, filled, filled])).toEqual([true, true, false]);
  });

  it("makes a new layer, sees it start clean, then switches back to Default", () => {
    const def = { id: 0, name: "Default" } as any;
    const mine = { id: 1, name: "Observations" } as any;
    const layers = InfoPaneActionType.layers;
    const begin = snap({ layers: [def] });
    const tab = snap({ layers: [def], infoPaneAction: layers });
    const plus = snap({ layers: [def], infoPaneAction: layers, newLayerDraft: "" });
    const typed = snap({ layers: [def], infoPaneAction: layers, newLayerDraft: "Observations" });
    const made = snap({ layers: [def, mine], activeLayerId: 1, infoPaneAction: layers });
    const back = snap({ layers: [def, mine], activeLayerId: 0, infoPaneAction: layers });
    expect(labels("layers-tab", begin)).toEqual([
      "Open the Layer tab",
      "Click + to create a new layer",
      "Give the layer a name, for example “Observations”",
      "Press [ENTER]",
      // "Default" bold and underlined (see controlChips).
      "Click the “__Default__” layer to switch back",
    ]);
    expect(run("layers-tab", [begin, tab, plus, typed])).toEqual([true, true, true, false, false]);
    expect(run("layers-tab", [begin, tab, plus, typed, made])).toEqual([true, true, true, true, false]);
    expect(run("layers-tab", [begin, tab, plus, typed, made, back])).toEqual([true, true, true, true, true]);
    // The target moves from the tab, to +, to the Default layer.
    expect(resolveTarget(step("layers-tab"), begin, begin)).toBe('[data-tour="tab-layer"]');
    expect(resolveTarget(step("layers-tab"), tab, begin)).toBe('[data-tour="new-layer"]');
    expect(resolveTarget(step("layers-tab"), made, begin)).toBe('[data-tour="layer-card"][data-layer-id="0"]');
    // On the new layer, the whole workspace and both layers are lit.
    expect(resolveShow(step("layers-tab"), made, begin)).toBe('[data-tour="passage-area"], all:[data-tour="layer-card"]');
    expect(resolveShow(step("layers-tab"), back, begin)).toBeUndefined();
    expect(resolveBody(step("layers-tab"), begin)).toMatch(/^Layers save your work/);
    // After Enter: a green box says what happened, and the bubble moves to the corner.
    expect(resolveCallout(step("layers-tab"), tab, begin)).toBeUndefined();
    expect(resolveCallout(step("layers-tab"), made, begin)).toMatch(/^You created a new layer! It kept the strophe and stanza divisions but none of the colors/);
    expect(resolveCallout(step("layers-tab"), made, begin)).toMatch(/click the “__Default__” layer to switch back/);
    // On the new layer, a click elsewhere makes the Default layer glow.
    expect(resolveMissGlow(step("layers-tab"), tab, begin)).toBeUndefined();
    expect(resolveMissGlow(step("layers-tab"), made, begin)).toBe('[data-tour="layer-card"][data-layer-id="0"]');
    expect(resolveMissGlow(step("layers-tab"), back, begin)).toBeUndefined();
    expect(resolvePlacement(step("layers-tab"), tab, begin)).toBe("near");
    expect(resolvePlacement(step("layers-tab"), made, begin)).toBe("corner");
    expect(resolveDoneText(step("layers-tab"), back, begin)).toMatch(/saved to the Default layer/);
  });
});

describe("buildTourSnapshot", () => {
  it("reads structure from the passage", () => {
    const s = buildTourSnapshot(sources({ passageProps: passage({ split: true }) as any }));
    expect(s.stropheCount).toBe(2);
    expect(s.stanzaCount).toBe(1);
    expect(s.lineCount).toBe(4);
    expect(s.strophes.map((sp) => sp.firstVerse)).toEqual([1, 4]);
  });

  it("finds strophe headings in any layer", () => {
    const notes = JSON.stringify({ main: "", layerStrophes: { "0": [{ title: "" }, { title: "The righteous" }] } });
    expect(buildTourSnapshot(sources({ studyNotes: notes })).anyStropheHeading).toBe(true);
    expect(buildTourSnapshot(sources({ studyNotes: "not json" })).anyStropheHeading).toBe(false);
  });
});
