import type { CSSProperties } from "react";
import { BUBBLE_WIDTH, EDGE, GAP, PAD, Z, type Offscreen, type Rect } from "./tourMeasure";

/*
  Where the tutorial bubble goes on tablets and desktops (phones dock it; see
  TourOverlay). Pure: everything it needs is passed in, so it can be tested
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
};

export function placeBubble(p: PlacementInput): CSSProperties {
  const { place, rect, viewport, rightLimit, bubbleHeight } = p;
  let style: CSSProperties;

  if (place && p.placement === "corner") {
    // Asked for: bottom right, even for a target in the side panel (so what
    // is lit in the passage stays in view). Above the study footer (about
    // 64px tall), at the right edge (or the panel's).
    style = { position: "fixed", right: viewport.width - rightLimit, bottom: 80, width: BUBBLE_WIDTH, zIndex: Z + 1 };
  } else if (p.targetInPanel && place) {
    const top = Math.min(Math.max(place.top + place.height / 2 - bubbleHeight / 2, EDGE), viewport.height - bubbleHeight - EDGE);
    style = { position: "fixed", top, left: rightLimit - BUBBLE_WIDTH, width: BUBBLE_WIDTH, zIndex: Z + 1 };
  } else if (p.placement === "over" && p.over) {
    const o = p.over;
    const top = Math.min(Math.max(o.top, EDGE), viewport.height - bubbleHeight - EDGE);
    const centered = o.left + o.width / 2 - BUBBLE_WIDTH / 2;
    const left = Math.min(Math.max(centered, EDGE), rightLimit - BUBBLE_WIDTH);
    style = { position: "fixed", top: Math.max(top, EDGE), left, width: BUBBLE_WIDTH, zIndex: Z + 1 };
  } else if ((place && p.placement === "corner") || (p.offscreen && !p.anchor)) {
    // Above the study footer (about 64px tall), at the right edge (or the panel's).
    style = { position: "fixed", right: viewport.width - rightLimit, bottom: 80, width: BUBBLE_WIDTH, zIndex: Z + 1 };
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
    const covered = (top: number, left: number) =>
      keep.reduce((sum, r) => {
        const x = Math.min(left + BUBBLE_WIDTH, r.left + r.width + PAD) - Math.max(left, r.left - PAD);
        const y = Math.min(top + h, r.top + r.height + PAD) - Math.max(top, r.top - PAD);
        return sum + Math.max(0, x) * Math.max(0, y);
      }, 0);
    const right = rightLimit - BUBBLE_WIDTH;
    const bottom = Math.max(EDGE, viewport.height - 80 - h);
    const spots = [
      { top: bottom, left: right }, // bottom right, above the footer
      { top: 160, left: right }, // top right, under the toolbar
      { top: bottom, left: EDGE }, // bottom left
      { top: 160, left: EDGE }, // top left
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
      const spots = [
        { top: level, left: rect.left + rect.width + gap }, // beside, to the right
        { top: level, left: rect.left - gap - BUBBLE_WIDTH }, // beside, to the left
        { top: rect.top + rect.height + gap, left: centred }, // below
        { top: rect.top - gap - h, left: centred }, // above
        { top: viewport.height - 80 - h, left: right }, // bottom right
        { top: 160, left: right }, // top right, under the toolbar
        { top: viewport.height - 80 - h, left: EDGE }, // bottom left
        { top: 160, left: EDGE }, // top left
      ];
      const free = spots.find((s) => fits(s.top, s.left) && !covers(s.top, s.left));
      if (free) style = { position: "fixed", top: free.top, left: free.left, width: BUBBLE_WIDTH, zIndex: Z + 1 };
    }
  }
  return style;
}
