import { BoxDisplayStyle, ColorActionType, InfoPaneActionType, LanguageMode, NonEnglishDisplayMode } from "@/lib/types";
import type { LayerDef, PassageProps, StudyMetadata, WordProps } from "@/lib/data";

/*
  The tutorial tour engine, shared by every tutorial (see ./tours.ts for which
  tour a tutorial study runs, and ./orientationTour.ts for the steps).

  Each step points at one element (a CSS selector, usually a data-tour
  marker), says what to do, and says how to tell it was done. Steps with no
  target are shown as a centered card. Steps with neither `isDone` nor
  `checks` are read-and-continue steps.

  `isDone` receives the current snapshot and the snapshot taken when the step
  began, so a step can ask for a change ("one fewer strophe than before").
  Note: practice mode never saves, so reloading the page resets the passage
  while the tour resumes where it was; steps that build on earlier ones can
  then be skipped.
*/

/** What the tour can see of the study screen. */
export type TourSnapshot = {
  languageMode: LanguageMode;
  nonEnglishDisplayMode: NonEnglishDisplayMode;
  esvOpen: boolean;
  stropheCount: number;
  stanzaCount: number;
  lineCount: number;
  selectedWordCount: number;
  wordInfoOpen: boolean;
  infoPaneAction: InfoPaneActionType;
  anyFill: boolean;
  anyBorder: boolean;
  anyTextColor: boolean;
  /** A color swatch picker (fill, border or font) is open. */
  colorPickerOpen: boolean;
  anyGlossEdit: boolean;
  boxStyle: BoxDisplayStyle | undefined;
  anyIndent: boolean;
  notesOn: boolean;
  anyNoteTitle: boolean;
  anyStanzaTitle: boolean;
  /** A stanza title is being edited (its text box is open), and what is typed in it so far. */
  editingStanzaTitle: boolean;
  stanzaTitleDraft: string;
  layerCount: number;
  activeLayerId: number;
  firstLayerId: number | undefined;
  /** The layers, in order, by id and name. */
  layers: { id: number; name: string }[];
  /** A new layer's name box is open (after clicking +), and what is typed in it so far. */
  creatingLayer: boolean;
  newLayerDraft: string;
  /** The passage's words in reading order. */
  words: TourWord[];
  /**
    Lines, identified by the id of their first word: unique across the
    passage and shared by the English and Hebrew panes.
  */
  firstLineStart: number | undefined;
  /** Each strophe and where it starts. */
  strophes: TourStrophe[];
  /** Each stanza, where it starts and its strophes. */
  stanzas: TourStanza[];
  selectedWordIds: number[];
  selectedStropheIds: number[];
  /** Words (in reading order) that carry a color, an edited gloss, an indent. */
  coloredWordIds: number[];
  glossEditedWordIds: number[];
  indentedWordIds: number[];
  /** Strophes whose note (in the active layer) has a title. */
  titledNoteStropheIds: number[];
  /** Strophes whose own note is open in place of their words (the pencil icon). */
  openNoteStropheIds: number[];
  /** Syntax tab sections that are expanded, by id (e.g. "verb-conjugations"). */
  openSyntaxSections: string[];
  /** The Smart Highlight that is on, per tool (e.g. syntax: "verb-conjugations"). */
  activeHighlights: Record<string, string | null>;
};

export type TourWord = {
  wordId: number;
  verse: number;
  gloss: string;
  /** The Hebrew word's Strong's number: the same for every occurrence of the word. */
  strongNumber?: number;
  /** starts a line in the passage's original layout */
  lineStart?: boolean;
};
export type TourStrophe = { stropheId: number; firstWordId: number | undefined; firstVerse: number | undefined };
export type TourStanza = { stanzaId: number; firstVerse: number | undefined; stropheIds: number[] };

export type TourCheck = {
  /** May name a word from the passage (“Click “Not”…”). */
  label: string | ((s: TourSnapshot, start: TourSnapshot) => string);
  isDone: (s: TourSnapshot, start: TourSnapshot) => boolean };

