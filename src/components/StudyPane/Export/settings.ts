import type { Shown } from "@/lib/export/study";
import type { LetterStyle } from "@/lib/export/letters";
import type { HebrewFont } from "@/lib/export/fonts";
import type { RefStyle } from "@/lib/export/references";
import type { FIGURE_WIDTHS } from "@/lib/export/figure";
import type { WordBorders } from "@/lib/export/model";
import type { Exclude } from "./LayerPicker";

/*
  The export window's settings, kept while it is open. What to show is
  chosen once for all three outputs (a choice made in one holds in the
  others); until it is chosen, each output starts from its own defaults:
  the table, for a journal, without colours or vowel points; the picture
  and slides as the study looks in Sela. Each output also has settings of
  its own (its Layout group).
*/

/** What to show, as every output reads it. */
export type ShowChoices = {
  show: Shown;
  pointed: boolean;
  titles: boolean;
  layerNotes: boolean;
  /** Uniform boxes with the study's indents (the table: indents). */
  uniform: boolean;
  /** The study's own colours, and Smart Highlight colours. */
  colours: boolean;
  highlights: boolean;
  /** Colours drawn as they are, or as letters (for black-and-white printing). */
  marks: "colour" | "letters";
  letterStyle: LetterStyle;
};

/** The choices made so far (the rest are each output's defaults). */
export type Shared = Partial<ShowChoices>;

/** The table's starting point: a plain journal table. (`uniform`: as the study is shown in Sela.) */
export const TABLE_DEFAULTS: Omit<ShowChoices, "uniform"> = {
  show: "both", pointed: false, titles: true, layerNotes: false, colours: false, highlights: false, marks: "colour", letterStyle: "sup",
};
/** The picture's and slides' starting point: the study as it looks in Sela. */
export const STUDY_DEFAULTS: Omit<ShowChoices, "uniform"> = {
  show: "both", pointed: true, titles: true, layerNotes: true, colours: true, highlights: true, marks: "colour", letterStyle: "sup",
};

/** An output's choices: its defaults, then what the user has chosen. */
export const choicesFor = (shared: Shared, defaults: Omit<ShowChoices, "uniform">, uniformInSela: boolean): ShowChoices => ({
  ...defaults,
  uniform: uniformInSela,
  ...(Object.fromEntries(Object.entries(shared).filter(([, v]) => v !== undefined)) as Shared),
});

export type TableSettings = {
  style: RefStyle;
  credit: boolean;
  untitledStanzas: "numbered" | "none";
  wordBorders: WordBorders;
  outlineMark: "dot" | "asterisk";
  app: "word" | "gdocs";
};

export type PictureSettings = {
  /** Pages (to print or save as PDF), or one figure (SVG, PNG, PDF). */
  make: "page" | "figure";
  paper: "letter" | "a4";
  /** Several layers side by side (pages: landscape). */
  sideBySide: boolean;
  credit: boolean;
  figWidth: keyof typeof FIGURE_WIDTHS;
  figSize: "small" | "medium" | "large";
  figBoxes: boolean;
  figRefs: boolean;
  figGrey: boolean;
  /** The caption; null until the user edits it ("Figure 1. The structure of …"). */
  figCaption: string | null;
  figDpi: 300 | 600;
  hebrewFont: HebrewFont;
};

export type SlidesSettings = {
  per: "strophe" | "stanza";
  /** SBL Hebrew (Keynote, PowerPoint) or Noto Serif Hebrew (Google Slides). */
  hebrewFont: HebrewFont;
  credit: boolean;
  /** The slide shown in the preview. */
  slide: number;
};

export type ExportSettings = {
  /** The layers chosen (null until the user picks: the layer open in Sela), and the strophes left out of each. */
  layerIds: number[] | null;
  exclude: Exclude;
  shared: Shared;
  table: TableSettings;
  picture: PictureSettings;
  slides: SlidesSettings;
};

export const DEFAULT_SETTINGS: ExportSettings = {
  layerIds: null,
  exclude: {},
  shared: {},
  table: { style: "sbl", credit: false, untitledStanzas: "numbered", wordBorders: "box", outlineMark: "dot", app: "word" },
  picture: {
    make: "page", paper: "letter", sideBySide: false, credit: true,
    figWidth: "page", figSize: "medium", figBoxes: true, figRefs: true, figGrey: false, figCaption: null, figDpi: 600, hebrewFont: "sbl",
  },
  slides: { per: "strophe", hebrewFont: "sbl", credit: true, slide: 0 },
};

/** Changes the settings. */
export type Update = (f: (s: ExportSettings) => ExportSettings) => void;

/** Setters for one output's own settings, and for a shared choice. */
export const setOwn =
  <K extends "table" | "picture" | "slides">(update: Update, k: K) =>
  <F extends keyof ExportSettings[K]>(field: F, value: ExportSettings[K][F]) =>
    update((s) => ({ ...s, [k]: { ...s[k], [field]: value } }));
export const setShared =
  (update: Update) =>
  <F extends keyof ShowChoices>(field: F, value: ShowChoices[F]) =>
    update((s) => ({ ...s, shared: { ...s.shared, [field]: value } }));
