import React from "react";

/**
 * Makes a stanza or strophe wide enough for its heading in a single language,
 * where the boxes are otherwise as wide as their longest line. The heading itself
 * is laid over whatever width there is, so this unseen copy of its text, with no
 * height, asks for the room. A long heading asks for 400px at most: beyond that it
 * wraps, or is cut short with an ellipsis. Drawn by CSS, so the text is on the page
 * only once for searching, copying and screen readers.
 */
export const HeadingWidth = ({ text, reserve }: {
  text: string;
  /** The heading's own padding and the buttons beside it, in pixels. */
  reserve: number;
}) => (
  <div
    aria-hidden="true"
    data-heading-width={text}
    className="pointer-events-none invisible h-0 max-w-[400px] overflow-hidden whitespace-nowrap text-base font-semibold before:content-[attr(data-heading-width)]"
    style={{ paddingInlineEnd: reserve }}
  />
);
