import { useEffect, useState } from "react";
import { wrapText } from "@/lib/utils";
import type { PassageDisplayMode } from "./PassageBlock";

/*
  The size of a uniform word box: as small as its words allow, so that as many
  as possible fit on a row. Text is full size when it fits on one line, and
  never larger. English may take two smaller lines, or three smaller still; Hebrew and transliteration are always on one, so on their own
  their boxes are one line tall. Beside the English they are as tall as the
  English, to keep the lines level.
*/
const TEXT_SIDE_PADDING = 4;
/** How much of the box's height English may fill: one line at full size, two at 14px, three at 10px. */
const TEXT_HEIGHT = 30;
/** The room a verse number has at the start of its box, enough for one digit; each further digit needs more. */
const VERSE_NUMBER_WIDTH = 10;
const DIGIT_WIDTH = 6;
const extraDigits = (verse: number) => (String(verse).length - 1) * DIGIT_WIDTH;

/** Keeps the text clear of the box's sides and of a long verse number. */
export const uniformTextPadding = (verse: number | null) => ({
  paddingInlineStart: TEXT_SIDE_PADDING + (verse === null ? 0 : extraDigits(verse)),
  paddingInlineEnd: TEXT_SIDE_PADDING,
});

const FONT_SIZES = [
  { px: 16, className: "text-base" },
  { px: 14, className: "text-sm" },
  { px: 12, className: "text-xs" },
  { px: 10, className: "text-2xs" },
  { px: 8, className: "text-3xs" },
  { px: 6, className: "text-4xs" },
];

/** Inside the box's border and padding (4px on each side), in px. */
export const uniformBoxSize = (displayMode: PassageDisplayMode, isParallel: boolean) => ({
  width: { hebrew: 76, transliteration: 104, gloss: 88 }[displayMode],
  height: displayMode === "gloss" || isParallel ? 32 : 20,
});

let canvas: HTMLCanvasElement | undefined;

/**
 * The largest font size at which the text fits its uniform box, beside the verse number if it has one.
 * letterSpace: what the letters' highlighting adds to the text's width.
 */
export const uniformFontSize = (text: string, displayMode: PassageDisplayMode, verse: number | null, letterSpace = 0): string => {
  canvas ??= document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return FONT_SIZES[0].className;
  const { width } = uniformBoxSize(displayMode, false);
  const room = width - 2 * TEXT_SIDE_PADDING - (verse === null ? 0 : VERSE_NUMBER_WIDTH + extraDigits(verse)) - letterSpace;
  // The page's own fonts: the Hebrew one is the user's choice.
  const family = getComputedStyle(document.body).fontFamily || "Satoshi";
  const fits = ({ px }: { px: number }) => {
    context.font = `${px}px ${family}`;
    return displayMode === "gloss" ? wrapText(text, context, room) <= Math.floor(TEXT_HEIGHT / px) : context.measureText(text).width <= room;
  };
  return FONT_SIZES.find(fits)?.className ?? "text-5xs";
};

/** Draws a uniform box again when a font arrives (or the Hebrew font is changed), as its text's width changes. */
export const useRedrawOnFontLoad = (enabled: boolean) => {
  const [, setLoads] = useState(0);
  useEffect(() => {
    if (!enabled || !document.fonts?.addEventListener) return;
    const redraw = () => setLoads((n) => n + 1);
    document.fonts.addEventListener("loadingdone", redraw);
    return () => document.fonts.removeEventListener("loadingdone", redraw);
  }, [enabled]);
};
