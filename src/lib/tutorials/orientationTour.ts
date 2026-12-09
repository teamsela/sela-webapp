import { BoxDisplayStyle, InfoPaneActionType } from "@/lib/types";
import {
  INFO_PANE,
  PASSAGE_AREA,
  allColored,
  allSelected,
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
  The guided tour for the Psalm 1 tutorial, "Orienting to the Interface":
  the study screen, structure, colors, the smart tools and layers, in the
  order of the teaching outline. One word or button per step, the result lit
  up in green with a tick, and Continue to move on.
*/

/** Strong's numbers of the words the tour points at. */
const NOT = 3808; // lo', "not" (verse 1 three times, then verses 3, 4 and 5)
const WAY = 1870; // derek, "way" (verse 1 once, verse 6 twice)
const WALK = 1980; // halak, "does walk" (verse 1)

const FILL = '[data-tour="fill-color"]';
const SELECT_REPEATS = '[data-tour="select-repeats"]';
const BORDER = '[data-tour="border-color"]';
const FONT = '[data-tour="font-color"]';
const COLOR_BUTTONS = [FILL, BORDER, FONT].join(", ");
/** The swatches that open under a color button (desktop and tablet), lit with it so the bubble keeps clear. */
// (Its card, inside react-color's wider box.)
const PICKER = '[data-tour="color-picker"] .swatches-picker > div';
const VERB_CONJUGATIONS = "verb-conjugations";

/** "not" in verse 1: the word to double-click. */
const firstNot = (s: TourSnapshot) => wordsWithStrong(s, NOT)[0];
const nots = (s: TourSnapshot) => wordsWithStrong(s, NOT);
const ways = (s: TourSnapshot) => wordsWithStrong(s, WAY);
const walk = (s: TourSnapshot) => wordsWithStrong(s, WALK)[0];
/** The strophe that starts at verse 4, else the second strophe. */
const verseFourStrophe = (s: TourSnapshot) => stropheStartingAt(s, firstWordOfVerse(s, 4)) ?? s.strophes[1];
const firstStrophe = (s: TourSnapshot) => s.strophes[0];
const firstStanza = (s: TourSnapshot) => s.stanzas[0];
const noteOpen = (s: TourSnapshot, stropheId: number | undefined) =>
  stropheId !== undefined && s.openNoteStropheIds.includes(stropheId);

export const ORIENTATION_TOUR_ID = "orientation-ps1-v2";

export const ORIENTATION_TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    section: "Welcome",
    title: "Orienting to the interface",
    body:
      "This tutorial introduces the study screen using Psalm 1. This is a practice copy: try anything you like, nothing you change is saved. Each step tells you what to do and waits until you have done it.",
  },

  // I. Study screen
  {
    id: "word-boxes",
    section: "Study screen",
    target: firstLine,
    title: "What are word boxes?",
    body:
      "These word boxes are an English rendition of the Hebrew text. They make closer observations possible, right down to the word unit, because the Hebrew word count and word order are preserved.",
  },
  {
    id: "boxes-off",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Study screen",
    target: '[data-tour="boxes"]',
    title: "The boxes can be turned off",
    body: "Word boxes can be toggled off and on, to read the English as plain text.",
    action: "Click the box button to turn them off.",
    isDone: (s) => s.boxStyle === BoxDisplayStyle.noBox,
    result: firstLine,
  },
  {
    id: "boxes-on",
    section: "Study screen",
    target: '[data-tour="boxes"]',
    title: "And back on",
    body: "The rest of the tutorial uses the boxes.",
    action: "Click the box button again to bring them back.",
    isDone: (s) => s.boxStyle === BoxDisplayStyle.box,
    result: firstLineEverywhere,
  },
  {
    id: "parallel-views",
    section: "Study screen",
    target: '[data-tour="language-switcher"]',
    title: "Hebrew and translations",
    body:
      "The passage can also be viewed in parallel with the Hebrew or a translation, using these buttons. Note: in a translation, it is not possible to completely tag each word to a Hebrew correspondence.",
  },

  // II. Structure
  {
    id: "structure-explain",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Structure",
    target: (s) => stanzaBlock(firstStanza(s)),
    title: "What are lines, strophes, and stanzas?",
    body:
      "In this passage, the structure has lines, strophes, and stanzas. A line is one row of word boxes, a strophe is a group of lines that belong together, and a stanza is a group of strophes.",
  },
  {
    id: "v4-word",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Structure",
    target: (_s, start) => wordSelector(firstWordOfVerse(start, 4)),
    title: "Try creating a new strophe",
    body: "Verse 4 turns from the righteous to the wicked. A new strophe starts at the selected word.",
    action: (_s, start) => `Click ${quoted(firstWordOfVerse(start, 4))}, the first word of verse 4.`,
    isDone: (s, start) => selected(s, firstWordOfVerse(start, 4)),
    doneText: "Nice, that\u2019s it. The yellow outline shows the word you\u2019ve selected.",
  },
  {
    id: "v4-new-strophe",
    doneText: "Verses 1–3 and 4–6 are now separate strophes. The poem’s turn from the righteous to the wicked now shows in its layout.",
    section: "Structure",
    target: '[data-tour="structure-newStrophe"]',
    title: "Start a new strophe at verse 4",
    body: "Verse 4 and everything after it moves into a new strophe.",
    action: "Click New strophe.",
    isDone: (s) => !!stropheStartingAt(s, firstWordOfVerse(s, 4)),
    // Both strophes (verses 1–6), so the new one is seen beside the old.
    result: (s) => {
      const sp = stropheStartingAt(s, firstWordOfVerse(s, 4));
      const st = sp ? s.stanzas.find((x) => x.stropheIds.includes(sp.stropheId)) : undefined;
      return stanzaBlock(st) ?? stropheBlock(sp);
    },
  },
  {
    id: "stanza-select",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Structure",
    target: (_s, start) => stropheSelector(verseFourStrophe(start)),
    title: "What is a strophe selector?",
    body: "This icon is a strophe selector: it selects a whole strophe at once. Strophes can be grouped into stanzas, so try creating a new stanza.",
    action: "Click it to select strophe 2, the one that begins at verse 4.",
    isDone: (s, start) => {
      const sp = verseFourStrophe(start);
      return !!sp && s.selectedStropheIds.includes(sp.stropheId);
    },
    doneText: "Nice, that\u2019s it. The yellow outline shows the whole strophe is selected.",
    // A little beyond the strophe, so its yellow outline shows in full.
    result: (_s, start) => {
      const block = stropheBlock(verseFourStrophe(start));
      return block ? `outset:${block}` : undefined;
    },
  },
  {
    id: "stanza-new",
    doneText: "Strophe 2 now stands as a stanza of its own. Stanzas group strophes into the poem’s larger movements.",
    section: "Structure",
    target: '[data-tour="structure-newStanza"]',
    title: "Make strophe 2 its own stanza",
    body: "The selected strophe becomes a stanza of its own: verses 1–3 and verses 4–6.",
    action: "Click New stanza.",
    isDone: (s) => s.stanzas.some((st) => st.firstVerse === 4),
    // Both stanzas (verses 1–6).
    result: (s) => s.stanzas.map((st) => stanzaBlock(st)).filter(Boolean).join(", ") || undefined,
  },
  {
    // Opening the note and typing in it are one step, so the note can be typed
    // in as soon as it opens (a separate "type" step left it blocked until
    // Continue was pressed).
    id: "strophe-heading",
    doneText: "The heading is the first line of the strophe’s note. It shows above the strophe once the note is closed.",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Headings",
    target: (_s, start) => {
      const sp = firstStrophe(start);
      return sp
        ? `[data-tour="strophe-note-open"][data-strophe-id="${sp.stropheId}"], [data-strophe-block="${sp.stropheId}"] [data-tour="strophe-note"]`
        : undefined;
    },
    title: "You can give strophes headings",
    body: "The first line of a strophe’s note is its heading.",
    action: "Click this pencil to open the first strophe’s note, then type a short heading (for example “The righteous”).",
    checks: [
      { label: "Open the first strophe’s note", isDone: (s, start) => noteOpen(s, firstStrophe(start)?.stropheId) || s.titledNoteStropheIds.length > 0 },
      { label: "Type a heading", isDone: (s) => s.titledNoteStropheIds.length > 0 },
    ],
    // The text stays as it is while typing; Continue appears once a heading is there.
    keepTextWhenDone: true,
    // Over the second stanza, so the bubble stays put as the note opens.
    placement: "over",
    bubbleOver: (_s, start) => stanzaBlock(start.stanzas[1]),
    result: (_s, start) => stropheBlock(firstStrophe(start)),
  },
  {
    id: "strophe-heading-close",
    doneText: "Your heading now labels the strophe, so the shape of the psalm can be read at a glance.",
    section: "Headings",
    target: (_s, start) => {
      const sp = firstStrophe(start);
      return sp ? `[data-tour="strophe-note-open"][data-strophe-id="${sp.stropheId}"]` : undefined;
    },
    title: "Close the note",
    body: "Your heading then sits above the strophe’s words.",
    action: "Click the pencil again to close the note.",
    isDone: (s, start) => !noteOpen(s, firstStrophe(start)?.stropheId),
    result: (_s, start) => stropheBlock(firstStrophe(start)),
  },
  {
    id: "stanza-heading",
    doneText: "The stanza is named. With strophe and stanza headings, the psalm’s structure reads like an outline.",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Headings",
    target: (_s, start) => {
      const st = firstStanza(start);
      return st ? `[data-tour="stanza-title"][data-stanza-id="${st.stanzaId}"]` : '[data-tour="stanza-title"]';
    },
    title: "You can give stanzas headings",
    body: "Stanzas have headings too, in the space just above a stanza’s first strophe (it reads “Add stanza title…”).",
    action: "Click that space above the first stanza, type a heading (for example “Stanza One”) and press [ENTER].",
    isDone: (s) => s.anyStanzaTitle,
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
    id: "not-select",
    doneText: "All six places this Hebrew word (lo’, “not”) appears are selected, including the two glossed “nor”: one Hebrew word, two English renderings.",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Color tools",
    target: (_s, start) => wordSelector(firstNot(start)),
    title: "Select every “not”",
    body: (_s, start) =>
      `Every place the same Hebrew word appears can be selected at once: all ${nots(start).length} of them.`,
    action: (_s, start) => `Double-click ${quoted(firstNot(start))} in verse 1.`,
    isDone: (s) => allSelected(s, nots(s)),
    phone: {
      target: (_s, start) => `${wordSelector(firstNot(start))}, ${SELECT_REPEATS}`,
      action: (_s, start) => `Tap ${quoted(firstNot(start))} in verse 1, then Select repeats in the bar at the bottom.`,
      allow: SELECT_REPEATS,
    },
    result: (s) => eachWord(nots(s)),
  },
  {
    id: "not-fill",
    doneText: "Every “not” now shares one color, so the run of negatives in verse 1 stands out: the blessed man is first described by what he does not do.",
    section: "Color tools",
    target: `${FILL}, ${PICKER}`,
    title: "Pick a fill color",
    body: "",
    action: "Click Fill color and pick a color. Then click anywhere off the color picker to close it.",
    checks: [
      { label: "Fill every “not” with a color", isDone: (s) => allColored(s, nots(s)) },
      { label: "Close the picker: click anywhere off it", isDone: (s) => allColored(s, nots(s)) && !s.colorPickerOpen },
    ],
    clickOffClosesPicker: true,
    advanceWhenDone: true,
    phone: {
      action: "Tap Color in the bar at the bottom and pick a fill color. Then tap Done to close the colors.",
      checks: [
        { label: "Fill every “not” with a color", isDone: (s) => allColored(s, nots(s)) },
        { label: "Close the colors: tap Done", isDone: (s) => allColored(s, nots(s)) && !s.colorPickerOpen },
      ],
    },
    result: (s) => eachWord(nots(s)),
  },

  // IV. Smart tools
  {
    id: "motif-tab",
    doneText: "Motif lists every Hebrew word used more than once (Identical Words) and groups words by meaning (Categories).",
    onStart: { clearSelection: true },
    section: "Smart tools",
    target: '[data-tour="tab-motif"]',
    title: "What are smart tools?",
    doneTitle: "Here are the Motif Smart Tools",
    body:
      "The smart tools live under the Structure, Motif, Syntax and Sound tabs. They help explore Hebrew literary and linguistic patterns in the text.",
    action: "Click Motif.",
    isDone: (s) => s.infoPaneAction === InfoPaneActionType.motif,
    result: INFO_PANE,
  },
  {
    id: "way-chip",
    doneText: "A chip selects every place its word appears: here the three uses of “way”, from verse 1 to the psalm’s last line.",
    panel: InfoPaneActionType.motif,
    onStart: { clearSelection: true },
    section: "Smart tools",
    target: `[data-tour="motif-chip"][data-strong="${WAY}"]`,
    title: "Select a chip",
    body: "Each chip connects to a group of words in the passage. This one stands for every “way”.",
    action: "Click the chip to select them.",
    isDone: (s) => allSelected(s, ways(s)),
    result: (s) => eachWord(ways(s)),
  },
  {
    id: "way-color",
    doneText: "“Way” now has its own color. Two colored threads now run through the psalm, and the second one frames it from beginning to end.",
    section: "Smart tools",
    target: `${COLOR_BUTTONS}, ${PICKER}`,
    title: "Color the “way” words",
    body: "",
    action: "Choose any color: Fill, Border or Font. Then close the color picker by clicking anywhere on the screen.",
    checks: [
      { label: "Color every “way”", isDone: (s) => allColored(s, ways(s)) },
      { label: "Close the picker: click anywhere off it", isDone: (s) => allColored(s, ways(s)) && !s.colorPickerOpen },
    ],
    clickOffClosesPicker: true,
    advanceWhenDone: true,
    phone: {
      action: "Tap Color in the bar at the bottom and choose any color: Fill, Border or Font. Then tap Done to close the colors.",
      checks: [
        { label: "Color every “way”", isDone: (s) => allColored(s, ways(s)) },
        { label: "Close the colors: tap Done", isDone: (s) => allColored(s, ways(s)) && !s.colorPickerOpen },
      ],
    },
    result: (s) => eachWord(ways(s)),
  },
  {
    id: "syntax-tab",
    doneText: "Syntax groups the passage’s words by grammar: parts of speech, verb forms and more.",
    onStart: { clearSelection: true },
    section: "Smart tools",
    target: '[data-tour="tab-syntax"]',
    title: "The Syntax tab",
    body: "",
    action: "Click Syntax.",
    isDone: (s) => s.infoPaneAction === InfoPaneActionType.syntax,
    result: INFO_PANE,
  },
  {
    id: "verb-conjugations",
    doneText: "Each chip is a verb form, with how often it appears. A chip selects those verbs in the passage.",
    panel: InfoPaneActionType.syntax,
    section: "Smart tools",
    target: `[data-tour="syntax-section"][data-section-id="${VERB_CONJUGATIONS}"]`,
    title: "Verb conjugations",
    body: "This tool links to a Hebrew linguistic feature: verbal conjugations, like perfect and imperfect forms.",
    action: "Click Verb Conjugations to open it.",
    isDone: (s) => s.openSyntaxSections.includes(VERB_CONJUGATIONS),
    result: INFO_PANE,
  },
  {
    id: "smart-highlight-on",
    doneText: "Each verb form now has its own color across the passage, so shifts in tense and aspect show at a glance.",
    panel: InfoPaneActionType.syntax,
    section: "Smart tools",
    target: `[data-tour="syntax-smart-highlight"][data-highlight-id="${VERB_CONJUGATIONS}"]`,
    title: "Try the Smart Highlighter",
    body:
      "The Smart Highlighter gives every chip in the tool its own high-contrast color. Note: it replaces the colors already on the passage, so your “not” and “way” colors will be cleared.",
    action: "Click Smart Highlight.",
    isDone: (s) => s.activeHighlights.syntax === VERB_CONJUGATIONS,
    result: PASSAGE_AREA,
  },
  {
    id: "smart-highlight-off",
    panel: InfoPaneActionType.syntax,
    section: "Smart tools",
    target: `[data-tour="syntax-smart-highlight"][data-highlight-id="${VERB_CONJUGATIONS}"]`,
    title: "Clear the colors",
    body: "",
    action: "Click the same button (now Clear Highlight) to clear the colors.",
    isDone: (s) => s.activeHighlights.syntax !== VERB_CONJUGATIONS,
  },
  {
    id: "walk-word",
    onStart: { clearSelection: true, closeInfoPane: true },
    section: "Smart tools",
    target: (_s, start) => wordSelector(walk(start)),
    title: "The data behind the tools",
    body: "These tools draw on Hebrew linguistic data stored in each Hebrew word unit.",
    action: (_s, start) => `Click ${quoted(walk(start))} in verse 1 to select it.`,
    isDone: (s, start) => selected(s, walk(start)),
  },
  {
    id: "word-info",
    doneText: "This is the Hebrew behind the English gloss: the word, its transliteration, its grammar and its Strong’s number. The smart tools use this data to find patterns.",
    section: "Smart tools",
    target: '[data-tour="word-info"]',
    title: "Show Word Information",
    body:
      "The tools work beautifully with Sela’s English gloss, since it is a word-by-word rendition of the Hebrew text. Most of them don’t work with translations, which weren’t designed to reflect Hebrew syntax.",
    action: "Open Word Information to see that data for the selected word.",
    isDone: (s) => s.wordInfoOpen,
    result: "#word-information-bar",
    phone: {
      action: "Tap Info in the bar at the bottom to see that data for the selected word.",
      result: '[data-tour="word-info-sheet"]',
    },
  },

  // V. Layers
  {
    id: "layers-tab",
    doneText: "Layer keeps each reading of the poem separate, with its own divisions, colors and notes.",
    onStart: { clearSelection: true },
    section: "Layers",
    target: '[data-tour="tab-layer"]',
    title: "What are layers?",
    body: "All strophe divisions and colors are saved to individual layers, where you can also write detailed notes.",
    action: "Click Layer.",
    isDone: (s) => s.infoPaneAction === InfoPaneActionType.layers,
    result: INFO_PANE,
  },
  {
    id: "layers-new",
    panel: InfoPaneActionType.layers,
    section: "Layers",
    target: '[data-tour="new-layer"]',
    title: "A new layer for a new idea",
    body:
      "When you want to explore a different facet of the poem, create a new layer here, with new headings and new notes.",
  },

  // VI. Closing
  {
    id: "finish",
    section: "Done",
    title: "You’re all set!",
    body: "Start your own study, or explore more tutorials.",
  },
];

export const ORIENTATION_TOUR: TourDefinition = {
  id: ORIENTATION_TOUR_ID,
  steps: ORIENTATION_TOUR_STEPS,
  finish: "next",
};
