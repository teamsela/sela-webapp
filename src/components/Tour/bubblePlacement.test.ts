import { describe, expect, it } from "vitest";
import { keepBubbleClear, placeBubble, type PlacementInput } from "./bubblePlacement";
import { BUBBLE_WIDTH, EDGE, GAP, PAD, mergeClose, outlinePads } from "./tourMeasure";

const base: PlacementInput = {
  place: null,
  rect: null,
  anchor: null,
  offscreen: null,
  targetInPanel: false,
  panelOpen: false,
  rightLimit: 1280 - EDGE,
  bubbleHeight: 180,
  clearance: 0,
  showingResult: false,
  viewport: { width: 1280, height: 800 },
};
const box = (top: number, left: number, width = 100, height = 40) => ({ top, left, width, height });

describe("placeBubble", () => {
  it("mirrors for Hebrew (right to left): corners, keep-clear and the result all prefer the left", () => {
    const target = box(300, 600);
    // "corner": bottom left, above the footer.
    expect(placeBubble({ ...base, place: target, anchor: target, placement: "corner", rtl: true })).toMatchObject({ left: EDGE, bottom: 80 });
    // Keeping clear: bottom left first, then top left.
    expect(placeBubble({ ...base, place: target, anchor: target, avoid: [target], rtl: true })).toMatchObject({ top: 800 - 80 - 180, left: EDGE });
    expect(placeBubble({ ...base, place: target, anchor: target, avoid: [target, box(600, 50)], rtl: true })).toMatchObject({ top: 160, left: EDGE });
    // Once done, beside the result on its left first.
    // (Tall, so the bubble would otherwise sit over it.)
    // Room on both sides: left for Hebrew, right for English.
    const result = box(100, 500, 200, 600);
    const s = placeBubble({ ...base, place: result, rect: result, anchor: result, showingResult: true, rtl: true });
    expect(s.left).toBe(500 - GAP - PAD - BUBBLE_WIDTH);
    expect(placeBubble({ ...base, place: result, rect: result, anchor: result, showingResult: true }).left).toBe(700 + GAP + PAD);
  });

  it("keeps room above the footer for the review button", () => {
    const target = box(300, 600);
    expect(placeBubble({ ...base, place: target, anchor: target, placement: "corner", reserveBottom: 52 })).toMatchObject({ bottom: 132 });
    expect(placeBubble({ ...base, place: target, anchor: target, avoid: [target], reserveBottom: 52 })).toMatchObject({ top: 800 - 132 - 180 });
  });

  it("moves a bubble beside the side panel to the left edge when it would cover what must stay clear", () => {
    const chip = box(300, 900, 80, 30);
    const panel = { ...base, place: chip, anchor: chip, targetInPanel: true, panelOpen: true, rightLimit: 860 };
    // Nothing to keep clear: beside the panel.
    expect(placeBubble(panel).left).toBe(860 - BUBBLE_WIDTH);
    // A selected word by the panel (where Hebrew lines start): the left edge.
    expect(placeBubble({ ...panel, avoid: [chip, box(320, 760, 60, 30)] }).left).toBe(EDGE);
  });

  it("centres a card with nothing to point at", () => {
    const s = placeBubble(base);
    expect(s.top).toBe("50%");
    expect(s.left).toBe("50%");
  });

  it("sits on top of the given element for \"over\" steps, whatever the target", () => {
    const s = placeBubble({ ...base, place: box(200, 100, 300, 400), anchor: box(200, 100, 300, 400), placement: "over", over: box(150, 700, 400, 500) });
    expect(s.top).toBe(150);
    expect(s.left).toBe(700 + 200 - BUBBLE_WIDTH / 2);
  });

  it("goes to the first corner that covers nothing it must keep clear of, bottom right first", () => {
    const target = box(300, 100);
    // Nothing in the way: bottom right, above the footer.
    let s = placeBubble({ ...base, place: target, anchor: target, avoid: [target] });
    expect(s).toMatchObject({ top: 800 - 80 - 180, left: 1280 - EDGE - BUBBLE_WIDTH });
    // A word down at the bottom right: top right instead.
    s = placeBubble({ ...base, place: target, anchor: target, avoid: [target, box(600, 1000)] });
    expect(s).toMatchObject({ top: 160, left: 1280 - EDGE - BUBBLE_WIDTH });
  });

  it("centres in the space left of an open side panel", () => {
    const s = placeBubble({ ...base, panelOpen: true, rightLimit: 800 });
    expect(s.left).toBe(400);
  });

  it("goes below a target near the top, centred on it", () => {
    const place = box(100, 500);
    const s = placeBubble({ ...base, place, anchor: place, rect: place });
    expect(s.top as number).toBeGreaterThan(140);
    expect(s.left).toBe(550 - BUBBLE_WIDTH / 2);
  });

  it("goes above a target with no room below", () => {
    const place = box(700, 500);
    const s = placeBubble({ ...base, place, anchor: place, rect: place });
    expect((s.top as number) + 180).toBeLessThanOrEqual(700);
  });

  it("stays left of the side panel", () => {
    const place = box(100, 760);
    const s = placeBubble({ ...base, place, anchor: place, rect: place, panelOpen: true, rightLimit: 800 });
    expect((s.left as number) + BUBBLE_WIDTH).toBeLessThanOrEqual(800);
  });

  it("sits beside the panel, level with a target inside it", () => {
    const place = box(300, 900);
    const s = placeBubble({ ...base, place, anchor: place, targetInPanel: true, panelOpen: true, rightLimit: 860 });
    expect(s.left).toBe(860 - BUBBLE_WIDTH);
    expect(s.top).toBe(320 - 90);
  });

  it("uses the corner for corner steps and for a target scrolled away", () => {
    expect(placeBubble({ ...base, place: box(100, 100), placement: "corner" }).bottom).toBe(80);
    expect(placeBubble({ ...base, offscreen: "below" }).bottom).toBe(80);
  });

  it("puts a corner step in the corner even when its target is in the side panel", () => {
    const panel = { ...base, panelOpen: true, targetInPanel: true, rightLimit: 900, place: box(300, 950), anchor: box(300, 950) };
    const s = placeBubble({ ...panel, placement: "corner" });
    expect(s.bottom).toBe(80);
    expect(s.right).toBe(1280 - 900);
    expect(placeBubble(panel).left).toBe(900 - BUBBLE_WIDTH);
  });

  it("centres a \"center\" card on the whole screen, even with the side panel open", () => {
    expect(placeBubble({ ...base, panelOpen: true, rightLimit: 900 }).left).toBe(450);
    expect(placeBubble({ ...base, panelOpen: true, rightLimit: 900, placement: "center" }).left).toBe("50%");
  });

  it("moves off a lit result to a free corner", () => {
    const anchor = box(100, 500);
    // The result sits right where the bubble would go, under the button.
    const result = box(150, 400, 400, 200);
    const s = placeBubble({ ...base, place: anchor, anchor, rect: result, showingResult: true });
    const covers =
      (s.left as number) < 800 && (s.left as number) + BUBBLE_WIDTH > 400 && (s.top as number) < 350 && (s.top as number) + 180 > 150;
    expect(covers).toBe(false);
  });

  it("once done, sits right beside the result rather than in a corner", () => {
    // Wide screen: the button pressed is in the toolbar, the result is the first line below it.
    const anchor = box(140, 740, 60, 40);
    const result = box(300, 20, 690, 60);
    const s = placeBubble({ ...base, viewport: { width: 2540, height: 1450 }, rightLimit: 2540 - EDGE, place: anchor, anchor, rect: result, showingResult: true });
    expect(s.left).toBe(20 + 690 + 8 + 6);
    expect(s.top).toBe(300 - 6);
  });
});


