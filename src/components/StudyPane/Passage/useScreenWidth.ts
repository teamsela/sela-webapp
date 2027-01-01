import { useLayoutEffect, type RefObject } from "react";

import { roomBesidePanel } from "@/lib/infoPaneWidth";

/**
 * Tells the passage, in its own (unzoomed) pixels, how wide the screen is, as
 * `--screen-width`, and how much of it an open side panel leaves, as `--room-beside-panel`.
 * `--window-width` is the whole window, whether or not the panel is open.
 */
export const useScreenWidth = (passageRef: RefObject<HTMLElement>) => {
  useLayoutEffect(() => {
    const zoomed = passageRef.current?.querySelector<HTMLElement>("#selaPassage");
    if (!zoomed) return;
    const report = () => {
      if (!zoomed.offsetWidth) return;
      const zoom = zoomed.getBoundingClientRect().width / zoomed.offsetWidth || 1;
      // Rounded down: offsetWidth may round up, and a passage that fills the screen would then scroll.
      const width = Math.floor(parseFloat(getComputedStyle(zoomed).width)) || zoomed.offsetWidth;
      zoomed.style.setProperty("--screen-width", `${width}px`);
      zoomed.style.setProperty("--window-width", `${Math.floor(window.innerWidth / zoom)}px`);
      zoomed.style.setProperty("--room-beside-panel", `${Math.floor(roomBesidePanel(window.innerWidth) / zoom)}px`);
    };
    report();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(report);
    observer.observe(zoomed);
    return () => observer.disconnect();
  }, [passageRef]);
};
