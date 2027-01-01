import React from "react";

/**
 * What a collapsed strophe or stanza says it holds: its verse numbers, bold and small as
 * in the text, then its heading. The numbers come first in reading order, so on the right
 * in Hebrew.
 */
export const CollapsedLabel = ({ verses, heading, color, rtl = false, className = "" }: {
  verses: string;
  heading?: string;
  color: string;
  rtl?: boolean;
  className?: string;
}) => (
  <span
    data-collapsed-label
    dir={rtl ? "rtl" : "ltr"}
    className={`flex w-full items-baseline gap-2 whitespace-nowrap text-base ${className}`}
    style={{ color }}
  >
    <span dir="ltr" className="shrink-0 text-xs font-bold leading-6">{verses}</span>
    {heading && <span dir="auto" className="min-w-0 truncate font-semibold">{heading}</span>}
  </span>
);

/** More than five characters don't fit beside each other in a collapsed stanza's column. */
export const needsTwoRows = (verses: string) => verses.length > 5;

/**
 * The same for a stanza collapsed beside others, which is only as wide as its button. The
 * numbers stay upright, on two rows when long; the heading runs down the column.
 * With `twoRows` a short number keeps the room of two, so headings side by side start level.
 */
export const CollapsedColumnLabel = ({ verses, heading, color, twoRows = false }: { verses: string; heading?: string; color: string; twoRows?: boolean }) => (
  <span data-collapsed-label className="mt-1 flex flex-col items-center gap-2 pb-3" style={{ color }}>
    <span dir="ltr" className={`text-center text-xs font-bold ${needsTwoRows(verses) ? "w-min" : "whitespace-nowrap"} ${twoRows ? "min-h-8" : ""}`}>{verses.replace("–", "–\u200b")}</span>
    {heading && <span dir="auto" className="max-h-[300px] truncate text-base font-semibold [writing-mode:vertical-rl]">{heading}</span>}
  </span>
);
