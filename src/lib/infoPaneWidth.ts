/*
  How wide the Smart Tools panel opens. Strophe notes and the tools' labels need
  the room, and wrapped text stops at a reading width, so the panel takes what the
  passage leaves on the screen, up to a comfortable width of its own.
*/

/** The passage at its reading width (800px), with its margins and scroll bar. */
const PASSAGE_ROOM = 848;
/** The panel is never narrower than this by default, even if the passage must shrink. */
const SMALLEST_DEFAULT = 360;
/** As wide as it gets by default: this, or 30% of a large screen. */
const COMFORTABLE = 480;

/** The narrowest and widest the panel can be dragged. */
export const infoPaneLimits = (viewport: number) => ({ min: viewport / 4, max: viewport / 2 });

/** The passage's margins and its scroll bar. */
const PASSAGE_EDGES = 32;

/** How far the panel must be pulled past the passage's longest line before it follows. */
const RESISTANCE = 48;

/** The widest the panel can be without the passage having to scroll. */
const widthBeside = (viewport: number, passage: number) => Math.floor(viewport - passage - PASSAGE_EDGES / 2);

/**
 * Where a drag of the panel's edge ends up. Prose makes room and so does white space, but
 * a line of poetry can't: there the panel stops, unless it is pulled on well past it.
 * `passage`: what the passage can't do without, if anything.
 */
export const stopAtPassage = (width: number, viewport: number, passage: number | undefined): number => {
  if (passage === undefined) return width;
  const stop = widthBeside(viewport, passage);
  return width > stop && width < stop + RESISTANCE ? stop : width;
};

/**
 * The panel's width: as the user dragged it (null if they haven't), within its limits.
 * `passage`: what the passage can't do without, if anything (poetry can't shrink). The
 * panel opens narrower if that is enough to keep the passage from scrolling sideways.
 */
export const infoPaneWidth = (viewport: number, dragged: number | null, passage = 0): number => {
  const { min, max } = infoPaneLimits(viewport);
  const roomy = Math.min(viewport - PASSAGE_ROOM, Math.max(COMFORTABLE, viewport * 0.3));
  const besidePassage = widthBeside(viewport, passage);
  const fitting = besidePassage >= Math.max(min, SMALLEST_DEFAULT) ? Math.min(roomy, besidePassage) : roomy;
  const width = dragged ?? Math.max(SMALLEST_DEFAULT, fitting);
  return Math.min(max, Math.max(min, width));
};

/** The width the panel leaves for text when it opens. */
export const roomBesidePanel = (viewport: number) => viewport - infoPaneWidth(viewport, null) - PASSAGE_EDGES;
