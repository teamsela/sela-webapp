import { useLayoutEffect, type RefObject } from "react";

/** Tells the passage how wide the screen is, in its own (unzoomed) pixels, as `--screen-width`. */
export const useScreenWidth = (passageRef: RefObject<HTMLElement>) => {
  useLayoutEffect(() => {
    const zoomed = passageRef.current?.querySelector<HTMLElement>("#selaPassage");
    if (!zoomed) return;
    const report = () => {
      if (zoomed.offsetWidth) zoomed.style.setProperty("--screen-width", `${zoomed.offsetWidth}px`);
    };
    report();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(report);
    observer.observe(zoomed);
    return () => observer.disconnect();
  }, [passageRef]);
};
