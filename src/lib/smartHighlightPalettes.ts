import { ColorData } from "@/lib/data";
import { DEFAULT_BORDER_COLOR, DEFAULT_COLOR_FILL, DEFAULT_TEXT_COLOR } from "@/lib/colors";

// Smart Highlight colour tables for Syntax, Structure and Pausal forms.
// (Sounds/letters live in hebrewHighlights.ts, person/gender/number in
// personGenderNumber.ts, Motif in userColorPalette.ts.) Every colour is a
// swatch from the toolbar palette (FALLBACK_SWATCH_GROUPS in colors.ts) —
// see smartHighlightPalettes.test.ts. Studies saved with earlier colours keep
// them; only new highlighting uses these.

type Palette = Omit<ColorData, "source">;

// Every colour here is a swatch from the toolbar colour palette
// (FALLBACK_SWATCH_GROUPS), chosen as the closest match to the original
// curated colour. DEFAULT_BORDER_COLOR means "no border colour".
export const partsOfSpeechPalette: Record<string, Palette> = {
  "pos-verb": { fill: "#F8BBD0", border: DEFAULT_BORDER_COLOR, text: DEFAULT_TEXT_COLOR },
  "pos-noun": { fill: "#B3E5FC", border: DEFAULT_BORDER_COLOR, text: DEFAULT_TEXT_COLOR },
  "pos-adjective": { fill: "#DCEDC8", border: DEFAULT_BORDER_COLOR, text: DEFAULT_TEXT_COLOR },
  "pos-negative-particle": { fill: "#E0001B", border: DEFAULT_BORDER_COLOR, text: "#FFFFFF" },
  "pos-adverb": { fill: "#F06292", border: DEFAULT_BORDER_COLOR, text: "#FFFFFF" },
  "pos-object-marker": { fill: "#1A237E", border: DEFAULT_BORDER_COLOR, text: "#FFFFFF" },
  "pos-pronoun": { fill: "#00BCD4", border: DEFAULT_BORDER_COLOR, text: "#000000" },
  "pos-preposition": { border: "#000000" },
  "pos-interjection": { fill: "#FFF176", border: DEFAULT_BORDER_COLOR, text: DEFAULT_TEXT_COLOR },
  "pos-interrogative": { fill: "#FFB74C", border: DEFAULT_BORDER_COLOR, text: DEFAULT_TEXT_COLOR },
  "pos-conjunction": { fill: DEFAULT_COLOR_FILL, border: DEFAULT_BORDER_COLOR, text: DEFAULT_TEXT_COLOR },
  "pos-proper-noun": { fill: "#1976D2", text: "#FFFFFF" },
};

export const verbConjugationPalette: Record<string, Palette> = {
  "vc-perfect": { fill: "#F06292", border: "#E91E63", text: "#FFFFFF" },
  "vc-imperfect": { fill: "#1976D2", border: "#3F51B5", text: "#FFFFFF" },
  "vc-participle": { fill: "#4CAF50", border: "#388E3C", text: "#FFFFFF" },
  "vc-infinitive": { fill: "#9575CD", border: "#673AB7", text: "#FFFFFF" },
  "vc-imperative": { fill: "#FFF176", border: "#EBD107", text: "#000000" },
  "vc-cohortative": { fill: "#FFF176", border: "#EBD107", text: "#000000" },
  "vc-jussive": { fill: "#FFF176", border: "#EBD107", text: "#000000" },
};

export const verbalStemPalette: Record<string, Palette> = {
  "vs-qal": { fill: "#F8BBD0", border: DEFAULT_BORDER_COLOR, text: "#000000" },
  "vs-niphal": { fill: "#E91E63", border: DEFAULT_BORDER_COLOR, text: "#FFFFFF" },
  "vs-piel": { fill: "#B3E5FC", border: DEFAULT_BORDER_COLOR, text: "#000000" },
  "vs-pual": { fill: "#03A9F4", border: DEFAULT_BORDER_COLOR, text: "#FFFFFF" },
  "vs-hifil": { fill: "#DCEDC8", border: DEFAULT_BORDER_COLOR, text: "#000000" },
  "vs-hofal": { fill: "#4CAF50", border: DEFAULT_BORDER_COLOR, text: "#FFFFFF" },
  "vs-hitpael": { fill: "#388E3C", border: DEFAULT_BORDER_COLOR, text: "#FFFFFF" },
};


export type CategoryKey = "level-1" | "level-2" | "level-3" | "level-4" | "conjunctive";

type CategoryPalette = { fill: string; border: string; text: string };

/**
 * Hardcoded Smart Highlight palette, drawn from the toolbar swatch set
 * (see FALLBACK_SWATCH_GROUPS in @/lib/colors). Disjunctive levels run darkest
 * red (strongest) -> light pink (weakest); conjunctives use light green.
 */
export const CATEGORY_PALETTE: Record<CategoryKey, CategoryPalette> = {
  "level-1": { fill: "#B0000E", border: "#B0000E", text: "#FFFFFF" },
  "level-2": { fill: "#E0001B", border: "#E0001B", text: "#FFFFFF" },
  "level-3": { fill: "#FFB3B3", border: "#FFB3B3", text: "#000000" },
  "level-4": { fill: "#FFD8D8", border: "#FFD8D8", text: "#000000" },
  conjunctive: { fill: "#C8E6C9", border: "#C8E6C9", text: "#525252" },
};


export const PAUSAL_FILL = "#FFF176";
export const PAUSAL_TEXT = "#000000";
