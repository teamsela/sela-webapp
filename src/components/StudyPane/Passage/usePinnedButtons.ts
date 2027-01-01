import { useEffect, type RefObject } from "react";

/*
  Poetry never wraps, so a strophe can be wider than the screen, and its buttons sit at
  its far end. While a box is wider than the screen, its buttons stay at the edge
  of the screen instead, on a solid background, for as long as the box is in view.

  CSS `sticky` can't do this: the passage is zoomed with a transform, which sticky
  ignores, so the buttons would land in the wrong place at any zoom but 100%.
*/

/** Room between the pinned buttons and the edge of the screen. */
const EDGE_GAP = 4;

type Edges = { left: number; right: number };

/**
 * How far to move the buttons from their own place, in screen pixels: enough to
 * bring them on screen, but never out of their box. 0 if the box fits the screen.
 */
export const pinShift = (buttons: Edges, box: Edges, screen: Edges): number => {
  if (box.right - box.left <= screen.right - screen.left) return 0;
  const onScreen =
    buttons.right > screen.right - EDGE_GAP ? screen.right - EDGE_GAP - buttons.right
      : buttons.left < screen.left + EDGE_GAP ? screen.left + EDGE_GAP - buttons.left
        : 0;
  // Buttons at the right of their box can only move left, and the other way round.
  const atRight = box.right - buttons.right < buttons.left - box.left;
  return atRight
    ? Math.min(0, Math.max(onScreen, box.left + EDGE_GAP - buttons.left))
    : Math.max(0, Math.min(onScreen, box.right - EDGE_GAP - buttons.right));
};

/** Pins every `[data-pinned-buttons]` in the passage to the screen's edge, inside its strophe or stanza. */
export const usePinnedButtons = (passageRef: RefObject<HTMLElement>, active: boolean) => {
  useEffect(() => {
    const passage = passageRef.current;
    const scroller = passage?.closest("main");
    if (!active || !passage || !scroller) return;

    const shifts = new Map<HTMLElement, number>();
    let frame = 0;

    const place = () => {
      frame = 0;
      const zoomed = passage.querySelector<HTMLElement>("#selaPassage");
      const zoom = zoomed && zoomed.offsetWidth ? zoomed.getBoundingClientRect().width / zoomed.offsetWidth : 1;
      const left = scroller.getBoundingClientRect().left + scroller.clientLeft;
      const screen = { left, right: left + scroller.clientWidth };

      // Measure everything, then move, so the page is laid out only once.
      const moves = Array.from(passage.querySelectorAll<HTMLElement>("[data-pinned-buttons]"), (node) => {
        const box = node.closest("[data-strophe-block], [data-stanza-block]");
        if (!box) return { node, shift: 0 };
        const now = node.getBoundingClientRect();
        const moved = (shifts.get(node) ?? 0) * zoom;
        const home = { left: now.left - moved, right: now.right - moved };
        return { node, shift: pinShift(home, box.getBoundingClientRect(), screen) / zoom };
      });
      for (const { node, shift } of moves) {
        if (Math.abs(shift - (shifts.get(node) ?? 0)) < 0.1) continue;
        shifts.set(node, shift);
        // `translate`, not `transform`, which the buttons' own `scale` would shrink.
        node.style.translate = shift ? `${shift}px` : "";
        node.toggleAttribute("data-pinned", shift !== 0);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };

    place();
    scroller.addEventListener("scroll", schedule, { passive: true });
    const sizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(schedule);
    sizes?.observe(scroller);
    // Collapsing, headings, zooming and line edits move the buttons' own places.
    const changes = new MutationObserver(schedule);
    changes.observe(passage, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    const zoomed = passage.querySelector("#selaPassage");
    if (zoomed) changes.observe(zoomed, { attributes: true, attributeFilter: ["style", "class"] });

    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", schedule);
      sizes?.disconnect();
      changes.disconnect();
      shifts.forEach((_, node) => {
        node.style.translate = "";
        node.removeAttribute("data-pinned");
      });
    };
  }, [passageRef, active]);
};