export type TourStep = {
  id: string;
  /** Section name shown above the title, e.g. "Languages". */
  section: string;
  /**
    CSS selector (or selector list) to light up. May depend on the passage:
    `s` is the screen now, `start` the screen when the step began (use it to
    keep pointing at the same word while the layout changes).
  */
  target?: string | ((s: TourSnapshot, start: TourSnapshot) => string | undefined);
  /** May depend on the screen (e.g. once the panel it opens is open). */
  title: string | ((s: TourSnapshot, start: TourSnapshot) => string);
  body: string | ((s: TourSnapshot, start: TourSnapshot) => string);
  /**
    What the user is to do, shown apart from the explanation as the step's
    call to action ("Click Motif."). Action steps put their instruction here
    and keep `body` for what it is and why.
  */
  action?: string | ((s: TourSnapshot, start: TourSnapshot) => string);
  isDone?: (s: TourSnapshot, start: TourSnapshot) => boolean;
  /** The checklist label of an `isDone` step (see `checks`). */
  checkLabel?: string;
  /**
    Shown once the step is done: what changed and what it's for in reading
    the text. One short line for steps that only set up the next one
    (selecting a word before New strophe).
  */
  doneText?: string | ((s: TourSnapshot, start: TourSnapshot) => string);
  /** The title once the step is done, in place of `title` (e.g. once a panel it asked about is open). */
  doneTitle?: string;
  /**
    Once done, keep the step's own text and checklist (all ticked) on screen
    instead of swapping to the "Nice, that's it" message; Continue appears.
    For steps the user may still be busy in (typing a heading).
  */
  keepTextWhenDone?: boolean;
  /** Move on to the next step by itself as soon as this one is done (no Continue). */
  advanceWhenDone?: boolean;
  /**
    A color step: once every check but the last (closing the picker) is
    done, a click anywhere off the picker closes it, as it does outside the
    tutorial (the click is otherwise blocked by the tour).
  */
  clickOffClosesPicker?: boolean;
  /**
    Several things to do in one step, shown as a checklist; done when all
    are ticked. They tick in order. An item stays ticked once the user has
    moved past it (turn the boxes off, then back on), but undoing it before
    that takes its tick away; the last must still be true for the step to
    be done (see advanceChecks). An item ticks only once it has been seen not
    done, so nothing is ticked before the user does it. A step with only
    `isDone` gets one item, labelled `checkLabel` (default: its title).
  */
  checks?: TourCheck[];
  /**
    Also lit while the step is to do, but not clickable: what the action
    changes, so the user sees it happen (the first words while the boxes
    are toggled, the words a double-click selected).
  */
  show?: string | ((s: TourSnapshot, start: TourSnapshot) => string | undefined);
  /**
    What the bubble must not cover (selector list; "all:" for every match),
    besides the target: it then goes to the first free corner, bottom right
    first. For steps where the words or strophes being worked on would
    otherwise sit under it.
  */
  keepClear?: string | ((s: TourSnapshot, start: TourSnapshot) => string | undefined);
  /** What to light up (in green) once the step is done: the result of the action. */
  result?: string | ((s: TourSnapshot, start: TourSnapshot) => string | undefined);
  /**
    Extra places the user may click during this step (selector list). Clicks
    anywhere else, outside the target and the bubble, are blocked so the
    tutorial's flow can't be knocked off course.
  */
  allow?: string;
  /** Extra space between target and bubble, for controls that open a panel below themselves. */
  clearance?: number;
  /**
    Tidy up as the step begins: clear leftover word/strophe selections (so a
    "click this word" step starts from nothing selected) and close the info
    pane (so the passage has its full width).
  */
  onStart?: { clearSelection?: boolean; closeInfoPane?: boolean };
  /** Dim the rest of the screen (default true). Off when the user must work in a panel that opens elsewhere. */
  dim?: boolean;
  /**
    "corner" parks the bubble at the bottom right instead of next to the
    target, for steps where the user works in the passage and the toolbar
    together and the bubble would otherwise cover the words. "center": in the
    middle of the whole screen, even with the side panel open (a card with no
    target). May depend on the screen, e.g. moving to the corner once there
    is something to look at.
  */
  placement?: TourPlacement | ((s: TourSnapshot, start: TourSnapshot) => TourPlacement);
  /** Where the bubble goes once the step is done (default: `placement`), e.g. "corner" so the lit result shows. */
  donePlacement?: TourPlacement;
  /**
    A green box under the body, before the step is done: what to notice now
    ("Take a look, then click Next."). Leave it out (or return undefined) for none.
  */
  callout?: string | ((s: TourSnapshot, start: TourSnapshot) => string | undefined);
  /**
    What to make glow when the user clicks something the step doesn't want
    (the tour blocks the click): the thing they should have clicked
    (selector list). Leave it out (or return undefined) for no glow.
  */
  missGlow?: string | ((s: TourSnapshot, start: TourSnapshot) => string | undefined);
  /** The task's name in the review list at the end ("Create a new strophe"); default: its title. */
  reviewLabel?: string;
  /** A green box just under the title, before the body: the one thing to take away. */
  lead?: string;
  /**
    Buttons that replace Next on a card: each moves on, first setting the
    passage's language ("hebrew" shows the Hebrew in place of the English gloss).
  */
  choices?: { label: string; language: TourLanguage }[];
  /**
    With placement "over": what the bubble sits on top of (top-aligned,
    centred), e.g. the stanza beside the one being worked on, so the bubble
    stays put while the target grows. Falls back to "near" when not found.
  */
  bubbleOver?: string | ((s: TourSnapshot, start: TourSnapshot) => string | undefined);
  /**
    The toolbar control the step uses, when `target` is worked out from the
    passage (a function): on phones and tablets the control can sit in a
    menu the user opens first, and this says which (see `forLayout`).
  */
  controls?: string;
  /**
    What changes on a phone (under 640px), where the tools sit in the bottom
    bar and its menus instead of a toolbar. See `forLayout`.
  */
  phone?: Partial<Omit<TourStep, "id" | "section" | "phone">>;
  /**
    The side panel (Motif, Syntax, Layer...) the step works in. If it isn't
    open (closed, or another one is), the step points at its tab and says to
    open it first, instead of pointing at nothing. See `withPanelOpen`.
  */
  panel?: InfoPaneActionType;
};

