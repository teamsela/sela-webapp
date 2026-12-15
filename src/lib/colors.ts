// Per-word color defaults: how a word box looks when it has NO colour of
// that kind stored. "No colour" means the property is absent from the word's
// colour data; a colour the user picks is always stored and shown as a colour,
// even if it happens to look like the default.
export const DEFAULT_COLOR_FILL = "#FFFFFF";
export const DEFAULT_TEXT_COLOR = "#525252";
// Resting border of an uncoloured box. Older studies (and the Smart Highlight
// palettes) store this exact value to mean "no border colour", so it is kept as
// a reserved value: a stored "#D9D9D9" border still draws as no border colour.
// The palette's light grey is therefore #D8D8D8 (see FALLBACK_SWATCH_GROUPS),
// which draws as a real, thicker border.
export const DEFAULT_BORDER_COLOR = "#D9D9D9";

// Per-layer color defaults.
export const DEFAULT_LAYER_FILL = "#D9D9D9";
export const DEFAULT_LAYER_BORDER = "transparent";
export const DEFAULT_LAYER_TEXT = "#000000";

// The "no color" swatch (bottom-right of the palette). react-color renders it
// as a checkerboard; choosing it removes that one colour (fill, border or font)
// from the selection, returning it to its default.
export const CLEAR_SWATCH = "transparent";

// Toolbar indicator value when the selection has different colours: no swatch
// is ticked.
export const MIXED_COLOR = "";

/** True when a word/strophe border is an actual chosen colour (drawn thicker). */
export const hasBorderColor = (border?: string | null): boolean =>
  !!border &&
  border !== CLEAR_SWATCH &&
  border.toUpperCase() !== DEFAULT_BORDER_COLOR;

/**
 * Border for a tool chip in the side panels. A coloured chip has no grey edge:
 * unless it carries a real border colour of its own, its border takes its fill
 * colour. A blank (white) chip keeps the grey outline so it stays visible.
 */
export const chipBorderColor = (fill?: string | null, border?: string | null): string => {
  if (hasBorderColor(border)) return border as string;
  if (fill && fill !== CLEAR_SWATCH && fill.toUpperCase() !== DEFAULT_COLOR_FILL) return fill;
  return DEFAULT_BORDER_COLOR;
};

/**
 * Value for the toolbar's colour indicator: the stored colour, or CLEAR_SWATCH
 * when none is stored (so "No color" is ticked, not white or grey).
 */
export const indicatorColor = (
  color: string | undefined,
  kind: "fill" | "border" | "text",
): string => {
  if (!color) return CLEAR_SWATCH;
  if (kind === "border" && !hasBorderColor(color)) return CLEAR_SWATCH;
  return color.startsWith("#") ? color.toUpperCase() : color;
};

// Rows run dark -> light. The bottom (7th) row is the strophe-background
// tint. Each colour stands out from white by a similar amount (CIEDE2000 7-10
// vs white), so every coloured strophe reads at a glance, yet stays well
// below the word-box shades so coloured words still stand out on it. Hues are
// kept apart so the swatches are distinguishable from one another.
export const FALLBACK_SWATCH_GROUPS: string[][] = [
  // Red: fully saturated true reds. The dark rows lean very slightly cool to
  // stay clear of deep orange; the light rows sit on pure red (hue 0) so they
  // read as red rather than pink.
  ["#B0000E", "#E0001B", "#FF1A22", "#FF5A5F", "#FFB3B3", "#FFD8D8", "#FFEAEA"],
  ["#880E4F", "#C2185B", "#E91E63", "#F06292", "#F8BBD0", "#FCE0EA", "#FFEEF4"],
  ["#4A148C", "#7B1FA2", "#9C27B0", "#BA68C8", "#E1BEE7", "#EFE4F5", "#F9EEFF"],
  ["#311B92", "#512DA8", "#673AB7", "#9575CD", "#D1C4E9", "#E9E3F6", "#F5F0FF"],
  ["#1A237E", "#303F9F", "#3F51B5", "#7986CB", "#C5CAE9", "#E3E6F7", "#EFF1FF"],
  ["#0D47A1", "#1976D2", "#2196F3", "#64B5F6", "#BBDEFB", "#D7EBFD", "#E5F3FE"],
  ["#01579B", "#0288D1", "#03A9F4", "#4FC3F7", "#B3E5FC", "#D4F0FE", "#E5F6FE"],
  ["#006064", "#0097A7", "#00BCD4", "#4DD0E1", "#B2EBF2", "#D4F4F8", "#E5F8FB"],
  ["#004D40", "#00796B", "#009688", "#4DB6AC", "#B2DFDB", "#D2ECE9", "#E3F3F1"],
  ["#194D33", "#388E3C", "#4CAF50", "#81C784", "#C8E6C9", "#DFF1E0", "#EBF6EC"],
  ["#33691E", "#689F38", "#8BC34A", "#AED581", "#DCEDC8", "#EBF5E0", "#F3F9EC"],
  ["#939828", "#AFB42B", "#CDDC39", "#DCE775", "#F0F4C3", "#F6F9DD", "#FAFBEA"],
  ["#CFB205", "#EBD107", "#FFEB3B", "#FFF176", "#FFF9C4", "#FFFCDF", "#FFFDEC"],
  // Warm yellow (daisy, darkening to mustard; kept on the yellow side of
  // amber), then two clean oranges. Each base swatch sits at the most
  // saturated colour sRGB has for its hue, and the darker rows keep full
  // saturation so none of them turn brown.
  ["#C89704", "#E8BB06", "#FFDB08", "#FFE678", "#FBEEB4", "#FDF6D6", "#FDFAE7"],
  ["#BF7803", "#E19304", "#FFAC06", "#FFB74C", "#FCDFB4", "#FDECD3", "#FEF3E5"],
  ["#C05102", "#E16503", "#FE7904", "#FF985B", "#FFCFB5", "#FFE4D5", "#FFEEE5"],
  ["#3E2723", "#5D4037", "#795548", "#A1887F", "#D7CCC8", "#E3DBD9", "#EDE8E6"],
  ["#263238", "#455A64", "#607D8B", "#90A4AE", "#CFD8DC", "#DFE5E7", "#E9EDEF"],
  ["#000000", "#525252", "#969696", "#D8D8D8", "#EFEFEF", "#FFFFFF", CLEAR_SWATCH],
] ;

