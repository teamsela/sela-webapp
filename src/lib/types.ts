import type { RichDoc } from "./richText";

export enum ColorActionType {
    none,
    colorFill,
    borderColor,
    textColor,
    resetColor,
    resetAllColor
}

// Box display style options
export enum BoxDisplayStyle {
    noBox,          // No boxes around words
    box,            // Show boxes with variable width
    uniformBoxes    // Show boxes with uniform width
}

// Box display configuration using enum
export interface BoxDisplayConfig {
    style: BoxDisplayStyle;
}

export enum LanguageMode {
    English,
    Parallel,
    Hebrew
}

export enum NonEnglishDisplayMode {
    Hebrew,
    Transliteration,
    HebrewTransliteration
}

/** What the Hebrew side shows for a display setting. */
export const nonEnglishTextMode = (mode: NonEnglishDisplayMode) =>
  mode === NonEnglishDisplayMode.Transliteration || mode === NonEnglishDisplayMode.HebrewTransliteration
    ? "transliteration"
    : "hebrew";

export interface ColorPickerProps {
    colorAction: ColorActionType,
    setSelectedColor: (arg: string) => void;
    setColorAction: (arg: number) => void,
}

export enum StructureUpdateType {
    none,
    newLine,
    mergeWithPrevLine,
    mergeWithNextLine,
    newStrophe,
    mergeWithPrevStrophe,
    mergeWithNextStrophe,
    newStanza,
    mergeWithPrevStanza,
    mergeWithNextStanza
}

export enum InfoPaneActionType {
    none,
    layers,
    structure,
    motif,
    syntax,
    sounds,
}

export enum MotifType {
    none,
    identical,
    category,
    semanticDomain,
}

export enum SyntaxType {
    none,
    partsOfSpeech,
    verbalConjugations,
    verbalStems,
    personsGenderNumber,
    pgnAffixes
}

// One strophe's entry in the study notes. `title` is the strophe heading
// (single-line plain text). `text` was the strophe-note body: strophe notes
// became headings, so it is always "" now (older bodies are dropped on load).
// The stored JSON keeps its shape (title/text), so old studies still load.
export type StropheHeading = { title: string, text: string | RichDoc, firstWordId: number , lastWordId: number };
// A layer's own note plus its per-strophe headings. `text` is rich-text after the
// upgrade, legacy plain string before it (migrated on read).
export type LayerNote = { text: string | RichDoc, strophes: StropheHeading[] };
export type StudyNotes = {
  version?: number;
  main: string | RichDoc;                          // rich-text after upgrade; legacy plain string migrated on read
  strophes?: StropheHeading[];                         // root-level strophes (legacy / layer-0 fallback)
  layers?: LayerNote[];                             // reserved for future structured per-layer notes
  layerNotes?: Record<string, string | RichDoc>;   // per-layer main note keyed by layer id
  layerStrophes?: Record<string, StropheHeading[]>;   // per-layer strophe headings keyed by layer id
};