/* ------------------------------------------------------------------------ */
/* Phones, tablets and foldables                                             */
/* ------------------------------------------------------------------------ */

export type TourLayout = "phone" | "tablet" | "tabletWide" | "desktop";

/** Words for a touch screen: tap rather than click, no right-click or hover. */
export const touchWords = (text: string) =>
  text
    .replace(/ \(or a right-click inside it\)/g, "")
    .replace(/Double-click/g, "Double-tap")
    .replace(/double-click/g, "double-tap")
    .replace(/Clicking/g, "Tapping")
    .replace(/clicking/g, "tapping")
    .replace(/\bClicks?\b/g, (m) => (m.endsWith("s") ? "Taps" : "Tap"))
    .replace(/\bclicks?\b/g, (m) => (m.endsWith("s") ? "taps" : "tap"));

// On a phone the structure, word and color buttons live in the bottom bar's
// menus (Line, Strophe, Stanza, Word, Color), which open once something is
// selected. Lighting the menu's button with the control means the user can
// always see where it is, open or closed.
const PHONE_GROUP_BUTTONS: [RegExp, string][] = [
  [/data-tour="structure-[A-Za-z]*Line"/, '[data-tour="dock-line"]'],
  [/data-tour="structure-[A-Za-z]*Strophe"/, '[data-tour="dock-strophe"]'],
  [/data-tour="structure-[A-Za-z]*Stanza"/, '[data-tour="dock-stanza"]'],
  [/data-tour="(indent-add|indent-remove|edit-gloss)"/, '[data-tour="dock-word"]'],
  [/data-tour="(fill|border|font)-color"/, '[data-tour="dock-color"]'],
];

/** The phone bar's menu button for the control a selector names, if it is in one. */
const phoneGroupButtonOf = (target: string | undefined) =>
  target ? PHONE_GROUP_BUTTONS.find(([re]) => re.test(target))?.[1] : undefined;

export const withPhoneGroupButton = (target: string | undefined) => {
  if (!target) return target;
  const extra = phoneGroupButtonOf(target);
  return extra && !target.includes(extra) ? `${target}, ${extra}` : target;
};

const GROUP_NAMES: [RegExp, string, string][] = [
  // [control, phone bar button, tablet ribbon group]
  [/data-tour="structure-[A-Za-z]*Line"/, "Line", "Line"],
  [/data-tour="structure-[A-Za-z]*Strophe"/, "Strophe", "Strophe"],
  [/data-tour="structure-[A-Za-z]*Stanza"/, "Stanza", "Stanza"],
  [/data-tour="(indent-add|indent-remove|edit-gloss)"/, "Word", "Word Box"],
  [/data-tour="(boxes|uniform-width)"/, "", "Word Box"],
  [/data-tour="(fill|border|font)-color"/, "Color", "Color"],
];

