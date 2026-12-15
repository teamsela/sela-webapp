import { FALLBACK_SWATCH_GROUPS } from "./colors";

// Unmarked forms (3ms perfect, ms imperative) have no affix letter, so the
// bare root is framed instead of filled: a solid border in the darkest shade
// of the chip's palette row (2ms #1A237E, 3ms #64B5F6 -> #0D47A1), the same
// convention as the Accents tool's boxed border for a unit. On a word box
// with no fill a faint tint, the row's lightest shade, keeps it visible at a
// glance; on a filled box (e.g. the English PGN colours) the box colour does
// that job and the frame stands alone, so the two never blend.

const rowOf = (fill: string) => {
  const target = fill.toUpperCase();
  return FALLBACK_SWATCH_GROUPS.find((group) =>
    group.some((swatch) => swatch.toUpperCase() === target),
  );
};

const scale = (fill: string, toward: number, amount: number) => {
  const m = /^#([0-9a-f]{6})$/i.exec(fill.trim());
  if (!m) return fill;
  const n = parseInt(m[1], 16);
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((v) => Math.round(v + (toward - v) * amount).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();
};

export const unmarkedBorderColor = (chipFill: string): string =>
  rowOf(chipFill)?.[0] ?? scale(chipFill, 0, 0.55);

export const unmarkedTintColor = (chipFill: string): string =>
  rowOf(chipFill)?.[6] ?? scale(chipFill, 255, 0.9);
