import type { CSSProperties } from "react";
import { BUBBLE_WIDTH, EDGE, GAP, PAD, Z, type Offscreen, type Rect } from "./tourMeasure";

/*
  Where the tutorial bubble goes (see TourOverlay). Pure: everything it needs is passed in, so it can be tested
  without a browser.

  In order of preference:
  - "corner" steps: bottom right, above the footer (left of the side panel);
  - for a target inside the open side panel: beside the panel, level with it;
  - "over" steps: on top of the given element (top-aligned, centred on it);
  - a target scrolled away: bottom right, above the footer;
  - otherwise below the target (above it when there's no room below),
    centred on it and kept left of the side panel;
  - nothing to point at: centred (in the space left of the panel, or on
    the whole screen for "center").
  With things to keep clear of (TourStep.keepClear), the bubble goes to the
  first corner that covers none of them (nor the target's pieces): bottom right, top
  right, bottom left, top left, then where it would have gone; failing all,
  wherever it covers least.
  Once a step is done and the result is lit, a bubble that would cover the
  result moves to the first free corner.
  For a target in the side panel, a bubble beside the panel that would cover
  what must stay clear goes to the left edge instead.

  Right to left (the passage in Hebrew, its lines starting at the right, by
  the side panel): everything is mirrored. Corners are bottom left first,
  and beside the result means its left first: the open side of the passage.
*/
export type PlacementInput = {
  /** What the bubble sits by: the target (anchor), or what is lit. */
  place: Rect | null;
  /** What is lit (the result once a step is done). */
  rect: Rect | null;
  anchor: Rect | null;
  offscreen: Offscreen | null;
  placement?: "near" | "corner" | "over" | "center";
  /** What the bubble must not cover: the step's keepClear and target, piece by piece (see TourStep.keepClear). */
  avoid?: Rect[];
  /** With placement "over": what the bubble sits on (see TourStep.bubbleOver). */
  over?: Rect | null;
  targetInPanel: boolean;
  panelOpen: boolean;
  /** How far right the bubble may reach (the panel's edge, or the window's). */
  rightLimit: number;
  bubbleHeight: number;
  clearance: number;
  showingResult: boolean;
  viewport: { width: number; height: number };
  /** The passage reads right to left (Hebrew). */
  rtl?: boolean;
  /** Extra room kept free above the footer (the review button), in px. */
  reserveBottom?: number;
};

/** How much of these boxes a bubble at (top, left) would cover. */
const coverage = (keep: Rect[], top: number, left: number, h: number) =>
  keep.reduce((sum, r) => {
    const x = Math.min(left + BUBBLE_WIDTH, r.left + r.width + PAD) - Math.max(left, r.left - PAD);
    const y = Math.min(top + h, r.top + r.height + PAD) - Math.max(top, r.top - PAD);
    return sum + Math.max(0, x) * Math.max(0, y);
  }, 0);