/**
  On phones and tablets a step's control can sit in a menu the user has to
  open first (the phone bar's Strophe menu, the ribbon's Strophe group). The
  tutorial lights that menu's button too and says to open it, rather than
  opening it for them.
*/
const menuLeadIn = (target: string | undefined, layout: TourLayout): { name: string; marker: string; lead: string } | undefined => {
  if (!target || (layout !== "phone" && layout !== "tablet")) return undefined;
  const hit = GROUP_NAMES.find(([re]) => re.test(target));
  if (!hit) return undefined;
  const name = layout === "phone" ? hit[1] : hit[2];
  if (!name) return undefined;
  return layout === "phone"
    ? { name, marker: `[data-tour="dock-${name.toLowerCase()}"]`, lead: `In the bar at the bottom, open ${name}.` }
    : { name, marker: `[data-tour="ribbon-${name}"]`, lead: `In the toolbar, choose ${name}.` };
};

/** "In the bar at the bottom, open Strophe. Then tap New strophe. …" */
const withLeadIn = (lead: string) => (text: string) =>
  /^Tap /.test(text) ? `${lead} Then tap ${text.slice(4)}` : `${lead} ${text}`;

const mapText = (
  value: TourStep["body"] | undefined,
  fn: (text: string) => string,
): TourStep["body"] | undefined =>
  value === undefined ? undefined : typeof value === "string" ? fn(value) : (s, start) => fn(value(s, start));

/**
  The step as it should run at this screen size: on a phone, its `phone`
  changes, and controls that sit in the bottom bar's menus lit with the
  menu's button; on phones and tablets, touch wording.
*/
export type TourPlacement = "near" | "corner" | "over" | "center";
export type TourLanguage = "english" | "hebrew";

export const forLayout = (step: TourStep, layout: TourLayout): TourStep => {
  let out: TourStep = step;
  // Where the step's control is named: its target, or `controls` beside a
  // target worked out from the passage.
  const controlOf = (t: TourStep["target"]) => (typeof t === "string" ? t : step.controls);
  const addToTarget = (t: TourStep["target"], add: (x: string | undefined) => string | undefined): TourStep["target"] =>
    typeof t === "function" ? (s, start) => add(t(s, start)) : add(t);
  if (layout === "phone") {
    out = { ...step, ...(step.phone ?? {}) };
    if (typeof out.target === "string") out = { ...out, target: withPhoneGroupButton(out.target) };
    else if (out.target && step.controls) {
      const marker = phoneGroupButtonOf(step.controls);
      if (marker) out = { ...out, target: addToTarget(out.target, (x) => (x && !x.includes(marker) ? `${x}, ${marker}` : x)) };
    }
  }
  if (layout === "phone" || layout === "tablet") {
    out = {
      ...out,
      title: mapText(out.title, touchWords) as TourStep["title"],
      body: mapText(out.body, touchWords) as TourStep["body"],
      action: mapText(out.action, touchWords) as TourStep["action"],
      doneText: mapText(out.doneText, touchWords) as TourStep["doneText"],
      callout:
        typeof out.callout === "function"
          ? ((fn) => (s: TourSnapshot, start: TourSnapshot) => {
              const text = fn(s, start);
              return text === undefined ? undefined : touchWords(text);
            })(out.callout)
          : (mapText(out.callout, touchWords) as TourStep["callout"]),
      checks: out.checks?.map((c) => ({ ...c, label: mapText(c.label, touchWords) as TourCheck["label"] })),
    };
    // A control in a menu: say to open the menu first (unless the phone
    // wording already does), and light the menu's button.
    const menu = isActionStep(out) ? menuLeadIn(controlOf(step.target), layout) : undefined;
    if (menu) {
      const target = addToTarget(out.target, (x) => (x && !x.includes(menu.marker) ? `${x}, ${menu.marker}` : x));
      const explained =
        layout === "phone" && (step.phone?.body !== undefined || step.phone?.action !== undefined || step.phone?.checks !== undefined);
      out = explained
        ? { ...out, target }
        : out.action !== undefined
          ? { ...out, target, action: mapText(out.action, withLeadIn(menu.lead)) as TourStep["action"] }
          : out.checks?.length
            ? // A checklist task: the explanation ends with where the control is.
              { ...out, target, body: mapText(out.body, (text) => (text ? `${text} ${menu.lead}` : menu.lead)) as TourStep["body"] }
            : { ...out, target, body: mapText(out.body, withLeadIn(menu.lead)) as TourStep["body"] };
    }
  }
  return out;
};

export const PASSAGE_AREA = '[data-tour="passage-area"]';
/** The side panel, outlined just inside its edges so the outline stays clear of the toolbar above it. */
export const INFO_PANE = 'inset:[data-tour="info-pane"]';
export const resolveTarget = (
  step: TourStep,
  s: TourSnapshot | null,
  start: TourSnapshot | null = s
): string | undefined =>
  typeof step.target === "function" ? (s ? step.target(s, start ?? s) : undefined) : step.target;

