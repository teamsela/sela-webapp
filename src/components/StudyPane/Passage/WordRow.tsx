import React, { useCallback, useLayoutEffect, useRef } from "react";

// How far a selected word stands clear of the words on each side of it.
export const SELECTION_BUMP = 2;
// Words may move this far past the end of their row, into the padding around it.
const END_SPACE = 8;
// Less on a row that ends at the strophe's buttons.
const END_SPACE_BESIDE_BUTTONS = 3;

/** A word as laid out: the row it is on, and where it ends, from the side reading starts. */
type LaidOutWord = { top: number; end: number; selected: boolean };

/**
 * How far to move each word so that selected ones stand clear of their neighbors.
 * On a row with too little space left the words stay put.
 */
export const selectionShifts = (words: LaidOutWord[], width: number, buttonGap = 0): number[] => {
  const firstTop = words[0]?.top;
  const rows = new Map<number, { selected: number; end: number }>();
  words.forEach(({ top, end, selected }) => {
    const row = rows.get(top) ?? { selected: 0, end: 0 };
    rows.set(top, { selected: row.selected + (selected ? 1 : 0), end: Math.max(row.end, end) });
  });
  const shifts = new Map<number, number>();
  return words.map(({ top, selected }) => {
    const row = rows.get(top)!;
    const besideButtons = buttonGap > 0 && top === firstTop;
    const room = width - row.end + (besideButtons ? END_SPACE_BESIDE_BUTTONS - buttonGap : END_SPACE);
    const bump = Math.min(SELECTION_BUMP, room / (2 * Math.max(1, row.selected)));
    if (bump < 1) return 0;
    const shift = (shifts.get(top) ?? 0) + (selected ? bump : 0);
    shifts.set(top, shift + (selected ? bump : 0));
    return shift;
  });
};

/**
 * A line's words. Selecting one nudges the rest of its row along. The nudge is a
 * transform, which layout ignores, so it can never push a word onto the next row.
 */
export const WordRow = ({ selected, buttonGap, children, ...divProps }: {
  /** For each word in the line, whether it is selected. */
  selected: boolean[];
  /** Width kept free at the end of the first row, for the strophe's buttons. */
  buttonGap: number;
} & React.HTMLAttributes<HTMLDivElement> & { [key: `data-${string}`]: string | number | undefined }) => {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const anySelected = selected.includes(true);

  const nudge = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const words = Array.from(row.querySelectorAll<HTMLElement>(":scope > [data-word-slot]"));
    const width = row.clientWidth;
    const isRtl = getComputedStyle(row).direction === "rtl";
    const shifts = !anySelected ? [] : selectionShifts(
      words.map((word, i) => ({
        top: word.offsetTop,
        end: isRtl ? width - word.offsetLeft : word.offsetLeft + word.offsetWidth,
        selected: selected[i],
      })),
      width,
      buttonGap,
    );
    words.forEach((word, i) => {
      word.style.transform = shifts[i] ? `translateX(${isRtl ? -shifts[i] : shifts[i]}px)` : "";
    });
  }, [anySelected, selected, buttonGap]);

  // After every render: selecting, editing and the box style all change the row.
  useLayoutEffect(nudge);

  // The row also changes with the window and the side panel.
  useLayoutEffect(() => {
    if (!anySelected || !rowRef.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(nudge);
    observer.observe(rowRef.current);
    return () => observer.disconnect();
  }, [anySelected, nudge]);

  return <div ref={rowRef} {...divProps}>{children}</div>;
};
