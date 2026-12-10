import { BoxDisplayStyle, InfoPaneActionType, LanguageMode } from "@/lib/types";
import {
  INFO_PANE,
  PASSAGE_AREA,
  allColored,
  allSelected,
  both,
  eachWord,
  firstLine,
  firstLineEverywhere,
  firstWordOfVerse,
  quoted,
  selected,
  stanzaBlock,
  stropheBlock,
  stropheSelector,
  stropheStartingAt,
  wordSelector,
  wordsWithStrong,
  type TourDefinition,
  type TourSnapshot,
  type TourStep,
} from "./tour";

/*
  The guided tour for the Psalm 1 tutorial, the "Orientation":
  the study screen and the data behind each word, structure, colors, the smart tools and layers, in the
  order of the teaching outline. One word or button per step, the result lit
  up in green with a tick, and Continue to move on.
*/

/** Strong's numbers of the words the tour points at. */
const NOT = 3808; // lo', "not" (verse 1 three times, then verses 3, 4 and 5)
const WAY = 1870; // derek, "way" (verse 1 once, verse 6 twice)
const WALK = 1980; // halak, "does walk" (verse 1)

const FILL = '[data-tour="fill-color"]';
const NEW_STROPHE = '[data-tour="structure-newStrophe"]';
const NEW_STANZA = '[data-tour="structure-newStanza"]';
const WORD_INFO = '[data-tour="word-info"]';
const TAB_MOTIF = '[data-tour="tab-motif"]';
const TAB_SYNTAX = '[data-tour="tab-syntax"]';
const TAB_LAYER = '[data-tour="tab-layer"]';
const NEW_LAYER = '[data-tour="new-layer"]';
// "all:": every layer, not just the first (the new one and Default).
const LAYER_CARDS = 'all:[data-tour="layer-card"]';
/** The smart tool tabs, lit together. */
const SMART_TOOL_TABS = ["layer", "structure", "motif", "syntax", "sounds"].map((t) => `[data-tour="tab-${t}"]`).join(", ");
const SELECT_REPEATS = '[data-tour="select-repeats"]';
const BORDER = '[data-tour="border-color"]';
const FONT = '[data-tour="font-color"]';
const COLOR_BUTTONS = [FILL, BORDER, FONT].join(", ");
/** The swatches that open under a color button (desktop and tablet), lit with it so the bubble keeps clear. */
// (Its card, inside react-color's wider box.)
// "fit:": just the swatches, not the wider card around them.
const PICKER = 'fit:[data-tour="color-picker"] .swatches-picker > div';
const VERB_CONJUGATIONS = "verb-conjugations";
/** The Verb Conjugations section in the Syntax panel, its chips and all. */
const VERB_SECTION = `[data-tour="syntax-section-block"][data-section-id="${VERB_CONJUGATIONS}"]`;

/** "not" in verse 1: the word to double-click. */
const firstNot = (s: TourSnapshot) => wordsWithStrong(s, NOT)[0];
const nots = (s: TourSnapshot) => wordsWithStrong(s, NOT);
const ways = (s: TourSnapshot) => wordsWithStrong(s, WAY);
/** Some "not" selected with a plain click, but not all of them (and not yet colored). */
export const clickedOneNot = (s: TourSnapshot) => {
  const all = nots(s);
  return all.some((w) => s.selectedWordIds.includes(w.wordId)) && !allSelected(s, all) && !allColored(s, all);
};
const walk = (s: TourSnapshot) => wordsWithStrong(s, WALK)[0];
/** The strophe that starts at verse 4, else the second strophe. */
const verseFourStrophe = (s: TourSnapshot) => stropheStartingAt(s, firstWordOfVerse(s, 4)) ?? s.strophes[1];
const firstStrophe = (s: TourSnapshot) => s.strophes[0];
const firstStanza = (s: TourSnapshot) => s.stanzas[0];
/** A layer was added since the step began. */
const madeLayer = (s: TourSnapshot, start: TourSnapshot) => s.layerCount > start.layerCount;
/** The new layer is the one showing. */
const onNewLayer = (s: TourSnapshot, start: TourSnapshot) => madeLayer(s, start) && s.activeLayerId !== start.activeLayerId;
/** The layer the step began on (normally "Default"). */
const layerName = (start: TourSnapshot) => start.layers.find((l) => l.id === start.activeLayerId)?.name ?? "Default";
/** "once", "twice", "three times"… */
const times = (n: number) =>
  n === 1 ? "once" : n === 2 ? "twice" : `${["three", "four", "five", "six", "seven", "eight", "nine", "ten"][n - 3] ?? n} times`;
