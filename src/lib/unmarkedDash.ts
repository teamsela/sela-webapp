// Dashed edge for unmarked forms whose colour is dark (2ms): mid grey on a
// light word box, a lighter grey on a dark one (e.g. the English 2ms fill).
export const UNMARKED_DARK_OUTLINE = "#9CA3AF";
export const UNMARKED_DARK_OUTLINE_ON_DARK = "#D1D5DB";

const parseHex = (color: string): [number, number, number] | null => {
  const m = /^#([0-9a-f]{6})/i.exec(color.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const luminance = ([r, g, b]: [number, number, number]) => {
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const contrast = (a: [number, number, number], b: [number, number, number]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const toHex = (rgb: [number, number, number]) =>
  `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

// Pick the dash colour for an unmarked mark so it reads on the word box
// behind it: dark chips (2ms) take grey, lighter on dark boxes; light chips
// keep their own colour unless it melts into the box (a 3ms dash on the
// English 3ms fill), when a darker shade of it is used.
export const unmarkedDashColor = (chipFill: string, chipText: string, boxFill: string): string => {
  const box = parseHex(boxFill) ?? [255, 255, 255];
  const boxIsDark = luminance(box) < 0.3;
  if (chipText === "#FFFFFF") {
    return boxIsDark ? UNMARKED_DARK_OUTLINE_ON_DARK : UNMARKED_DARK_OUTLINE;
  }
  const chip = parseHex(chipFill);
  if (!chip || contrast(chip, box) >= 2) return chipFill;
  const shade: [number, number, number] = boxIsDark
    ? [chip[0] + (255 - chip[0]) * 0.5, chip[1] + (255 - chip[1]) * 0.5, chip[2] + (255 - chip[2]) * 0.5]
    : [chip[0] * 0.6, chip[1] * 0.6, chip[2] * 0.6];
  return toHex(shade);
};
