import { FALLBACK_SWATCH_GROUPS } from "./colors";

// Unmarked forms (3ms perfect, ms imperative) have no affix letter, so the
// root is outlined instead of filled: a thin dashed border in the darkest
// shade of the chip's own palette row (2ms #303F9F -> #1A237E, 3ms #64B5F6 ->
// #0D47A1). One fixed colour per person keeps the mark tied to its legend
// chip and reads on white, tinted and dark word boxes alike.
export const unmarkedDashColor = (chipFill: string): string => {
  const target = chipFill.toUpperCase();
  const row = FALLBACK_SWATCH_GROUPS.find((group) =>
    group.some((swatch) => swatch.toUpperCase() === target),
  );
  if (row) return row[0];
  // Not a palette colour: darken it instead.
  const m = /^#([0-9a-f]{6})$/i.exec(chipFill.trim());
  if (!m) return chipFill;
  const n = parseInt(m[1], 16);
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((v) => Math.round(v * 0.45).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();
};
