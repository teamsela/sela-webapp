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

/**
 * The panel's width: as the user dragged it (null if they haven't), within its limits.
 * `passage`: how wide the passage is with its margins. Poetry can't shrink, so the
 * panel opens narrower if that is enough to keep the passage from scrolling sideways.
 */
export const infoPaneWidth = (viewport: number, dragged: number | null, passage = 0): number => {
  const { min, max } = infoPaneLimits(viewport);
  const roomy = Math.min(viewport - PASSAGE_ROOM, Math.max(COMFORTABLE, viewport * 0.3));
  const besidePassage = viewport - passage - PASSAGE_EDGES / 2;
  const fitting = besidePassage >= Math.max(min, SMALLEST_DEFAULT) ? Math.min(roomy, besidePassage) : roomy;
  const width = dragged ?? Math.max(SMALLEST_DEFAULT, fitting);
  return Math.min(max, Math.max(min, width));
};

/** The width the panel leaves for text when it opens. */
export const roomBesidePanel = (viewport: number) => viewport - infoPaneWidth(viewport, null) - PASSAGE_EDGES;