describe("mergeClose", () => {
  it("lights buttons side by side as one outline", () => {
    const b = (left: number, right: number) => ({ top: 10, bottom: 40, left, right });
    expect(mergeClose([b(0, 30), b(34, 64), b(68, 98)])).toEqual([{ top: 10, bottom: 40, left: 0, right: 98 }]);
  });
  it("keeps pieces far apart separate", () => {
    const word = { top: 300, bottom: 330, left: 90, right: 150 };
    const button = { top: 720, bottom: 760, left: 180, right: 300 };
    expect(mergeClose([word, button])).toHaveLength(2);
  });
  it("keeps a button and the wide picker under it apart", () => {
    const button = { top: 105, bottom: 140, left: 305, right: 335 };
    const picker = { top: 152, bottom: 318, left: 310, right: 890 };
    expect(mergeClose([button, picker])).toHaveLength(2);
  });
});

describe("outlinePads", () => {
  it("shrinks the facing sides of a button and the picker just under it", () => {
    const button = { top: 105, left: 305, width: 30, height: 35 };
    const picker = { top: 152, left: 310, width: 506, height: 180 };
    const [b, p] = outlinePads([button, picker]);
    // Outlines (3px rings) on the facing sides stay apart.
    expect(button.top + button.height + b.bottom + 3).toBeLessThan(picker.top - p.top - 3 + 1);
    expect(b.top).toBe(PAD);
    expect(p.bottom).toBe(PAD);
  });
  it("leaves pieces far apart at the usual padding", () => {
    const pads = outlinePads([{ top: 0, left: 0, width: 10, height: 10 }, { top: 200, left: 0, width: 10, height: 10 }]);
    expect(pads.every((p) => p.top === PAD && p.bottom === PAD)).toBe(true);
  });
});