export function placeBubble(p: PlacementInput): CSSProperties {
  const { place, rect, viewport, rightLimit, bubbleHeight } = p;
  const rtl = !!p.rtl;
  // The bottom corners sit this far up: above the study footer (about 64px
  // tall), and above anything kept free over it.
  const FOOT = 80 + (p.reserveBottom ?? 0);
  let style: CSSProperties;
  // The bottom corner on the passage's open side, above the study footer
  // (about 64px tall): right (or the panel's edge), or left for Hebrew.
  const bottomCorner = (): CSSProperties =>
    rtl
      ? { position: "fixed", left: EDGE, bottom: FOOT, width: BUBBLE_WIDTH, zIndex: Z + 1 }
      : { position: "fixed", right: viewport.width - rightLimit, bottom: FOOT, width: BUBBLE_WIDTH, zIndex: Z + 1 };

  if (place && p.placement === "corner") {
    // Asked for: bottom right (left for Hebrew), even for a target in the
    // side panel (so what is lit in the passage stays in view).
    style = bottomCorner();
  } else if (p.targetInPanel && place) {
    const top = Math.min(Math.max(place.top + place.height / 2 - bubbleHeight / 2, EDGE), viewport.height - bubbleHeight - EDGE);
    // Beside the panel, unless that covers what must stay clear (the words a
    // chip selected, by the panel when the Hebrew starts its lines there):
    // then at the left edge, if that covers less.
    const beside = rightLimit - BUBBLE_WIDTH;
    const left = p.avoid?.length && coverage(p.avoid, top, EDGE, bubbleHeight) < coverage(p.avoid, top, beside, bubbleHeight) ? EDGE : beside;
    style = { position: "fixed", top, left, width: BUBBLE_WIDTH, zIndex: Z + 1 };
  } else if (p.placement === "over" && p.over) {
    const o = p.over;
    const top = Math.min(Math.max(o.top, EDGE), viewport.height - bubbleHeight - EDGE);
    const centered = o.left + o.width / 2 - BUBBLE_WIDTH / 2;
    const left = Math.min(Math.max(centered, EDGE), rightLimit - BUBBLE_WIDTH);
    style = { position: "fixed", top: Math.max(top, EDGE), left, width: BUBBLE_WIDTH, zIndex: Z + 1 };
  } else if ((place && p.placement === "corner") || (p.offscreen && !p.anchor)) {
    style = bottomCorner();
  } else if (place) {
    const gap = GAP + p.clearance;
    const roomBelow = viewport.height - (place.top + place.height + PAD + gap);
    const below = roomBelow >= bubbleHeight + EDGE || place.top < bubbleHeight + gap + EDGE;
    const top = below
      ? Math.min(place.top + place.height + PAD + gap, viewport.height - bubbleHeight - EDGE)
      : place.top - PAD - gap - bubbleHeight;
    const centered = place.left + place.width / 2 - BUBBLE_WIDTH / 2;
    const left = Math.min(Math.max(centered, EDGE), rightLimit - BUBBLE_WIDTH);
    style = { position: "fixed", top: Math.max(top, EDGE), left, width: BUBBLE_WIDTH, zIndex: Z + 1 };
  } else {
    style = {
      position: "fixed",
      top: "50%",
      // Centered in the space left of the side panel when it is open.
      // ("center": the middle of the whole screen.)
      left: p.panelOpen && p.placement !== "center" ? rightLimit / 2 : "50%",
      transform: "translate(-50%, -50%)",
      width: BUBBLE_WIDTH + 100,
      zIndex: Z + 1,
    };
  }

  if (p.avoid?.length && place && !p.targetInPanel && p.placement !== "corner") {
    const h = bubbleHeight;
    const keep = p.avoid;
    const covered = (top: number, left: number) => coverage(keep, top, left, h);
    const right = rightLimit - BUBBLE_WIDTH;
    const bottom = Math.max(EDGE, viewport.height - FOOT - h);
    // Bottom right, top right (under the toolbar), bottom left, top left; mirrored for Hebrew.
    const [near, far] = rtl ? [EDGE, right] : [right, EDGE];
    const spots = [
      { top: bottom, left: near },
      { top: 160, left: near },
      { top: bottom, left: far },
      { top: 160, left: far },
      ...(typeof style.top === "number" && typeof style.left === "number" ? [{ top: style.top, left: style.left }] : []),
    ];
    const best = spots.reduce((a, b) => (covered(b.top, b.left) < covered(a.top, a.left) ? b : a));
    style = { position: "fixed", top: best.top, left: best.left, width: BUBBLE_WIDTH, zIndex: Z + 1 };
  }

  // Once a step is done the bubble stays by the button the user pressed, which
  // can put it over the result. Then it moves next to the result instead:
  // beside it (right, then left), below it, above it; the corners are the
  // last resort.
  if (p.showingResult && rect && typeof style.top === "number" && typeof style.left === "number") {
    const h = bubbleHeight;
    const covers = (top: number, left: number) =>
      left < rect.left + rect.width + PAD && left + BUBBLE_WIDTH > rect.left - PAD && top < rect.top + rect.height + PAD && top + h > rect.top - PAD;
    const fits = (top: number, left: number) =>
      top >= EDGE && top + h <= viewport.height - EDGE && left >= EDGE && left + BUBBLE_WIDTH <= rightLimit;
    if (covers(style.top, style.left)) {
      const gap = GAP + PAD;
      const level = Math.min(Math.max(rect.top - PAD, EDGE), viewport.height - h - EDGE);
      const centred = Math.min(Math.max(rect.left + rect.width / 2 - BUBBLE_WIDTH / 2, EDGE), rightLimit - BUBBLE_WIDTH);
      const right = rightLimit - BUBBLE_WIDTH;
      const toRight = { top: level, left: rect.left + rect.width + gap };
      const toLeft = { top: level, left: rect.left - gap - BUBBLE_WIDTH };
      const [near, far] = rtl ? [EDGE, right] : [right, EDGE];
      const spots = [
        ...(rtl ? [toLeft, toRight] : [toRight, toLeft]), // beside it, the open side first
        { top: rect.top + rect.height + gap, left: centred }, // below
        { top: rect.top - gap - h, left: centred }, // above
        { top: viewport.height - FOOT - h, left: near }, // bottom right (left for Hebrew)
        { top: 160, left: near }, // top right, under the toolbar
        { top: viewport.height - FOOT - h, left: far },
        { top: 160, left: far },
      ];
      const free = spots.find((s) => fits(s.top, s.left) && !covers(s.top, s.left));
      if (free) style = { position: "fixed", top: free.top, left: free.left, width: BUBBLE_WIDTH, zIndex: Z + 1 };
    }
  }
  return style;
}

