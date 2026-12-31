import { hasBorderColor } from "@/lib/colors";

/*
  The borders of strophes and stanzas. Zoomed in, a plain one keeps the thickness it has
  at 100% (--zoom-cap, set on #selaPassage), while one in a colour the user chose is
  part of the markup and grows with the text. A CSS border can't be thinner than a whole
  pixel before the zoom, so a transparent one holds the room and this draws the line.
*/
const FRAME =
  "border-transparent before:pointer-events-none before:absolute before:rounded before:shadow-[inset_0_0_0_var(--frame-width)_var(--frame-color)]";

/**
 * For a box with `rounded border-2`. Needs stropheFrame's variables. A plain line is 1.5px,
 * or 1px on a standard screen, which can only draw half a pixel as a blur.
 */
export const STROPHE_FRAME = `${FRAME} before:-inset-0.5 [--plain-line:1px] [@media(min-resolution:2dppx)]:[--plain-line:1.5px]`;

/** A chosen colour draws thicker (like word boxes), so it reads from a distance. */
export const stropheFrame = (color: string) =>
  ({
    "--frame-width": hasBorderColor(color) ? "4px" : "calc(var(--plain-line) * var(--zoom-cap, 1))",
    "--frame-color": color,
  }) as React.CSSProperties;

/** For a box with `rounded border`. */
export const STANZA_FRAME = `${FRAME} before:-inset-px [--frame-width:calc(1px*var(--zoom-cap,1))] [--frame-color:currentColor]`;