export const resolveTitle = (step: TourStep, s: TourSnapshot | null, start: TourSnapshot | null = s): string =>
  typeof step.title === "function" ? (s ? step.title(s, start ?? s) : "") : step.title;

export const resolveShow = (step: TourStep, s: TourSnapshot | null, start: TourSnapshot | null = s): string | undefined =>
  typeof step.show === "function" ? (s ? step.show(s, start ?? s) : undefined) : step.show;

export const resolveKeepClear = (step: TourStep, s: TourSnapshot | null, start: TourSnapshot | null = s): string | undefined =>
  typeof step.keepClear === "function" ? (s ? step.keepClear(s, start ?? s) : undefined) : step.keepClear;

export const resolveBody = (step: TourStep, s: TourSnapshot | null, start: TourSnapshot | null = s): string =>
  typeof step.body === "function" ? (s ? step.body(s, start ?? s) : "") : step.body;

export const resolveAction = (step: TourStep, s: TourSnapshot | null, start: TourSnapshot | null = s): string | undefined =>
  typeof step.action === "function" ? (s ? step.action(s, start ?? s) : undefined) : step.action;

export const resolveDoneText = (step: TourStep, s: TourSnapshot | null, start: TourSnapshot | null = s): string | undefined =>
  typeof step.doneText === "function" ? (s ? step.doneText(s, start ?? s) : undefined) : step.doneText;

export const resolveCallout = (step: TourStep, s: TourSnapshot | null, start: TourSnapshot | null = s): string | undefined =>
  typeof step.callout === "function" ? (s ? step.callout(s, start ?? s) : undefined) : step.callout;

export const resolveMissGlow = (step: TourStep, s: TourSnapshot | null, start: TourSnapshot | null = s): string | undefined =>
  typeof step.missGlow === "function" ? (s ? step.missGlow(s, start ?? s) : undefined) : step.missGlow;

/** Where the bubble goes now: `donePlacement` once done, else `placement` for this screen. */
export const resolvePlacement = (
  step: TourStep,
  s: TourSnapshot | null,
  start: TourSnapshot | null = s,
  done = false
): TourPlacement | undefined => {
  if (done && step.donePlacement) return step.donePlacement;
  return typeof step.placement === "function" ? (s ? step.placement(s, start ?? s) : undefined) : step.placement;
};

export const resolveBubbleOver = (step: TourStep, s: TourSnapshot | null, start: TourSnapshot | null = s): string | undefined =>
  typeof step.bubbleOver === "function" ? (s ? step.bubbleOver(s, start ?? s) : undefined) : step.bubbleOver;

export const resolveResult = (
  step: TourStep,
  s: TourSnapshot | null,
  start: TourSnapshot | null = s
): string | undefined =>
  typeof step.result === "function" ? (s ? step.result(s, start ?? s) : undefined) : step.result;

const PANEL_TABS: Partial<Record<InfoPaneActionType, { marker: string; name: string; phoneName: string }>> = {
  [InfoPaneActionType.layers]: { marker: "tab-layer", name: "Layer", phoneName: "Layers" },
  [InfoPaneActionType.structure]: { marker: "tab-structure", name: "Structure", phoneName: "Structure" },
  [InfoPaneActionType.motif]: { marker: "tab-motif", name: "Motif", phoneName: "Motif" },
  [InfoPaneActionType.syntax]: { marker: "tab-syntax", name: "Syntax", phoneName: "Syntax" },
  [InfoPaneActionType.sounds]: { marker: "tab-sounds", name: "Sounds", phoneName: "Sounds" },
};

/**
  A step that works in a side panel, while that panel isn't open: point at
  the panel's tab and say to open it first (the step's own text follows).
*/
export const withPanelOpen = (step: TourStep, s: TourSnapshot | null, layout: TourLayout): TourStep => {
  if (step.panel === undefined || !s || s.infoPaneAction === step.panel) return step;
  const tab = PANEL_TABS[step.panel];
  if (!tab) return step;
  const where = layout === "phone" ? `${tab.phoneName} in the bar at the bottom` : tab.name;
  const lead = `First open ${where}.`;
  return {
    ...step,
    target: `[data-tour="${tab.marker}"]`,
    // The tab can be used even on a read-and-continue step.
    allow: [step.allow, `[data-tour="${tab.marker}"]`].filter(Boolean).join(", "),
    result: undefined,
    body: (now, start) => resolveBody(step, now, start),
    action: (now, start) => {
      const then = resolveAction(step, now, start);
      return then ? `${lead} Then ${then.charAt(0).toLowerCase()}${then.slice(1)}` : lead;
    },
  };
};

