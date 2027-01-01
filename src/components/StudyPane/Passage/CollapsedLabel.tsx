import React from "react";

/**
 * What a collapsed strophe or stanza says it holds: its verse numbers, bold and small as
 * in the text, and its heading. The numbers come first in reading order, so on the right
 * in Hebrew. The heading's own language sets its side, as when open: English on the left,
 * Hebrew on the right. In parallel both are centered together. With `alignWith` the headings of a group start level, past its widest numbers.
 */
export const CollapsedLabel = ({ verses, alignWith, heading, color, rtl = false, centered = false, editor, className = "" }: {
  verses: string;
  /** The verse numbers of the whole group, open or collapsed, so that headings don't shift as others collapse. */
  alignWith?: string[];
  heading?: string;
  color: string;
  rtl?: boolean;
  centered?: boolean;
  /** The text box that takes the heading's place while it is typed in, and its text. */
  editor?: { text: string; box: React.ReactNode };
  className?: string;
}) => (
  <span
    data-collapsed-label
    dir={rtl ? "rtl" : "ltr"}
    className={`flex w-full items-baseline gap-2 whitespace-nowrap text-base ${centered ? "justify-center" : ""} ${className}`}
    style={{ color }}
  >
    {/* The group's numbers, one under the other and unseen, make the room. */}
    <span
      dir="ltr"
      data-room={alignWith?.join("\n")}
      className={`shrink-0 text-xs font-bold leading-6 ${rtl ? "text-right" : "text-left"} ${alignWith ? "after:invisible after:block after:h-0 after:overflow-hidden after:whitespace-pre after:content-[attr(data-room)]" : ""}`}
    >
      {verses}
    </span>
    {editor ? (
      // Centered, the box is as wide as its text, so the numbers stay beside it.
      <span className={`relative min-w-0 ${centered ? "-mx-1 px-1" : "-mx-[5px] flex-1"}`}>
        {centered && <span aria-hidden="true" className="invisible block overflow-hidden whitespace-pre font-semibold">{editor.text}</span>}
        <span className={centered ? "absolute inset-x-0 top-1/2 -translate-y-1/2" : "block"}>{editor.box}</span>
      </span>
    ) : heading && <span dir="auto" className={`min-w-0 truncate font-semibold ${centered ? "" : "flex-1 text-start"}`}>{heading}</span>}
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
    <span dir="ltr" className={`text-center text-xs font-bold ${needsTwoRows(verses) ? "w-min" : "whitespace-nowrap"} ${twoRows ? "min-h-8" : ""}`}>{verses.replace("-", "-\u200b")}</span>
    {heading && <span dir="auto" className="max-h-[300px] truncate text-base font-semibold [writing-mode:vertical-rl]">{heading}</span>}
  </span>
);
