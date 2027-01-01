import React, { createContext, useContext, useLayoutEffect, useRef } from "react";

// Keeps the in-text counts beside wrapped verses in a single language. The two
// are separate DOM subtrees, and wrapped text varies in height, so
// each row (see groupVerseRows) reports the natural height of its content and
// every copy of that row is given the tallest one as its min-height. The next
// verse then starts at the same height in every column.
//
// The content is measured on an inner element that the min-height, set on the
// outer one, doesn't affect, so rows shrink as well as grow and never loop.
type Row = { rowKey: number; outer: HTMLElement; height: number };

export const createRowLock = () => {
  const rowsByKey = new Map<number, Set<Row>>();
  const rowByInner = new Map<Element, Row>();
  let observer: ResizeObserver | null = null;

  const apply = (rowKey: number) => {
    const rows = rowsByKey.get(rowKey);
    if (!rows) return;
    // Heights are layout pixels, so the passage's zoom doesn't matter. Whole
    // pixels keep rounding differences from adding up down the page.
    const tallest = rows.size > 1 ? Math.ceil(Math.max(...Array.from(rows, (row) => row.height))) : 0;
    rows.forEach((row) => {
      row.outer.style.minHeight = tallest > 0 ? `${tallest}px` : "";
    });
  };

  const onResize = (entries: ResizeObserverEntry[]) => {
    const changed = new Set<number>();
    entries.forEach((entry) => {
      const row = rowByInner.get(entry.target);
      if (!row) return;
      row.height = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
      changed.add(row.rowKey);
    });
    changed.forEach(apply);
  };

  return {
    register: (rowKey: number, outer: HTMLElement, inner: HTMLElement) => {
      if (typeof ResizeObserver === "undefined") return () => {};
      observer ??= new ResizeObserver(onResize);
      const row: Row = { rowKey, outer, height: 0 };
      const rows = rowsByKey.get(rowKey) ?? new Set<Row>();
      rows.add(row);
      rowsByKey.set(rowKey, rows);
      rowByInner.set(inner, row);
      observer.observe(inner);
      return () => {
        observer?.unobserve(inner);
        rowByInner.delete(inner);
        rows.delete(row);
        if (rows.size === 0) rowsByKey.delete(rowKey);
        else apply(rowKey);
      };
    },
  };
};

export const RowLockContext = createContext<ReturnType<typeof createRowLock> | null>(null);

export const VerseRow = ({ rowKey, children }: {
  /** The row's first word id: the same in every column. A strophe's heading uses its first word id, negated. */
  rowKey: number;
  children: React.ReactNode;
}) => {
  const rowLock = useContext(RowLockContext);
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!rowLock || !outerRef.current || !innerRef.current) return;
    return rowLock.register(rowKey, outerRef.current, innerRef.current);
  }, [rowLock, rowKey]);

  // The rows' margins don't collapse as those of plain lines do, so a verse moves
  // up by one (my-1) after another verse. A heading has none.
  const isHeading = rowKey < 0;
  return (
    <div
      ref={outerRef}
      data-verse-row={rowKey}
      data-words-row={isHeading ? undefined : "true"}
      className={isHeading ? undefined : "[[data-words-row]+&]:-mt-1"}
    >
      {/* flow-root keeps the lines' margins inside the measured height. */}
      <div ref={innerRef} className="flow-root">{children}</div>
    </div>
  );
};
