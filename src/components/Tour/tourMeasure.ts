/*
  Measuring what a tutorial step points at: finding its elements by selector,
  working out which part of them the user can see (inside every scrolling
  panel), and the shared sizes and colours of the highlight and bubble.
  Used by TourOverlay; see the note at the top of that file.
*/
export const BUBBLE_WIDTH = 460;
export const GAP = 8;
export const EDGE = 16;
export const PAD = 6;
export const Z = 10000; // above the study header (z-9999)
// Blue: "use this". Green, with a tick: "done, here's what changed".
export const RING = "#3C50E0";
export const DONE = "#0E9F6E";

export type Rect = { top: number; left: number; width: number; height: number };
export type Box = { top: number; left: number; bottom: number; right: number };
export type Offscreen = "above" | "below" | "aside";
/**
  `rect` spans everything lit (the bubble is placed by it); `boxes` are the
  lit pieces one by one, each cut out of the dimming on its own, so two
  things far apart (a word and a button in the bottom bar) don't light up
  everything between them.
*/
export type Measured = {
  rect: Rect | null;
  boxes: Rect[];
  /** A lit control's tooltip, while it shows: cut out of the dimming, but not outlined or merged. */
  tips: Rect[];
  offscreen: Offscreen | null;
  partlyHidden: boolean;
};

export const NOTHING: Measured = { rect: null, boxes: [], tips: [], offscreen: null, partlyHidden: false };

export const intersect = (a: Box, b: Box): Box => ({
  top: Math.max(a.top, b.top),
  left: Math.max(a.left, b.left),
  bottom: Math.min(a.bottom, b.bottom),
  right: Math.min(a.right, b.right),
});

/** The window, cut down by every scrolling or clipping panel around `el`. */
export const visibleArea = (el: Element): Box => {
  let box: Box = { top: 0, left: 0, bottom: window.innerHeight, right: window.innerWidth };
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const st = window.getComputedStyle(p);
    // Each direction separately: a box that only clips sideways doesn't
    // hide what is above or below it.
    const clipsX = /(auto|scroll|hidden|clip)/.test(st.overflowX);
    const clipsY = /(auto|scroll|hidden|clip)/.test(st.overflowY);
    if (clipsX || clipsY) {
      const r = p.getBoundingClientRect();
      box = intersect(box, {
        top: clipsY ? r.top : -Infinity,
        left: clipsX ? r.left : -Infinity,
        bottom: clipsY ? r.bottom : Infinity,
        right: clipsX ? r.right : Infinity,
      });
    }
  }
  // The study header (toolbar) is fixed over the page: what is under it
  // can't be seen, so nothing under it is lit (a side panel's top edge sits
  // just beneath it). Not for the header's own controls.
  const header = document.getElementById("selaHeader");
  if (header && !header.contains(el) && window.getComputedStyle(header).position === "fixed") {
    box = intersect(box, { top: header.getBoundingClientRect().bottom, left: -Infinity, bottom: Infinity, right: Infinity });
  }
  return box;
};

export const isRendered = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 || r.height > 0;
};

/**
  Selector parts can start with "inset:" or "outset:" to draw the outline
  inside the element (a side panel that sits right under the toolbar, whose
  outline would otherwise cover the toolbar's lower edge) or further out
  (a selected strophe, whose own yellow outline sits just outside it).
*/
export const INSET = 12;
export const OUTSET = 8;
const SIZE_PREFIX = /^(inset|outset|fit):/;

/*
  "fit:" lights only what is drawn inside the element (the union of its
  innermost visible pieces), not its whole box: a color palette whose card
  is wider than its swatches.
*/
const fitted = (el: Element): DOMRect | { top: number; left: number; bottom: number; right: number; width: number; height: number } => {
  const leaves = Array.from(el.querySelectorAll("*")).filter((x) => x.childElementCount === 0);
  const rects = leaves.map((x) => x.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
  if (!rects.length) return el.getBoundingClientRect();
  // The pieces share one scrolling box: what of them can be seen.
  const area = visibleArea(leaves.find((x) => x.getBoundingClientRect().width > 0) ?? el);
  const top = Math.max(Math.min(...rects.map((r) => r.top)), area.top);
  const left = Math.max(Math.min(...rects.map((r) => r.left)), area.left);
  const bottom = Math.min(Math.max(...rects.map((r) => r.bottom)), area.bottom);
  const right = Math.min(Math.max(...rects.map((r) => r.right)), area.right);
  return { top, left, bottom, right, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
};

/**
  Each part's first rendered match (hidden copies, e.g. in a collapsed
  strophe, are skipped), or every match for "all:" parts.
*/
export const findTargets = (selector: string): Element[] =>
  selector
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.replace(SIZE_PREFIX, ""))
    .flatMap((part) => {
      if (part.startsWith("all:")) return Array.from(document.querySelectorAll(part.slice(4)));
      const matches = Array.from(document.querySelectorAll(part));
      const first = matches.find(isRendered) ?? matches[0];
      return first ? [first] : [];
    });

/** The selector list as plain CSS (for matching), without "all:" prefixes. */
export const plainSelector = (selector: string) =>
  selector
    .split(",")
    .map((part) => part.trim().replace(SIZE_PREFIX, "").replace(/^all:/, ""))
    .filter(Boolean)
    .join(", ");

export const isShowing = (el: Element) => Number(window.getComputedStyle(el).opacity) > 0.5;

/**
  Pieces that touch or nearly touch (buttons side by side in a toolbar) are
  lit as one: each outline is drawn PAD outside its piece, so outlines of
  pieces closer than that would overlap.
*/
export const mergeClose = (boxes: Box[], within = PAD * 2 + 4): Box[] => {
  const out = boxes.map((b) => ({ ...b }));
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < out.length && !merged; i++) {
      for (let j = i + 1; j < out.length && !merged; j++) {
        const a = out[i];
        const b = out[j];
        const near =
          a.left - within < b.right && b.left - within < a.right && a.top - within < b.bottom && b.top - within < a.bottom;
        // Only when the outline round both is not much more than the two
        // (a row of buttons): a button and the wide picker under it stay
        // apart, or the outline would take in the buttons beside it.
        const area = (x: Box) => Math.max(0, x.right - x.left) * Math.max(0, x.bottom - x.top);
        const union = {
          top: Math.min(a.top, b.top),
          left: Math.min(a.left, b.left),
          bottom: Math.max(a.bottom, b.bottom),
          right: Math.max(a.right, b.right),
        };
        if (near && area(union) <= 1.15 * (area(a) + area(b)) + 400) {
          out[i] = {
            top: Math.min(a.top, b.top),
            left: Math.min(a.left, b.left),
            bottom: Math.max(a.bottom, b.bottom),
            right: Math.max(a.right, b.right),
          };
          out.splice(j, 1);
          merged = true;
        }
      }
    }
  }
  return out;
};

