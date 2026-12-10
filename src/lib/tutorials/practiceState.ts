import type { ColorData, ColorSource, StudyMetadata } from "@/lib/data";
import type { InfoPaneActionType } from "@/lib/types";

/*
  Everything the tutorial needs to put the study screen back the way it was
  at the start of a step: the study's metadata (words, structure, colors,
  layers, language, box style), the notes, what was selected, any smart
  highlight colors, and two pieces of screen state.
  Plain JSON, so it can be kept in localStorage.
*/
export type PracticeState = {
  metadata: StudyMetadata;
  notes: string;
  notesOn: boolean;
  infoPaneAction: InfoPaneActionType;
  /** Which side-panel accordion sections were open (Verb Conjugations...). */
  openSections?: Record<string, string | number | boolean | null>;
  /** What was selected (a step such as "Click New strophe" builds on it). Missing in older checkpoints. */
  selectedWordIds?: number[];
  selectedStropheIds?: number[];
  /**
    Smart Highlight / chip colors laid over the passage, which live outside
    the metadata: which highlight is on, the colors it painted, and the
    colors it covered (put back when it is cleared). Maps as entry lists.
  */
  highlights?: {
    activeHighlightIds: Record<ColorSource, string | null>;
    wordsColorMap: [number, ColorData][];
    highlightCache: [string, [number, ColorData | undefined][]][];
  };
};

export type PracticeControls = {
  capture: () => PracticeState;
  restore: (state: PracticeState) => void;
  /** Deselect all words and strophes (and close any color picker or gloss edit). */
  clearSelection: () => void;
  /** Close the right-hand info pane. */
  closeInfoPane: () => void;
  /** Close every strophe's open note (an open note hides its strophe's words). */
  closeNotes: () => void;
  /** Show the passage in English (the gloss) or in Hebrew. */
  setLanguage: (language: "english" | "hebrew") => void;
};
