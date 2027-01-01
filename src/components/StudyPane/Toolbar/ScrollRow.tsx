import React, { useCallback, useEffect, useRef, useState } from "react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";

/*
  A row of tools that scrolls sideways when the screen is too narrow for it, by
  swiping or with the arrow shown at each end that has more. When everything
  fits it is a plain row.

  A box that scrolls also cuts off what hangs out of it, here the menus, color
  pickers and tooltips. So the scrolling box reaches well past the row, above and
  below, without taking up that space (the negative margins) or any clicks there
  (pointer-events). Its scroll bar would sit down there too, so it is hidden.
*/
const SCROLLING = "pointer-events-none overflow-x-auto overscroll-x-contain -mt-16 pt-16 -mb-[480px] pb-[480px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const EdgeArrow = ({ side, onClick }: { side: "left" | "right"; onClick: () => void }) => (
  <div
    className={`pointer-events-none absolute inset-y-0 z-10 flex w-12 items-center from-white from-50% to-transparent ${
      side === "left" ? "left-0 justify-start bg-gradient-to-r" : "right-0 justify-end bg-gradient-to-l"
    }`}
  >
    <button
      type="button"
      aria-label={side === "left" ? "Show earlier tools" : "Show more tools"}
      onClick={onClick}
      className="pointer-events-auto flex h-full w-7 items-center justify-center text-primary"
    >
      {side === "left" ? <LuChevronLeft fontSize="1.25em" /> : <LuChevronRight fontSize="1.25em" />}
    </button>
  </div>
);

export const ScrollRow = ({ className = "", children }: { className?: string; children: React.ReactNode }) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  const [more, setMore] = useState({ left: false, right: false });

  const update = useCallback(() => {
    const scroller = scrollerRef.current;
    const row = rowRef.current;
    if (!scroller || !row) return;
    // The row's own width, not scrollWidth, which counts tooltips and open menus.
    const hidden = row.offsetWidth - scroller.clientWidth;
    const left = scroller.scrollLeft > 1;
    const right = scroller.scrollLeft < hidden - 1;
    setScrolls(hidden > 1);
    setMore((now) => (now.left === left && now.right === right ? now : { left, right }));
  }, []);

  useEffect(() => {
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    if (scrollerRef.current) observer.observe(scrollerRef.current);
    if (rowRef.current) observer.observe(rowRef.current);
    return () => observer.disconnect();
  }, [update]);

  const scrollBy = (direction: 1 | -1) => {
    const scroller = scrollerRef.current;
    scroller?.scrollBy({ left: direction * scroller.clientWidth * 0.7, behavior: "smooth" });
  };

  return (
    // flow-root: without it the negative margins would fall outside this box, and the arrows would run down the page.
    <div className="relative flow-root">
      <div ref={scrollerRef} onScroll={update} className={scrolls ? SCROLLING : ""}>
        <div ref={rowRef} className={`pointer-events-auto w-max min-w-full ${className}`}>{children}</div>
      </div>
      {scrolls && more.left && <EdgeArrow side="left" onClick={() => scrollBy(-1)} />}
      {scrolls && more.right && <EdgeArrow side="right" onClick={() => scrollBy(1)} />}
    </div>
  );
};
