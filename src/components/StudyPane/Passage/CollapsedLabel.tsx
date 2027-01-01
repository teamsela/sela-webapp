import React from "react";

/**
 * What a collapsed strophe or stanza says it holds: its heading, where it also is when
 * open, and at the end of the row, by the buttons, its verse numbers, bold and small as
 * in the text. In Hebrew the row runs the other way.
 */
export const CollapsedLabel = ({ verses, heading, color, rtl = false, centered = false, editor, edit, className = "" }: {
  verses: string;
  heading?: string;
  color: string;
  rtl?: boolean;
  /** In parallel the heading is centered between the languages (see ParallelHeading). */
  centered?: boolean;
  /** The text box that takes the heading's place while it is typed in, and its text. */
  editor?: { text: string; box: React.ReactNode };
  /** Makes the heading, without the numbers, a button. With no heading the placeholder shows on hover. */
  edit?: { onClick: () => void; placeholder: string; buttonProps?: React.ButtonHTMLAttributes<HTMLButtonElement> & { [key: `data-${string}`]: string | number } };
  className?: string;
}) => {
  // The box and the button reach 5px past the text, level with it.
  const slot = centered ? "-mx-1 min-w-0" : "-mx-[5px] min-w-0 flex-1";
  const textSide = rtl ? "text-right" : "text-start";
  return (
    <span
      data-collapsed-label
      dir={rtl ? "rtl" : "ltr"}
      className={`flex w-full items-baseline gap-3 whitespace-nowrap text-base ${centered ? "justify-center" : ""} ${className}`}
      style={{ color }}
    >
      {editor ? (
        // Centered, the box is as wide as its text.
        <span data-collapsed-heading className={`relative ${slot} ${centered ? "px-1" : ""}`}>
          {centered && <span aria-hidden="true" className="invisible block overflow-hidden whitespace-pre font-semibold">{editor.text}</span>}
          <span className={centered ? "absolute inset-x-0 top-1/2 -translate-y-1/2" : "block"}>{editor.box}</span>
        </span>
      ) : edit ? (
        <span data-collapsed-heading className={slot}>
          <button
            type="button"
            onClick={edit.onClick}
            title={heading ? "Edit heading" : "Add heading"}
            aria-label={heading || edit.placeholder.replace("...", "")}
            {...edit.buttonProps}
            className={`group/heading -my-0.5 block rounded py-0.5 hover:bg-theme active:bg-transparent ${centered ? "max-w-full px-1" : "w-full px-[5px]"}`}
          >
            <span dir="auto" className={`block truncate ${textSide} font-semibold ${heading ? "" : "italic opacity-0 transition-opacity group-hover/heading:opacity-50 group-focus-visible/heading:opacity-50"}`}>
              {heading || edit.placeholder}
            </span>
          </button>
        </span>
      ) : (
        // Without a heading, an empty one keeps the numbers at the same height.
        <span data-collapsed-heading dir="auto" className={`min-w-0 truncate font-semibold ${centered ? "" : `flex-1 ${textSide}`}`}>{heading || "\u200b"}</span>
      )}
      <span data-collapsed-verses dir="ltr" className={`shrink-0 text-xs font-bold leading-6 ${centered ? "absolute right-4 top-1/2 -translate-y-1/2" : ""}`}>{verses}</span>
    </span>
  );
};

/**
 * A stanza collapsed beside others is only as wide as its button, so it shows just its
 * verse numbers, upright, on two rows when more than five characters long. They start
 * level with the first row of the stanza beside it: a collapsed strophe or a heading
 * ("row"), or a verse, a little lower and lower still in word boxes ("verse", "boxedVerse").
 */
export const CollapsedColumnLabel = ({ verses, color, level }: { verses: string; color: string; level: "row" | "verse" | "boxedVerse" }) => (
  <span data-collapsed-label className={`flex justify-center pb-3 ${{ row: "pt-5", verse: "pt-[22px]", boxedVerse: "pt-[26px]" }[level]}`} style={{ color }}>
    <span dir="ltr" className={`text-center text-xs font-bold ${verses.length > 5 ? "w-min" : "whitespace-nowrap"}`}>{verses.replace("-", "-\u200b")}</span>
  </span>
);