/** Is this step something the user does (as opposed to read)? */
export const isActionStep = (step: TourStep) => !!step.isDone || !!step.checks?.length;

export const isStepDone = (step: TourStep, s: TourSnapshot, start: TourSnapshot) =>
  step.checks?.length ? step.checks.every((c) => c.isDone(s, start)) : !!step.isDone?.(s, start);

export const resolveLabel = (check: TourCheck, s: TourSnapshot | null, start: TourSnapshot | null = s): string =>
  typeof check.label === "function" ? (s ? check.label(s, start ?? s) : "") : check.label;

/** The step's checklist: its `checks`, or one item for an `isDone` step. */
export const stepChecks = (step: TourStep): TourCheck[] =>
  step.checks?.length ? step.checks : step.isDone ? [{ label: step.checkLabel ?? (typeof step.title === "string" ? step.title : "Do this"), isDone: step.isDone }] : [];

/**
  Per item: seen not done yet (so it may tick), ticked now, ever ticked, and
  how many readings in a row it has been undone with nothing after it ticked.
*/
export type CheckProgress = { armed: boolean[]; latched: boolean[]; ever?: boolean[]; undone?: number[] };

/** Readings in a row an undone item must stay undone before its tick goes (a passing glitch doesn't count). */
export const UNDO_READS = 2;

/*
  One reading of a step's checklist (see TourStep.checks): what is ticked
  now, and the progress to carry to the next reading.

  Items tick in order. A ticked item stays ticked while the user moves on
  (the boxes turned off, then back on: the first item is no longer true, but
  the second is ticked). If the user undoes it before anything after it is
  ticked (deselects the words, closes the panel again), its tick goes. And if
  a later item comes true, the items before it that were ticked once tick
  again, so an action that briefly clears an earlier one (New strophe letting
  go of the selected word) can't leave the checklist stuck.
*/
export const advanceChecks = (
  checks: TourCheck[],
  s: TourSnapshot,
  start: TourSnapshot,
  prev?: CheckProgress
): { progress: CheckProgress; ticked: boolean[] } => {
  const n = checks.length;
  const armed = checks.map((_, i) => prev?.armed[i] ?? false);
  const latched = checks.map((_, i) => prev?.latched[i] ?? false);
  const ever = checks.map((_, i) => prev?.ever?.[i] ?? prev?.latched[i] ?? false);
  const undone = checks.map((_, i) => prev?.undone?.[i] ?? 0);
  const live = checks.map((c) => c.isDone(s, start));
  live.forEach((l, i) => {
    if (!l) armed[i] = true;
  });

  // A later item true again: the earlier ones ticked before tick again.
  for (let i = n - 1; i > 0; i--) {
    if (armed[i] && (live[i] || latched[i]) && ever[i - 1] && !latched[i - 1]) latched[i - 1] = true;
  }

  const ticked: boolean[] = [];
  checks.forEach((_, i) => {
    const inOrder = i === 0 || ticked[i - 1];
    if (i < n - 1) {
      if (!latched[i] && armed[i] && live[i] && inOrder) latched[i] = true;
      if (latched[i]) ever[i] = true;
      ticked.push(latched[i] && inOrder);
    } else {
      ticked.push(inOrder && armed[i] && live[i]);
    }
  });

  // Undone, with nothing after it ticked: the tick goes.
  for (let i = n - 2; i >= 0; i--) {
    if (latched[i] && !live[i] && !ticked[i + 1]) {
      undone[i] += 1;
      if (undone[i] >= UNDO_READS) {
        latched[i] = false;
        ticked[i] = false;
        undone[i] = 0;
      }
    } else {
      undone[i] = 0;
    }
  }
  return { progress: { armed, latched, ever, undone }, ticked };
};

/* ------------------------------------------------------------------------ */
/* Snapshot                                                                  */
/* ------------------------------------------------------------------------ */

export type NoteEntry = { title?: string };

export const titledNoteIndexes = (studyNotes: string | undefined, layerId: number): number[] => {
  if (!studyNotes) return [];
  try {
    const parsed = JSON.parse(studyNotes) as {
      strophes?: NoteEntry[];
      layerStrophes?: Record<string, NoteEntry[]>;
    };
    const list = parsed.layerStrophes?.[String(layerId)] ?? (layerId === 0 ? parsed.strophes : undefined) ?? [];
    return Array.isArray(list) ? list.flatMap((n, i) => (n?.title?.trim() ? [i] : [])) : [];
  } catch {
    return [];
  }
};

