import { DEFAULT_TEXT_COLOR } from "@/lib/colors";

export const IDENTICAL_WORD_COLOR_PALETTE: readonly string[] = [
  "#FF5A5F",
  "#64B5F6",
  "#81C784",
  "#FFEB3B",
  "#FFB74D",
  "#90A4AE",
  "#9575CD",
  "#00BCD4",
  "#F06292",
  "#A1887F",
  "#FFCFB5",
  "#BBDEFB",
  "#C8E6C9",
  "#FFF9C4",
  "#FFE0B2",
  "#CFD8DC",
  "#D1C4E9",
  "#B2EBF2",
  "#F8BBD0",
  "#D7CCC8",
  "#E0001B",
  "#1976D2",
  "#388E3C",
  "#AFB42B",
  "#D2840E",
  "#607D8B",
  "#673AB7",
  "#0097A7",
  "#E91E63",
  "#795548",
];

// Font colour for fills where the automatic light/dark pick isn't what the set
// calls for. The first six colours are a set with black text; red (#FF5A5F)
// sits just under the automatic cut-off and would otherwise get white text.
export const IDENTICAL_WORD_TEXT_COLOR: Readonly<Record<string, string>> = {
  "#FF5A5F": "#000000",
};

const hexToRgb = (hex: string) => {
  const normalized = hex?.trim().toUpperCase();
  if (!normalized || !/^#?[0-9A-F]{6}$/.test(normalized.replace("#", ""))) {
    return null;
  }
  const value = normalized.replace("#", "");
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
};

/** Font colour for a Motif repeated-word fill: a preset, else black/white by lightness. */
export const identicalWordTextColor = (fill: string): string => {
  const preset = IDENTICAL_WORD_TEXT_COLOR[fill?.trim().toUpperCase()];
  if (preset) {
    return preset;
  }
  const rgb = hexToRgb(fill);
  if (!rgb) {
    return DEFAULT_TEXT_COLOR;
  }
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.6 ? "#000000" : "#FFFFFF";
};