/*
  The last word on where the bubble goes: it must never cover what the user
  has to see or use. Given where placeBubble put it and the pieces to keep
  clear (each piece of the target: the word and the button to press; what is
  lit once done; the step's other usable spots), a bubble that covers any of
  them moves to the nearest spot on the screen that covers none, preferring
  the passage's side of the side panel. On a small window or at a high zoom
  there may be no such spot: then it reports how much is still covered, and
  the overlay shrinks the bubble to one line and tries again.
*/
export type ClearInput = {
  keep: Rect[];
  bubbleHeight: number;
  viewport: { width: number; height: number };
  /** How far right the bubble should reach (the side panel's edge); it may go past it if it must. */
  rightLimit: number;
};

const toBox = (style: CSSProperties, h: number, viewport: { width: number; height: number }) => {
  const top =
    typeof style.top === "number" ? style.top : typeof style.bottom === "number" ? viewport.height - style.bottom - h : null;
  const left =
    typeof style.left === "number" ? style.left : typeof style.right === "number" ? viewport.width - style.right - BUBBLE_WIDTH : null;
  return top === null || left === null ? null : { top, left };
};

export function keepBubbleClear(style: CSSProperties, p: ClearInput): { style: CSSProperties; covered: number } {
  const { keep, viewport, rightLimit } = p;
  // A bubble taller than the window scrolls inside it (TourOverlay caps its height).
  const h = Math.min(p.bubbleHeight, viewport.height - 2 * EDGE);
  const at = toBox(style, h, viewport);
  if (!at || keep.length === 0) return { style, covered: 0 };
  const now = coverage(keep, at.top, at.left, h);
  if (now === 0) return { style, covered: 0 };

  const maxTop = Math.max(EDGE, viewport.height - h - EDGE);
  const maxLeft = Math.max(EDGE, viewport.width - BUBBLE_WIDTH - EDGE);
  const cx = at.left + BUBBLE_WIDTH / 2;
  const cy = at.top + h / 2;
  let best = { top: at.top, left: at.left, score: now * 1000 };
  const consider = (top: number, left: number) => {
    const t = Math.min(Math.max(top, EDGE), maxTop);
    const l = Math.min(Math.max(left, EDGE), maxLeft);
    const covered = coverage(keep, t, l, h);
    // Covering what must stay clear outweighs everything; then staying left
    // of the side panel; then staying close to where it was meant to be.
    const score =
      covered * 1000 +
      (l + BUBBLE_WIDTH > rightLimit + 1 ? 20000 : 0) +
      Math.hypot(l + BUBBLE_WIDTH / 2 - cx, t + h / 2 - cy);
    if (score < best.score) best = { top: t, left: l, score };
  };
  // Right next to each piece first (below, above, either side), then the whole screen.
  for (const r of keep) {
    const gap = GAP + PAD;
    const centred = r.left + r.width / 2 - BUBBLE_WIDTH / 2;
    consider(r.top + r.height + gap, centred);
    consider(r.top - gap - h, centred);
    consider(r.top, r.left + r.width + gap);
    consider(r.top, r.left - gap - BUBBLE_WIDTH);
  }
  for (let top = EDGE; top <= maxTop; top += 12) {
    for (let left = EDGE; left <= maxLeft; left += 16) consider(top, left);
  }
  consider(maxTop, maxLeft);
  const covered = coverage(keep, best.top, best.left, h);
  return {
    style: { position: "fixed", top: best.top, left: best.left, width: BUBBLE_WIDTH, zIndex: Z + 1 },
    covered,
  };
}