export const anyNoteTitleIn = (studyNotes: string | undefined): boolean => {
  if (!studyNotes) return false;
  try {
    const parsed = JSON.parse(studyNotes) as {
      strophes?: NoteEntry[];
      layerStrophes?: Record<string, NoteEntry[]>;
    };
    const lists = [parsed.strophes ?? [], ...Object.values(parsed.layerStrophes ?? {})];
    return lists.some((list) => Array.isArray(list) && list.some((n) => !!n?.title?.trim()));
  } catch {
    return false;
  }
};

export type TourSources = {
  languageMode: LanguageMode;
  nonEnglishDisplayMode: NonEnglishDisplayMode;
  passageProps: PassageProps | undefined;
  selectedWords: WordProps[] | undefined;
  studyMetadata: StudyMetadata | undefined;
  boxStyle: BoxDisplayStyle | undefined;
  notesOn: boolean;
  studyNotes: string | undefined;
  layers: LayerDef[] | undefined;
  activeLayerId: number;
  selectedStropheIds?: number[];
  colorAction?: ColorActionType;
  infoPaneAction: InfoPaneActionType;
  /** Read from the page: whether an ESV popover / Word Information is open. */
  esvOpen: boolean;
  wordInfoOpen: boolean;
  /** Read from the page: open strophe notes and expanded Syntax sections. */
  openNoteStropheIds?: number[];
  openSyntaxSections?: string[];
  activeHighlights?: Record<string, string | null>;
  /** Read from the page: an open stanza title box, and its text. */
  stanzaTitleDraft?: string | null;
  /** Read from the page: an open new-layer name box, and its text. */
  newLayerDraft?: string | null;
};

export const buildTourSnapshot = (src: TourSources): TourSnapshot => {
  const stanzas = src.passageProps?.stanzaProps ?? [];
  const strophes = stanzas.flatMap((st) => st.strophes ?? []);
  const lines = strophes.flatMap((sp) => sp.lines ?? []);
  const words = Object.values(src.studyMetadata?.words ?? {});

  const selected = src.selectedWords ?? [];

  return {
    languageMode: src.languageMode,
    nonEnglishDisplayMode: src.nonEnglishDisplayMode,
    esvOpen: src.esvOpen,
    stropheCount: src.passageProps?.stropheCount ?? strophes.length,
    stanzaCount: src.passageProps?.stanzaCount ?? stanzas.length,
    lineCount: lines.length,
    selectedWordCount: selected.length,
    wordInfoOpen: src.wordInfoOpen,
    infoPaneAction: src.infoPaneAction,
    anyFill: words.some((w) => !!w?.color?.fill),
    anyBorder: words.some((w) => !!w?.color?.border),
    anyTextColor: words.some((w) => !!w?.color?.text),
    colorPickerOpen: [ColorActionType.colorFill, ColorActionType.borderColor, ColorActionType.textColor].includes(
      src.colorAction ?? ColorActionType.none
    ),
    anyGlossEdit: words.some((w) => !!w?.glossOverride?.trim()),
    boxStyle: src.boxStyle,
    anyIndent: words.some((w) => (w?.indent ?? 0) > 0),
    notesOn: src.notesOn,
    anyNoteTitle: anyNoteTitleIn(src.studyNotes),
    anyStanzaTitle: stanzas.some((st) => !!st.metadata?.title?.trim()),
    editingStanzaTitle: src.stanzaTitleDraft != null,
    stanzaTitleDraft: src.stanzaTitleDraft ?? "",
    layerCount: src.layers?.length ?? 1,
    activeLayerId: src.activeLayerId,
    firstLayerId: src.layers?.[0]?.id,
    layers: (src.layers ?? []).map((l) => ({ id: l.id, name: l.name })),
    creatingLayer: src.newLayerDraft != null,
    newLayerDraft: src.newLayerDraft ?? "",
    words: lines.flatMap((l) =>
      l.words.map((w) => ({
        wordId: w.wordId,
        verse: w.verse,
        gloss: (w.metadata?.glossOverride || w.gloss || "").trim(),
        strongNumber: w.strongNumber,
        lineStart: !!w.newLine,
      }))
    ),
    firstLineStart: lines[0]?.words[0]?.wordId,
    strophes: strophes.map((sp) => {
      const first = sp.lines?.[0]?.words?.[0];
      return { stropheId: sp.stropheId, firstWordId: first?.wordId, firstVerse: first?.verse };
    }),
    stanzas: stanzas.map((st) => ({
      stanzaId: st.stanzaId,
      firstVerse: st.strophes?.[0]?.lines?.[0]?.words?.[0]?.verse,
      stropheIds: (st.strophes ?? []).map((sp) => sp.stropheId),
    })),
    selectedWordIds: selected.map((w) => w.wordId),
    selectedStropheIds: src.selectedStropheIds ?? [],
    coloredWordIds: lines.flatMap((l) => l.words).map((w) => w.wordId).filter((id) => {
      const c = src.studyMetadata?.words?.[id]?.color;
      return !!(c?.fill || c?.border || c?.text);
    }),
    glossEditedWordIds: lines.flatMap((l) => l.words).map((w) => w.wordId)
      .filter((id) => !!src.studyMetadata?.words?.[id]?.glossOverride?.trim()),
    indentedWordIds: lines.flatMap((l) => l.words).map((w) => w.wordId)
      .filter((id) => (src.studyMetadata?.words?.[id]?.indent ?? 0) > 0),
    titledNoteStropheIds: titledNoteIndexes(src.studyNotes, src.activeLayerId),
    openNoteStropheIds: src.openNoteStropheIds ?? [],
    openSyntaxSections: src.openSyntaxSections ?? [],
    activeHighlights: src.activeHighlights ?? {},
  };
};

