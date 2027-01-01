// How wide the passage is. Until the user chooses, prose stops at a comfortable
// reading width, in the middle of a wide screen (long lines make it hard to find the
// next one), and poetry is as wide as its longest line. The user can drag the edge of
// a stanza (WidthHandle) or have it fill the screen (TextWidthBtn). Prose then wraps
// at that width. A line of poetry never wraps, so its boxes only gain white space.
//
// #selaPassage carries the width as CSS variables, which everything below it reads,
// so that a drag needs no rendering: those below, and --screen-width and
// --room-beside-panel (useScreenWidth).

/** Pixels, or "full": the whole screen, whatever its size. */
export type ReadingWidth = number | "full";

export const READING_WIDTH = 800;
export const MIN_READING_WIDTH = 480;
/** Dragged this close to the edge of the screen, the passage fills it. */
export const SNAP = 24;

const UNLIMITED = "100000px";
const SCREEN = "var(--screen-width, 100vw)";
/** The space on both sides of the passage. */
const PASSAGE_PADDING = 16;

const ROOM = `${SCREEN} - ${PASSAGE_PADDING}px`;
/** A collapsed stanza, beside others. */
export const COLLAPSED_STANZA = 46;

/** Beside others, a stanza of prose narrower than this is hard to read. */
export const MIN_COLUMN = 400;

/**
 * `beside`: stanzas are side by side, and are prose or poetry. A narrative verse is
 * nearly always long, so there a stanza stops at half the room there is beside an open
 * side panel (--room-beside-panel). Two can then be compared, and opening the panel
 * neither wraps them anew nor makes them scroll. Not once the user has chosen a width.
 * To fill the screen the stanzas share it equally, as in a drag (widthToReach), though
 * none gets narrower than its poetry or MIN_COLUMN. `collapsed`: for each stanza, whether
 * it is. Too many for that, even with no side panel, each get up to the whole screen.
 * A width in pixels is the same, but no stanza gets wider than it: however it was chosen,
 * with other stanzas collapsed or on a larger screen, the row never outgrows full width.
 */
export const readingWidthVariables = (width: ReadingWidth | undefined, beside?: "prose" | "poetry", collapsed: boolean[] = []): Record<string, string> => {
  const chosen = width === undefined ? "0px" : width === "full" ? UNLIMITED : `${width}px`;
  const sharesRow = beside !== undefined && width !== undefined;
  const closed = collapsed.filter(Boolean).length;
  const open = Math.max(1, collapsed.length - closed);
  const share = `(${ROOM} - ${closed * COLLAPSED_STANZA}px) / ${open}`;
  // MIN_COLUMN, or the whole screen where they don't all fit (then the difference, times 1000, is more).
  const least = `min(${ROOM}, max(${MIN_COLUMN}px, (${open * MIN_COLUMN + closed * COLLAPSED_STANZA + PASSAGE_PADDING}px - var(--window-width, 100vw)) * 1000))`;
  const limit = sharesRow ? `max(${share}, ${least})`
    : beside === "prose" ? `max(${MIN_COLUMN}px, min(var(--room-beside-panel, 100vw), ${ROOM}) / 2)`
    : UNLIMITED;
  return {
    // Beside others, only short lines of poetry make a stanza narrower than MIN_COLUMN.
    "--reading-width": width === undefined ? `${READING_WIDTH}px`
      : beside !== undefined && typeof width === "number" ? `${Math.max(width, MIN_COLUMN)}px` : chosen,
    "--stanza-limit": limit,
    // Among poetry, prose asks for no more than that, and fills what its stanza gets.
    "--prose-limit": sharesRow ? least : limit,
    "--stanza-least": sharesRow ? "max-content" : `min(var(--stanza-min), ${ROOM})`,
    "--stanza-most": sharesRow ? chosen : UNLIMITED,
    "--stanza-basis": sharesRow ? "0px" : "auto",
    "--stanza-min": sharesRow ? "0px" : chosen,
    "--stanza-grow": sharesRow ? "1" : "0",
    "--row-min": sharesRow ? UNLIMITED : "0px",
    // A line of poetry can keep a stanza wider than the width chosen. Prose then fills it,
    // rather than wrap ever narrower inside.
    "--prose-fills": width === undefined ? "0" : "1",
  };
};

