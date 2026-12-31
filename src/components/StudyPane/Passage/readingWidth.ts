// How wide prose gets before it wraps. It stops at a comfortable reading width, in
// the middle of a wide screen (long lines make it hard to find the next one), until
// the user drags the edge of a stanza: see WidthHandle. Poetry sets its own width.
//
// #selaPassage carries the width as CSS variables, which everything below it reads,
// so that a drag needs no rendering: --reading-width, --stanza-limit (below) and
// --screen-width (useScreenWidth).

/** Pixels, or "full": the whole screen, whatever its size. */
export type ReadingWidth = number | "full";

export const READING_WIDTH = 800;
export const MIN_READING_WIDTH = 480;
/** Dragged this close to the edge of the screen, the passage fills it. */
const SNAP = 24;

const UNLIMITED = "100000px";
const SCREEN = "var(--screen-width, 100vw)";
/** The space on both sides of the passage. */
const PASSAGE_PADDING = 16;

/**
 * `sharesScreen`: other stanzas are beside it. A narrative verse is nearly always
 * long, so there a stanza stops at half the screen, to leave room to compare it with
 * the next (unless half would be too narrow to read, under 1100px). Not once the user
 * has chosen a width.
 */
export const readingWidthVariables = (width: ReadingWidth | undefined, sharesScreen: boolean): Record<string, string> => ({
  "--reading-width": width === "full" ? UNLIMITED : `${width ?? READING_WIDTH}px`,
  "--stanza-limit": width === undefined && sharesScreen
    ? `clamp((${SCREEN} - ${PASSAGE_PADDING}px) / 2, (1100px - ${SCREEN}) * 9999, ${UNLIMITED})`
    : UNLIMITED,
});

/** A stanza's greatest width in a single language. */
export const STANZA_WIDTH = "min(var(--reading-width), var(--stanza-limit), 100%)";
/**
 * The passage's in parallel, its padding included: the same for the stanzas as in a
 * single language, so they don't change size with the language.
 */
export const PARALLEL_WIDTH = `calc(var(--reading-width) + ${PASSAGE_PADDING}px)`;

/** The borders and padding of a stanza and a strophe, on both sides of the words. */
const BOX_FRAME = 62;
/** The column of in-text counts beside them. */
const COUNTS = 63;

/**
 * A line of prose in a single language. Among poetry the boxes are sized by their
 * lines, so prose can't be sized as a share of its box and brings its own limit.
 */
export const proseWidth = (besideCounts: boolean) =>
  `calc(min(var(--reading-width), var(--stanza-limit), ${SCREEN} - ${PASSAGE_PADDING}px) - ${BOX_FRAME + (besideCounts ? COUNTS : 0)}px)`;

/** The same in parallel: a language's share of what `frame` (borders, padding, the gap) leaves. */
export const parallelProseWidth = (share: number, frame: number) =>
  `calc((min(var(--reading-width), ${SCREEN} - ${PASSAGE_PADDING}px) - ${Math.round(frame)}px) * ${share.toFixed(3)})`;

/** The width a drag asks for, on a screen with room for `room`. */
export const draggedWidth = (width: number, room: number): ReadingWidth =>
  width >= room - SNAP ? "full" : Math.round(Math.max(Math.min(MIN_READING_WIDTH, room), width));