/** The "way" chip as it reads: the Hebrew word when the passage is in Hebrew. */
const wayChip = (s: TourSnapshot) => (s.languageMode === LanguageMode.Hebrew ? "“דרך”" : "“way”");
const noteOpen = (s: TourSnapshot, stropheId: number | undefined) =>
  stropheId !== undefined && s.openNoteStropheIds.includes(stropheId);

export const ORIENTATION_TOUR_ID = "orientation-ps1-v2";

export const ORIENTATION_TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    section: "Welcome",
    title: "Orientation",
    body:
      "This orientation introduces the study screen using Psalm 1. This is a practice copy: try anything you like, nothing you change is saved. Each step tells you what to do and waits until you have done it.",
  },

  // I. Study screen
  {
    id: "word-boxes",
    section: "Study screen",
    target: firstLine,
    title: "What are word boxes?",
    lead: "One word box equals one Hebrew word.",
    body:
      "These word boxes are an English rendition of the Hebrew text. They make closer observations possible, right down to the word unit, because the Hebrew **word count** and **word order** are preserved.",
  },
  {
    id: "boxes-toggle",
    reviewLabel: "Turn the word boxes off and on",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Study screen",
    target: '[data-tour="boxes"]',
    title: "Word boxes can be turned off",
    body: "Word boxes can be toggled off and on, to read the English as plain text. The rest of the orientation uses the boxes.",
    checks: [
      { label: "Turn the word boxes off: click the box button", isDone: (s) => s.boxStyle === BoxDisplayStyle.noBox },
      { label: "Turn them back on: click the box button again", isDone: (s) => s.boxStyle === BoxDisplayStyle.box },
    ],
    // The first two words stay lit, so the change can be seen as it happens.
    show: (s) => s.words.slice(0, 2).map((w) => wordSelector(w)).join(", ") || undefined,
    result: firstLineEverywhere,
  },
  {
    id: "word-info",
    reviewLabel: "See the data behind a word box",
    doneText: "This is the Hebrew behind the gloss: the word, its transliteration, its grammar and its Strong’s number. The Smart Tools, later on, find patterns with this data.",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Study screen",
    target: (_s, start) => both(wordSelector(walk(start)), WORD_INFO),
    // Clear of the word and of Word Information (the target's pieces).
    keepClear: (_s, start) => wordSelector(walk(start)),
    title: "The data behind the word boxes",
    body:
      "Each word box holds one Hebrew word and the data behind it. “Does walk”, for example, is two English words but one Hebrew word, הלך.",
    checks: [
      // Only with that word selected: Word Information opened first (with
      // nothing selected) shows nothing, and doesn't count.
      { label: (_s, start) => `Click ${quoted(walk(start))} in verse 1 to select it`, isDone: (s, start) => selected(s, walk(start)) },
      { label: "Open Word Information", isDone: (s, start) => s.wordInfoOpen && selected(s, walk(start)) },
    ],
    result: "#word-information-bar",
    phone: {
      target: (_s, start) => both(wordSelector(walk(start)), '[data-tour="word-info"]'),
      checks: [
        { label: (_s, start) => `Tap ${quoted(walk(start))} in verse 1 to select it`, isDone: (s, start) => selected(s, walk(start)) },
        { label: "Tap Info in the bar at the bottom to see its data", isDone: (s, start) => s.wordInfoOpen && selected(s, walk(start)) },
      ],
      result: '[data-tour="word-info-sheet"]',
    },
  },
  {
    id: "parallel-views",
    onStart: { clearSelection: true },
    section: "Study screen",
    target: '[data-tour="language-switcher"]',
    title: "Hebrew and translations",
    // Continue in Hebrew shows the Hebrew in place of the English gloss for
    // the rest of the tutorial (the bubble keeps to the passage's open side).
    choices: [
      { label: "Continue in English", language: "english" },
      { label: "Continue in Hebrew", language: "hebrew" },
    ],
    callout: "Choose how to see the passage for the rest of the orientation. The instructions stay in English either way.",
    body:
      "The passage can also be viewed in Hebrew, or in parallel with the Hebrew or a translation, using these buttons. Note: a translation can’t be matched word for word to the Hebrew, so most of the Smart Tools work only with the word boxes.",
  },

  // II. Structure
  {
    id: "structure-explain",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Structure",
    target: (s) => stanzaBlock(firstStanza(s)),
    title: "What are lines, strophes and stanzas?",
    body:
      "In this passage, the structure has lines, strophes and stanzas. A line is one row of word boxes, a strophe is a group of lines that belong together, and a stanza is a group of strophes.",
  },
  {
    id: "v4-new-strophe",
    reviewLabel: "Create a new strophe",
    doneText: "Verses 1–3 and 4–6 are now separate strophes. The psalm’s turn from the righteous to the wicked now shows in its layout.",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Structure",
    target: (_s, start) => both(wordSelector(firstWordOfVerse(start, 4)), NEW_STROPHE),
    controls: NEW_STROPHE,
    title: "Try creating a new strophe",
    // The description stays put; what responds to the user's steps is in the green box.
    body: "Verse 4 turns from the righteous to the wicked. A new strophe starts at the selected word.",
    callout: (s, start) =>
      selected(s, firstWordOfVerse(start, 4)) ? "Nice, the yellow outline shows the word you’ve selected." : undefined,
    checks: [
      {
        label: (_s, start) => `Click ${quoted(firstWordOfVerse(start, 4))}, the first word of verse 4`,
        isDone: (s, start) => selected(s, firstWordOfVerse(start, 4)) || !!stropheStartingAt(s, firstWordOfVerse(s, 4)),
      },
      { label: "Click New strophe", isDone: (s) => !!stropheStartingAt(s, firstWordOfVerse(s, 4)) },
    ],
    // Both strophes (verses 1–6), so the new one is seen beside the old.
    result: (s) => {
      const sp = stropheStartingAt(s, firstWordOfVerse(s, 4));
      const st = sp ? s.stanzas.find((x) => x.stropheIds.includes(sp.stropheId)) : undefined;
      return stanzaBlock(st) ?? stropheBlock(sp);
    },
  },
  {
    id: "stanza-new",
    reviewLabel: "Create a new stanza",
    doneText: "Strophe 2 now stands as a stanza of its own. Stanzas group strophes into the text’s larger movements.",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Structure",
    // Once strophe 2 is selected, lit a little beyond it, so its yellow outline shows in full.
    target: (s, start) => {
      const sp = verseFourStrophe(start);
      const picked = !!sp && s.selectedStropheIds.includes(sp.stropheId);
      const block = stropheBlock(sp);
      return both(picked && block ? `outset:${block}` : stropheSelector(sp), NEW_STANZA);
    },
    controls: NEW_STANZA,
    // Clear of every strophe, so the strophe selector can be reached.
    keepClear: "all:[data-strophe-block]",
    title: "Try creating a new stanza",
    body: "The icon at the strophe’s corner is a strophe selector: it selects a whole strophe at once. Strophes can be grouped into stanzas.",
    callout: (s, start) => {
      const sp = verseFourStrophe(start);
      return sp && s.selectedStropheIds.includes(sp.stropheId)
        ? "Nice, the yellow outline shows the whole strophe is selected. New stanza makes it a stanza of its own: verses 1–3 and verses 4–6."
        : undefined;
    },
    checks: [
      {
        label: "Select strophe 2: click its strophe selector",
        isDone: (s, start) => {
          const sp = verseFourStrophe(start);
          return (!!sp && s.selectedStropheIds.includes(sp.stropheId)) || s.stanzas.some((st) => st.firstVerse === 4);
        },
      },
      { label: "Click New stanza", isDone: (s) => s.stanzas.some((st) => st.firstVerse === 4) },
    ],
    // Both stanzas (verses 1–6).
    result: (s) => s.stanzas.map((st) => stanzaBlock(st)).filter(Boolean).join(", ") || undefined,
  },
  {
    // Opening the note, typing in it and closing it are one task, so the note
    // can be typed in as soon as it opens.
    id: "strophe-heading",
    reviewLabel: "Give a strophe a heading",
    doneText: "Your heading now labels the strophe, so the shape of the psalm can be read at a glance.",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Headings",
    target: (_s, start) => {
      const sp = firstStrophe(start);
      return sp
        ? `[data-tour="strophe-note-open"][data-strophe-id="${sp.stropheId}"], [data-strophe-block="${sp.stropheId}"] [data-tour="strophe-note"]`
        : undefined;
    },
    title: "You can give strophes headings",
    body: "The first line of a strophe’s note is its heading. Once the note is closed, the heading shows above the strophe.",
    checks: [
      { label: "Open strophe 1’s note: click the note button", isDone: (s, start) => noteOpen(s, firstStrophe(start)?.stropheId) || s.titledNoteStropheIds.length > 0 },
      { label: "Type a heading, for example “The righteous”", isDone: (s) => s.titledNoteStropheIds.length > 0 },
      {
        label: "Close the note: click the note button again",
        isDone: (s, start) => s.titledNoteStropheIds.length > 0 && !noteOpen(s, firstStrophe(start)?.stropheId),
      },
    ],
    result: (_s, start) => stropheBlock(firstStrophe(start)),
    // Over the second stanza, so the bubble stays put as the note opens.
    placement: "over",
    bubbleOver: (_s, start) => stanzaBlock(start.stanzas[1]),
  },
  {
    id: "stanza-heading",
    reviewLabel: "Give a stanza a heading",
    doneText: "The stanza is named. With strophe and stanza headings, the psalm’s structure reads like an outline.",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Headings",
    target: (_s, start) => {
      const st = firstStanza(start);
      return st ? `[data-tour="stanza-title"][data-stanza-id="${st.stanzaId}"]` : '[data-tour="stanza-title"]';
    },
    title: "You can give stanzas headings",
    body: "Stanzas have headings too, in the space just above a stanza’s first strophe (it reads “Add stanza title…”).",
    checks: [
      { label: "Click “Add stanza title…” above stanza 1", isDone: (s) => s.editingStanzaTitle || s.anyStanzaTitle },
      { label: "Type a heading, for example “Stanza One”", isDone: (s) => !!s.stanzaTitleDraft.trim() || s.anyStanzaTitle },
      { label: "Press [ENTER]", isDone: (s) => s.anyStanzaTitle },
    ],
    // The title itself (the whole stanza would scroll it off screen).
    result: (s) => {
      const st = firstStanza(s);
      return st ? `[data-tour="stanza-title"][data-stanza-id="${st.stanzaId}"]` : stanzaBlock(st);
    },
  },

  // III. Color tools
  {
    id: "colors-explain",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Color tools",
    target: COLOR_BUTTONS,
    title: "Here are your color tools",
    body:
      "Sela includes a variety of color tools to help keep track of observations: fill, border and font color. Every word unit and strophe can be selected and colored.",
    phone: {
      target: undefined,
      body:
        "Sela includes a variety of color tools to help keep track of observations: fill, border and font color. Select words or a strophe, and Color appears in the bar at the bottom.",
    },
  },
  {
    id: "not-color",
    reviewLabel: "Color every “not” (לא)",
    // Once colored, a pause: the whole passage lit, and the bubble in the corner.
    doneText: (_s, start) =>
      `You colored every selected word box: all ${nots(start).length} “not”s (לא) now share one color. The run of negatives stands out: the blessed man is first described by what he does not do.`,
    donePlacement: "corner",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Color tools",
    target: (_s, start) => both(wordSelector(firstNot(start)), `${FILL}, ${PICKER}`),
    controls: FILL,
    // Every "not" lit once selected, and the bubble kept off all of them.
    show: (s) => eachWord(nots(s).filter((w) => s.selectedWordIds.includes(w.wordId))),
    keepClear: (_s, start) => eachWord(nots(start)),
    title: "Color every “not”",
    body: (_s, start) =>
      `“Not” is one Hebrew word, לא. Every place it appears can be selected at once (all ${nots(start).length} of them) and colored together.`,
    checks: [
      {
        // A single click selects only the one "not": "double-click" pulses to say so.
        label: (s, start) => `Select every “not” (לא): ${clickedOneNot(s) ? "!!double-click!!" : "double-click"} ${quoted(firstNot(start))} in verse 1`,
        isDone: (s) => allSelected(s, nots(s)) || allColored(s, nots(s)) },
      { label: "Fill them: click Fill color and pick a color", isDone: (s) => allColored(s, nots(s)) },
      { label: "Close the picker: click anywhere off it", isDone: (s) => allColored(s, nots(s)) && !s.colorPickerOpen },
    ],
    clickOffClosesPicker: true,
    phone: {
      target: (_s, start) => both(wordSelector(firstNot(start)), `${SELECT_REPEATS}, [data-tour="dock-color"]`),
      allow: SELECT_REPEATS,
      checks: [
        { label: (_s, start) => `Select every “not” (לא): tap ${quoted(firstNot(start))} in verse 1, then Select repeats`, isDone: (s) => allSelected(s, nots(s)) || allColored(s, nots(s)) },
        { label: "Fill them: tap Color and pick a fill color", isDone: (s) => allColored(s, nots(s)) },
        { label: "Close the colors: tap Done", isDone: (s) => allColored(s, nots(s)) && !s.colorPickerOpen },
      ],
    },
    result: PASSAGE_AREA,
  },

  // IV. Smart tools
  {
    id: "smart-tools",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Smart Tools",
    target: SMART_TOOL_TABS,
    title: "What are Smart Tools?",
    body:
      "The Smart Tools live under these tabs: Layer, Structure, Motif, Syntax and Sounds. Drawing on the data in each word box, they help explore Hebrew literary and linguistic patterns in the text.",
    callout: "Take a look, then click Next.",
  },
  {
    id: "way-color",
    reviewLabel: "Color every “way” (דרך) with Motif",
    doneText: "You colored every “way” (דרך). A second thread of color now runs through the psalm, framing it from verse 1 to its last line.",
    donePlacement: "corner",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Smart Tools",
    target: (s) =>
      s.infoPaneAction === InfoPaneActionType.motif
        ? `[data-tour="motif-chip"][data-strong="${WAY}"], ${COLOR_BUTTONS}, ${PICKER}`
        : TAB_MOTIF,
    controls: FILL,
    // Every "way" lit once the chip selects them, and the bubble kept off them.
    show: (s) => eachWord(ways(s).filter((w) => s.selectedWordIds.includes(w.wordId))),
    keepClear: (_s, start) => eachWord(ways(start)),
    title: "Try the Motif Smart Tools",
    body: (_s, start) =>
      `Motif lists the Hebrew words that appear more than once, the most frequent first. Each chip selects every place its word appears. This one is “way” (דרך), which appears ${times(ways(start).length)} in the psalm.`,
    checks: [
      { label: "Open the Motif tab", isDone: (s) => s.infoPaneAction === InfoPaneActionType.motif || allColored(s, ways(s)) },
      { label: (s) => `Select every “way” (דרך): click the ${wayChip(s)} chip`, isDone: (s) => allSelected(s, ways(s)) || allColored(s, ways(s)) },
      { label: "Use Fill color, Border color or Font color", isDone: (s) => allColored(s, ways(s)) },
      { label: "Close the picker: click anywhere off it", isDone: (s) => allColored(s, ways(s)) && !s.colorPickerOpen },
    ],
    clickOffClosesPicker: true,
    phone: {
      checks: [
        { label: "Open Motif in the bar at the bottom", isDone: (s) => s.infoPaneAction === InfoPaneActionType.motif || allColored(s, ways(s)) },
        { label: (s) => `Select every “way” (דרך): tap the ${wayChip(s)} chip`, isDone: (s) => allSelected(s, ways(s)) || allColored(s, ways(s)) },
        { label: "Color them: tap Color and choose any color", isDone: (s) => allColored(s, ways(s)) },
        { label: "Close the colors: tap Done", isDone: (s) => allColored(s, ways(s)) && !s.colorPickerOpen },
      ],
    },
    result: PASSAGE_AREA,
  },
  {
    id: "verb-conjugations",
    reviewLabel: "Highlight Verb Conjugations",
    // Only once Smart Highlight is on: it replaced the earlier colors, and
    // Clear Highlight would bring them back (no step to undo it).
    doneText:
      "Each verb form now has its own color. Smart Highlight replaced your earlier colors, “not” and “way” among them. To bring them back, click Clear Highlight.",
    onStart: { clearSelection: true },
    section: "Smart Tools",
    target: (s) =>
      s.infoPaneAction === InfoPaneActionType.syntax
        ? `[data-tour="syntax-section"][data-section-id="${VERB_CONJUGATIONS}"], [data-tour="syntax-smart-highlight"][data-highlight-id="${VERB_CONJUGATIONS}"]`
        : TAB_SYNTAX,
    // Once Smart Highlight is on, the whole workspace is lit to see its colors,
    // with the bubble in the corner.
    // (The Verb Conjugations section too, its chips beside the colors they gave.)
    show: (s) => (s.activeHighlights.syntax === VERB_CONJUGATIONS ? `${PASSAGE_AREA}, ${VERB_SECTION}` : undefined),
    donePlacement: "corner",
    title: "Try Verb Conjugations in the Syntax Smart Tools",
    body:
      "Syntax groups the passage’s words by grammar. Verb Conjugations covers one Hebrew feature: the verb’s conjugation, such as perfect or imperfect. Each chip is one form, with how often it appears, and Smart Highlight gives every chip its own high-contrast color.",
    checks: [
      {
        label: "Open the Syntax tab",
        isDone: (s) => s.infoPaneAction === InfoPaneActionType.syntax || s.activeHighlights.syntax === VERB_CONJUGATIONS,
      },
      { label: "Open Verb Conjugations", isDone: (s) => s.openSyntaxSections.includes(VERB_CONJUGATIONS) },
      { label: "Click Smart Highlight", isDone: (s) => s.activeHighlights.syntax === VERB_CONJUGATIONS },
    ],
    result: `${PASSAGE_AREA}, ${VERB_SECTION}`,
  },
  // V. Layers
  {
    // Open the tab, make a layer, see it start clean, then go back to the
    // first layer and find the colors still there.
    id: "layers-tab",
    reviewLabel: "Create a layer and switch back",
    doneText: (_s, start) =>
      `Your colors are back: they were saved to the ${layerName(start)} layer all along. Click any layer to switch between your readings of the text.`,
    onStart: { clearSelection: true },
    section: "Layers",
    target: (s, start) => {
      if (s.infoPaneAction !== InfoPaneActionType.layers) return TAB_LAYER;
      if (!madeLayer(s, start)) return NEW_LAYER;
      return `[data-tour="layer-card"][data-layer-id="${start.activeLayerId}"]`;
    },
    // On the new layer, the whole workspace is lit to see what it kept, with
    // the bubble in the corner and a green box saying what happened.
    // (Both layers lit too: the one just made and the one to switch back to.)
    show: (s, start) => (onNewLayer(s, start) ? `${PASSAGE_AREA}, ${LAYER_CARDS}` : undefined),
    placement: (s, start) => (onNewLayer(s, start) ? "corner" : "near"),
    donePlacement: "corner",
    title: "What are layers?",
    body: "Layers save your work: each one saves its own strophe and stanza divisions, colors and notes. Start a new layer to try a different reading without losing the one you have.",
    callout: (s, start) =>
      onNewLayer(s, start)
        ? `You created a new layer! It kept the strophe and stanza divisions but none of the colors, so you can start a fresh reading.\nTake a look, then click the “__${layerName(start)}__” layer to switch back.`
        : undefined,
    // On the new layer, a click on the wrong layer makes the one to go back to glow.
    missGlow: (s, start) => (onNewLayer(s, start) ? `[data-tour="layer-card"][data-layer-id="${start.activeLayerId}"]` : undefined),
    checks: [
      { label: "Open the Layer tab", isDone: (s, start) => s.infoPaneAction === InfoPaneActionType.layers || madeLayer(s, start) },
      { label: "Click + to create a new layer", isDone: (s, start) => s.creatingLayer || madeLayer(s, start) },
      { label: "Give the layer a name, for example “Observations”", isDone: (s, start) => !!s.newLayerDraft.trim() || madeLayer(s, start) },
      { label: "Press [ENTER]", isDone: (s, start) => madeLayer(s, start) },
      {
        label: (_s, start) => `Click the “__${layerName(start)}__” layer to switch back`,
        isDone: (s, start) => madeLayer(s, start) && s.activeLayerId === start.activeLayerId,
      },
    ],
    result: PASSAGE_AREA,
  },

  // VI. Closing
  {
    id: "finish",
    section: "Done",
    title: "You’re all set!",
    body: "You’ve tried each of Sela’s core tools. What would you like to do next?",
    placement: "center",
  },
];

export const ORIENTATION_TOUR: TourDefinition = {
  id: ORIENTATION_TOUR_ID,
  steps: ORIENTATION_TOUR_STEPS,
  finish: "next",
};