/** What a stanza is widened to at least, however short its text. */
export const STANZA_MIN_WIDTH = `min(var(--stanza-min), ${ROOM})`;
/** The same for a row of stanzas. */
export const ROW_MIN_WIDTH = `min(var(--row-min), ${ROOM})`;
/** And for both languages; 480px leaves room for headings and buttons when the longer lines are collapsed. */
export const PARALLEL_MIN_WIDTH = `max(480px, min(var(--stanza-min), ${ROOM}))`;

/** A stanza's greatest width in a single language. */
export const STANZA_WIDTH = "min(var(--reading-width), var(--stanza-limit), var(--stanza-most), 100%)";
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
 * lines, so prose can't be sized as a share of its box and brings its own limit, until
 * the user chooses a width: then it fills its box, up to the width of the screen.
 */
export const proseWidth = (besideCounts: boolean) => {
  const frame = BOX_FRAME + (besideCounts ? COUNTS : 0);
  return {
    maxWidth: `calc(min(var(--reading-width), var(--prose-limit), ${ROOM}) - ${frame}px)`,
    minWidth: `min(100% * var(--prose-fills), ${ROOM} - ${frame}px)`,
  };
};

/**
 * The same in parallel: a language's share of what `frame` (borders, padding, the gap)
 * leaves. The lines of poetry may make the other column wider than its share
 * (`poetry`, `otherPoetry` in the other language): this one then gives way, or both
 * together would be wider than the reading width. Once the user chooses a width, prose
 * also fills at least the column that poetry makes.
 */
export const parallelProseWidth = (share: number, frame: number, poetry: number, otherPoetry: number) => {
  const room = `(min(var(--reading-width), ${ROOM}) - ${Math.round(frame)}px)`;
  const poetryShare = poetry / (poetry + otherPoetry || 1);
  // Not past the screen, where poetry may go.
  const column = `min(${poetry}px, (${ROOM} - ${Math.round(frame)}px) * ${poetryShare.toFixed(3)})`;
  return `max(${column} * var(--prose-fills), min(${room} * ${share.toFixed(3)}, max(${column}, ${room} - ${otherPoetry}px)))`;
};

/** The width a drag asks for, on a screen with room for `room`; no narrower than `least`. */
export const draggedWidth = (width: number, room: number, least = MIN_READING_WIDTH): ReadingWidth =>
  width >= room - SNAP ? "full" : Math.round(Math.max(Math.min(least, room), width));

/**
 * The width that puts the end of the last of `stanzas`, side by side from the row's
 * start, `distance` from there. An open stanza gets that width, or its longest line of
 * poetry (`width`) if that is wider; a collapsed one keeps its own.
 */
export const widthToReach = (distance: number, stanzas: { width: number; open: boolean }[], least: number, room: number): number => {
  const endAt = (tried: number) => stanzas.reduce((sum, { width, open }) => sum + (open ? Math.max(width, tried) : width), 0);
  let [low, high] = [Math.min(least, room), room];
  if (endAt(low) >= distance) return low;
  if (endAt(high) <= distance) return high;
  while (high - low > 0.05) {
    const middle = (low + high) / 2;
    if (endAt(middle) < distance) low = middle;
    else high = middle;
  }
  return Math.round(high * 10) / 10;
};

/** Which stanzas are collapsed (an expanded one may not say so). */
export const collapsedStanzas = (stanzas: { metadata?: { expanded?: boolean } }[]) => stanzas.map(({ metadata }) => metadata?.expanded === false);
