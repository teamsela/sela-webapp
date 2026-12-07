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

export const FALLBACK_SWATCH_GROUPS: string[][] = [
  // Red: more saturated and slightly cooler than Material Red, whose muted
  // shades read as brick/orange next to the deep-orange column.
  ["#A00010", "#D0021B", "#EE1C25", "#F5626A", "#FFC2C6", "#FFE0E2", "#FFF0F1"],
  ["#880E4F", "#C2185B", "#E91E63", "#F06292", "#F8BBD0", "#FCE0EA", "#FEF0F4"],
  ["#4A148C", "#7B1FA2", "#9C27B0", "#BA68C8", "#E1BEE7", "#EFE4F5", "#F7F2FA"],
  ["#311B92", "#512DA8", "#673AB7", "#9575CD", "#D1C4E9", "#E9E3F6", "#F4F1FA"],
  ["#1A237E", "#303F9F", "#3F51B5", "#7986CB", "#C5CAE9", "#E3E6F7", "#F1F2FB"],
  ["#0D47A1", "#1976D2", "#2196F3", "#64B5F6", "#BBDEFB", "#E3F0FE", "#F1F8FE"],
  ["#01579B", "#0288D1", "#03A9F4", "#4FC3F7", "#B3E5FC", "#E0F2FE", "#F0F8FE"],
  ["#006064", "#0097A7", "#00BCD4", "#4DD0E1", "#B2EBF2", "#E0F7FA", "#F0FBFC"],
  ["#004D40", "#00796B", "#009688", "#4DB6AC", "#B2DFDB", "#E0F2F1", "#F0F8F8"],
  ["#194D33", "#388E3C", "#4CAF50", "#81C784", "#C8E6C9", "#E6F4E6", "#F2FAF2"],
  ["#33691E", "#689F38", "#8BC34A", "#AED581", "#DCEDC8", "#EFF7E6", "#F7FBF2"],
  ["#827717", "#AFB42B", "#CDDC39", "#DCE775", "#F0F4C3", "#F7FAE6", "#FBFCF2"],
  ["#F57F17", "#FBC02D", "#FFEB3B", "#FFF176", "#FFF9C4", "#FFFCDF", "#FFFEEF"],
  ["#FF6F00", "#FFA000", "#FFC107", "#FFD54F", "#FFECB3", "#FFF6DD", "#FFFAEE"],
  ["#E65100", "#F57C00", "#FF9800", "#FFB74D", "#FFE0B2", "#FFF0E0", "#FFF8F0"],
  ["#BF360C", "#E64A19", "#FF5722", "#FF8A65", "#FFCCBC", "#FFE6DF", "#FFF2EF"],
  ["#3E2723", "#5D4037", "#795548", "#A1887F", "#D7CCC8", "#EEEAE7", "#F6F4F3"],
  ["#263238", "#455A64", "#607D8B", "#90A4AE", "#CFD8DC", "#E7EEF2", "#F3F6F8"],
  ["#000000", "#525252", "#969696", "#D8D8D8", "#EFEFEF", "#FFFFFF", CLEAR_SWATCH],
] ;

const loadSwatchGroups = (): string[][] | undefined => {
  try {
    /* eslint-disable-next-line global-require */
    const swatchesModule = require("react-color/lib/components/swatches/Swatches");
    const rawSwatches = swatchesModule?.Swatches;
    const colors = rawSwatches?.defaultProps?.colors;
    if (!Array.isArray(colors)) {
      return undefined;
    }
    return colors
      .map((group: unknown) =>
        Array.isArray(group)
          ? group
              .map((color) =>
                typeof color === "string" && color.trim().length > 0 ? color : null,
              )
              .filter((color): color is string => Boolean(color))
          : [],
      )
      .filter((group) => group.length > 0);
  } catch {
    return undefined;
  }
};

const normalizeSwatchHex = (hex: string): string => hex.trim().toUpperCase();

export const USER_SWATCH_GROUPS: readonly string[][] =
  loadSwatchGroups()?.map((group) => group.map(normalizeSwatchHex)) ??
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