/* Passage helpers for steps that point at one word or strophe. */

export const wordSelector = (w: TourWord | undefined) => (w ? `[data-word-id="${w.wordId}"]` : undefined);
export const quoted = (w: TourWord | undefined) => (w?.gloss ? `\u201c${w.gloss}\u201d` : "the highlighted word");
export const firstWordOfVerse = (s: TourSnapshot, verse: number) => s.words.find((w) => w.verse === verse);
export const stropheStartingAt = (s: TourSnapshot, w: TourWord | undefined) =>
  w ? s.strophes.find((sp) => sp.firstWordId === w.wordId) : undefined;

export const selected = (s: TourSnapshot, w: TourWord | undefined) => !!w && s.selectedWordIds.includes(w.wordId);

export const wordById = (id: number | undefined) => (id === undefined ? undefined : `[data-word-id="${id}"]`);
export const stropheBlock = (sp: TourStrophe | undefined) => (sp ? `[data-strophe-block="${sp.stropheId}"]` : undefined);
export const stanzaBlock = (st: TourStanza | undefined) => (st ? `[data-stanza-block="${st.stanzaId}"]` : undefined);
export const stropheSelector = (sp: TourStrophe | undefined) =>
  sp ? `[data-tour="strophe-select"][data-strophe-id="${sp.stropheId}"]` : undefined;
export const both = (a: string | undefined, b: string | undefined) => [a, b].filter(Boolean).join(", ") || undefined;
export const firstLine = '[data-strophe-line="true"]';
/** Whole lines, in every pane (English and Hebrew), from edge to edge. */
export const linesStartingWith = (wordIds: number[]) =>
  wordIds.map((id) => `all:[data-line-start="${id}"]`).join(", ") || undefined;
export const firstLineEverywhere = (s: TourSnapshot) =>
  s.firstLineStart === undefined ? firstLine : linesStartingWith([s.firstLineStart]);

/** The strophe to move into a new stanza: the one starting at verse 4, else the second. */
/** Every occurrence of a Hebrew word (by Strong's number), in reading order. */
export const wordsWithStrong = (s: TourSnapshot, strongNumber: number) =>
  s.words.filter((w) => w.strongNumber === strongNumber);
export const allSelected = (s: TourSnapshot, words: TourWord[]) =>
  words.length > 0 && words.every((w) => s.selectedWordIds.includes(w.wordId));
export const allColored = (s: TourSnapshot, words: TourWord[]) =>
  words.length > 0 && words.every((w) => s.coloredWordIds.includes(w.wordId));
/** Each of these words, lit up wherever it is in the passage. */
export const eachWord = (words: TourWord[]) =>
  words.map((w) => `[data-word-id="${w.wordId}"]`).join(", ") || undefined;

/* ------------------------------------------------------------------------ */
/* Tours                                                                     */
/* ------------------------------------------------------------------------ */

export type TourDefinition = {
  /** Keys this tour's progress in the browser; change it when the steps change a lot. */
  id: string;
  steps: TourStep[];
  /**
    The last card's buttons. "copy": Restart, Keep exploring, Copy to My
    Studies. "next": Restart, More tutorials, Start your own study.
  */
  finish: "copy" | "next";
};
