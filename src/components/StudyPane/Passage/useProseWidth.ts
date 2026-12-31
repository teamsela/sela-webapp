import { useLayoutEffect, type RefObject } from "react";

import { READING_WIDTH } from "./readingWidth";

/**
 * Tells the passage how wide the screen is, in its own (unzoomed) pixels, as
 * `--screen-width`. Where poetry sets the width of the boxes, prose beside it can't
 * be sized as a share of its box, so it is sized from the screen instead.
 */
export const useScreenWidth = (passageRef: RefObject<HTMLElement>) => {
  useLayoutEffect(() => {
    const zoomed = passageRef.current?.querySelector<HTMLElement>("#selaPassage");
    if (!zoomed) return;
    const report = () => {
      if (zoomed.offsetWidth) zoomed.style.setProperty("--screen-width", `${zoomed.offsetWidth}px`);
    };
    report();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(report);
    observer.observe(zoomed);
    return () => observer.disconnect();
  }, [passageRef]);
};

/** The borders and padding of a stanza and a strophe, on both sides of the words. */
const BOX_FRAME = 62;
/** The column of in-text counts beside them. */
const COUNTS = 63;

/**
 * How wide a line of prose may get in a single language: the reading width or the
 * screen, whichever is less. `sharesScreen`: with other stanzas beside it, half the
 * screen, unless that is too narrow to read. `besideCounts`: the in-text counter is on.
 */
export const proseWidth = (sharesScreen: boolean, besideCounts: boolean): string => {
  const screen = "var(--screen-width, 100vw)";
  const share = sharesScreen ? `clamp(${screen} / 2, (1100px - ${screen}) * 9999, ${screen})` : screen;
  return `calc(min(${READING_WIDTH}px, ${share}) - ${BOX_FRAME + (besideCounts ? COUNTS : 0)}px)`;
};
