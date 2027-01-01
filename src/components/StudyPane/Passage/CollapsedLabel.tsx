import React from "react";

/**
 * What a collapsed strophe or stanza says it holds: its verse numbers, bold and small as
 * in the text, and its heading. The numbers come first in reading order, so on the right
 * in Hebrew, and the heading right beside them. In the English view a heading typed in
 * Hebrew is on the right. In parallel both are centered together. With `alignWith` the headings of a group start level, past its widest numbers.
 */
export const CollapsedLabel = ({ verses, alignWith, heading, color, rtl = false, centered = false, editor, edit, className = "" }: {
  verses: string;
  /** The verse numbers of the whole group, open or collapsed, so that headings don't shift as others collapse. */
  alignWith?: string[];
  heading?: string;
  color: string;
  rtl?: boolean;
  centered?: boolean;
  /** The text box that takes the heading's place while it is typed in, and its text. */
  editor?: { text: string; box: React.ReactNode };
  /** Makes the heading, without the numbers, a button. With no heading the placeholder shows on hover. */
  edit?: { onClick: () => void; placeholder: string; buttonProps?: React.ButtonHTMLAttributes<HTMLButtonElement> & { [key: `data-${string}`]: string | number } };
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
    ) : edit ? (
      // Centered, the placeholder takes no room, so the numbers alone stay in the middle.
      <span className={centered ? (heading ? "-mx-1 min-w-0" : "-ml-2 w-0") : "-mx-[5px] min-w-0 flex-1"}>
        <button
          type="button"
          onClick={edit.onClick}
          title={heading ? "Edit heading" : "Add heading"}
          aria-label={heading || edit.placeholder.replace("...", "")}
          {...edit.buttonProps}
          className={`group/heading -my-0.5 block rounded py-0.5 hover:bg-theme active:bg-transparent ${centered ? `px-1 ${heading ? "max-w-full" : "ml-1 w-max"}` : "w-full px-[5px]"}`}
        >
          <span dir="auto" className={`block truncate ${rtl ? "text-right" : "text-start"} font-semibold ${heading ? "" : "italic opacity-0 transition-opacity group-hover/heading:opacity-50 group-focus-visible/heading:opacity-50"}`}>
            {heading || edit.placeholder}
          </span>
        </button>
      </span>
    ) : heading && <span dir="auto" className={`min-w-0 truncate font-semibold ${centered ? "" : `flex-1 ${rtl ? "text-right" : "text-start"}`}`}>{heading}</span>}
  </span>
);

/**
 * A stanza collapsed beside others is only as wide as its button, so it shows just its
 * verse numbers, upright, on two rows when more than five characters long. They start
 * level with the first verse number of an open strophe, which word boxes push down 4px.
 */
export const CollapsedColumnLabel = ({ verses, color, boxed }: { verses: string; color: string; boxed: boolean }) => (
  <span data-collapsed-label className={`flex justify-center pb-3 ${boxed ? "pt-[26px]" : "pt-[22px]"}`} style={{ color }}>
    <span dir="ltr" className={`text-center text-xs font-bold ${verses.length > 5 ? "w-min" : "whitespace-nowrap"}`}>{verses.replace("-", "-\u200b")}</span>
  </span>
);