// The colours a user can pick: the toolbar palette, minus the "No color" box.
export const USER_SWATCH_GROUPS: readonly string[][] =
  FALLBACK_SWATCH_GROUPS.map((group) => group.filter((color) => color !== CLEAR_SWATCH));

const USER_SWATCH_LIST = Array.from(
  new Set(USER_SWATCH_GROUPS.flat()),
);

export const USER_SWATCH_COLORS = USER_SWATCH_LIST;

type Rgb = { r: number; g: number; b: number };

type ColorTriplet = {
  fill?: string;
  border?: string;
  text?: string;
};

const HEX_COLOR_PATTERN = /^#([0-9A-F]{6})$/i;

const normalizeHex = (hex: string): string | null => {
  if (!hex) {
    return null;
  }

  let value = hex.trim();
  if (!value.startsWith("#")) {
    value = `#${value}`;
  }

  const digits = value.slice(1);

  if (digits.length === 3 || digits.length === 4) {
    const expanded = digits
      .slice(0, 3)
      .split("")
      .map((char) => char + char)
      .join("");
    return `#${expanded.toUpperCase()}`;
  }

  if (digits.length === 6 || digits.length === 8) {
    return `#${digits.slice(0, 6).toUpperCase()}`;
  }

  return null;
};

const hexToRgb = (hex: string): Rgb | null => {
  const normalized = normalizeHex(hex);
  if (!normalized || !HEX_COLOR_PATTERN.test(normalized)) {
    return null;
  }

  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
};

const USER_SWATCH_WITH_RGB = USER_SWATCH_LIST.map((hex) => ({
  hex,
  rgb: hexToRgb(hex),
})).filter((entry) => entry.rgb !== null) as { hex: string; rgb: Rgb }[];

const colorDistance = (a: Rgb, b: Rgb): number => {
  return (
    Math.pow(a.r - b.r, 2) +
    Math.pow(a.g - b.g, 2) +
    Math.pow(a.b - b.b, 2)
  );
};

export const clampHexToUserSwatch = (hex: string): string => {
  // The reserved "no border colour" value is not a colour: leave it alone.
  if (hex.toUpperCase() === DEFAULT_BORDER_COLOR) return hex;
  const color = hexToRgb(hex);
  if (!color || USER_SWATCH_WITH_RGB.length === 0) {
    return hex;
  }

  let closestHex = USER_SWATCH_WITH_RGB[0].hex;
  let minDistance = Number.POSITIVE_INFINITY;

  USER_SWATCH_WITH_RGB.forEach((candidate) => {
    const distance = colorDistance(candidate.rgb, color);
    if (distance < minDistance) {
      minDistance = distance;
      closestHex = candidate.hex;
    }
  });

  return closestHex;
};

export const clampPaletteToUserColors = <T extends ColorTriplet>(palette: T): T => {
  const normalized = { ...palette };
  if (palette.fill) {
    normalized.fill = clampHexToUserSwatch(palette.fill);
  }
  if (palette.border) {
    normalized.border = clampHexToUserSwatch(palette.border);
  }
  if (palette.text) {
    normalized.text = clampHexToUserSwatch(palette.text);
  }
  return normalized;
};