export type Pads = { top: number; right: number; bottom: number; left: number };

/**
  How far each outline is drawn outside its piece, side by side: PAD, except
  where two pieces face each other closer than two outlines need (a button
  and the picker just under it). There both sides shrink so the outlines
  stay apart instead of overlapping.
*/
export const outlinePads = (boxes: Rect[], ring = 3): Pads[] => {
  const pads = boxes.map(() => ({ top: PAD, right: PAD, bottom: PAD, left: PAD }));
  const share = (gap: number) => Math.max(0, Math.min(PAD, Math.floor(gap / 2) - ring));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = 0; j < boxes.length; j++) {
      if (i === j) continue;
      const a = boxes[i];
      const b = boxes[j];
      const overlapX = a.left < b.left + b.width && b.left < a.left + a.width;
      const overlapY = a.top < b.top + b.height && b.top < a.top + a.height;
      const gapBelow = b.top - (a.top + a.height); // b under a
      const gapRight = b.left - (a.left + a.width); // b right of a
      if (overlapX && gapBelow >= 0 && gapBelow < 2 * (PAD + ring)) {
        pads[i].bottom = Math.min(pads[i].bottom, share(gapBelow));
        pads[j].top = Math.min(pads[j].top, share(gapBelow));
      }
      if (overlapY && gapRight >= 0 && gapRight < 2 * (PAD + ring)) {
        pads[i].right = Math.min(pads[i].right, share(gapRight));
        pads[j].left = Math.min(pads[j].left, share(gapRight));
      }
    }
  }
  return pads;
};

export const measure = (selector?: string, withTooltips = true, merge = true): Measured => {
  if (!selector) return NOTHING;
  const visible: Box[] = [];
  let offscreen: Offscreen | null = null;
  let partlyHidden = false;

  const targets = findTargets(selector);
  const partsWith = (prefix: string) =>
    selector.split(",").map((part) => part.trim()).filter((part) => part.startsWith(prefix)).join(", ");
  const inset = new Set(findTargets(partsWith("inset:")));
  const outset = new Set(findTargets(partsWith("outset:")));
  const fit = new Set(findTargets(partsWith("fit:")));
  const tips: Rect[] = (withTooltips ? targets.flatMap((el) => Array.from(el.querySelectorAll("[data-tooltip]")).filter(isShowing)) : [])
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({ top: r.top, left: r.left, width: r.width, height: r.height }));
  for (const el of targets) {
    const r = fit.has(el) ? fitted(el) : el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue; // not rendered (a closed popover)
    const area = visibleArea(el);
    const seen = intersect({ top: r.top, left: r.left, bottom: r.bottom, right: r.right }, area);
    if (seen.bottom - seen.top < 1 || seen.right - seen.left < 1) {
      offscreen = r.top >= area.bottom ? "below" : r.bottom <= area.top ? "above" : "aside";
      continue;
    }
    if (seen.top > r.top + 1 || seen.bottom < r.bottom - 1) partlyHidden = true;
    // Grown or shrunk after clipping, so an outset outline isn't cut back
    // to the scrolling panel's edge.
    const by = inset.has(el) ? -INSET : outset.has(el) ? OUTSET : 0;
    visible.push({ top: seen.top - by, left: seen.left - by, bottom: seen.bottom + by, right: seen.right + by });
  }

  if (visible.length === 0) return { rect: null, boxes: [], tips: [], offscreen, partlyHidden: false };
  const top = Math.min(...visible.map((b) => b.top));
  const left = Math.min(...visible.map((b) => b.left));
  const bottom = Math.max(...visible.map((b) => b.bottom));
  const right = Math.max(...visible.map((b) => b.right));
  const boxes = (merge ? mergeClose(visible) : visible).map((b) => ({ top: b.top, left: b.left, width: b.right - b.left, height: b.bottom - b.top }));
  return { rect: { top, left, width: right - left, height: bottom - top }, boxes, tips, offscreen: null, partlyHidden };
};

/** Scroll the (first) target to the middle of its panel. */
export const reveal = (selector?: string) => {
  const el = selector ? findTargets(selector)[0] : undefined;
  el?.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
};

export const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b ||
  (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height);

export const sameMeasure = (a: Measured, b: Measured) =>
  sameRect(a.rect, b.rect) &&
  a.offscreen === b.offscreen &&
  a.partlyHidden === b.partlyHidden &&
  a.boxes.length === b.boxes.length &&
  a.boxes.every((box, i) => sameRect(box, b.boxes[i])) &&
  a.tips.length === b.tips.length &&
  a.tips.every((tip, i) => sameRect(tip, b.tips[i]));