describe("keepBubbleClear", () => {
  const viewport = { width: 1280, height: 720 };
  const overlaps = (s: { top?: unknown; left?: unknown }, r: { top: number; left: number; width: number; height: number }, h: number) =>
    (s.left as number) < r.left + r.width && (s.left as number) + BUBBLE_WIDTH > r.left && (s.top as number) < r.top + r.height && (s.top as number) + h > r.top;

  it("moves a bubble off the word to click (a Hebrew word at the right of the passage)", () => {
    const word = { top: 520, left: 700, width: 60, height: 36 };
    const button = { top: 100, left: 900, width: 34, height: 34 };
    // Where "below the target" put it on a short screen: right over the word.
    const placed = { position: "fixed" as const, top: 400, left: 620, width: BUBBLE_WIDTH };
    const { style, covered } = keepBubbleClear(placed, { keep: [word, button], bubbleHeight: 300, viewport, rightLimit: 1264 });
    expect(covered).toBe(0);
    expect(overlaps(style, word, 300)).toBe(false);
    expect(overlaps(style, button, 300)).toBe(false);
  });

  it("leaves a bubble that covers nothing where it is", () => {
    const placed = { position: "fixed" as const, top: 100, left: 100, width: BUBBLE_WIDTH };
    expect(keepBubbleClear(placed, { keep: [{ top: 600, left: 900, width: 40, height: 30 }], bubbleHeight: 200, viewport, rightLimit: 1264 }).style).toBe(placed);
  });

  it("works from a bottom-right corner placement too", () => {
    const placed = { position: "fixed" as const, right: 16, bottom: 80, width: BUBBLE_WIDTH };
    const word = { top: 450, left: 1000, width: 80, height: 36 };
    const { style, covered } = keepBubbleClear(placed, { keep: [word], bubbleHeight: 250, viewport, rightLimit: 1264 });
    expect(covered).toBe(0);
    expect(overlaps(style, word, 250)).toBe(false);
  });

  it("says when nothing fits, so the overlay can shrink the bubble", () => {
    // A tiny window full of things to keep clear.
    const tiny = { width: 420, height: 400 };
    const keep = [0, 1, 2, 3].map((i) => ({ top: 20 + i * 95, left: 10, width: 400, height: 60 }));
    expect(keepBubbleClear({ position: "fixed", top: 20, left: 16 }, { keep, bubbleHeight: 300, viewport: tiny, rightLimit: 404 }).covered).toBeGreaterThan(0);
  });
});
