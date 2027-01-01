import React, { useContext, useRef, useState } from "react";

import { updateMetadataInDb } from "@/lib/studyPersistence";
import { FormatContext } from "..";
import { collapsedStanzas, draggedWidth, MIN_COLUMN, MIN_READING_WIDTH, readingWidthVariables, SNAP, type ReadingWidth, widthToReach } from "./readingWidth";

const KEY_STEP = 40;

/** `widthAt`: the width that brings the edge `moved` px (unzoomed, outward) from where it was; undefined: none does. `place` puts a row where it belongs at that width. */
type Drag = { x: number; zoom: number; widthAt: (moved: number) => ReadingWidth | undefined; end: () => void; result?: ReadingWidth; place?: (width: ReadingWidth | undefined) => void };

/** Not collapsed: it has an edge to drag. */
const isOpen = (stanza: HTMLElement) => stanza.querySelector(":scope > [role=separator]") !== null;

/**
 * The edge of a stanza, to drag wider or narrower, up to the whole screen. The width is the whole passage's. Double-clicking goes back to the usual width.
 */
export const WidthHandle = ({ side, sharesScreen }: {
  side: "left" | "right";
  /** Other stanzas are beside it. */
  sharesScreen: boolean;
}) => {
  const { ctxReadingWidth, ctxSetReadingWidth, ctxStudyId, ctxStudyMetadata, ctxInViewMode, ctxPassageProps, ctxWrapText } = useContext(FormatContext);
  const ref = useRef<HTMLDivElement | null>(null);
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);

  const passage = () => ref.current!.closest<HTMLElement>("#selaPassage")!;
  const show = (width: ReadingWidth | undefined) => {
    Object.entries(readingWidthVariables(width, sharesScreen ? (ctxPassageProps.isPoetry ? "poetry" : "prose") : undefined, collapsedStanzas(ctxPassageProps.stanzaProps))).forEach(([name, value]) => passage().style.setProperty(name, value));
  };
  const save = (width: ReadingWidth | undefined) => {
    show(width);
    ctxStudyMetadata.readingWidth = width;
    ctxSetReadingWidth(width);
    if (!ctxInViewMode) updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
  };

  const rowOf = (box: HTMLElement) => Array.from(box.parentElement!.querySelectorAll<HTMLElement>("[data-stanza-block]"));
  const measure = () => {
    const box = ref.current!.parentElement!;
    const room = passage().offsetWidth - 16;
    const zoom = passage().getBoundingClientRect().width / passage().offsetWidth || 1;
    const width = Math.min(room, box.offsetWidth);
    // Poetry in short lines may start out narrower than prose can get.
    const least = ctxPassageProps.isPoetry ? Math.min(MIN_READING_WIDTH, width) : sharesScreen ? MIN_COLUMN : MIN_READING_WIDTH;
    return { box, room, zoom, width, least };
  };
  /**
   * How narrow the passage really gets: its longest line of poetry may stop it before
   * `least`. Never wider than the usual width, to which double-clicking goes back.
   */
  const narrowest = (box: HTMLElement, least: number) => {
    const widthAt = (tried: ReadingWidth | undefined) => {
      show(tried);
      return box.offsetWidth;
    };
    const stop = Math.min(Math.max(least, widthAt(least)), widthAt(undefined));
    show(ctxReadingWidth);
    return stop;
  };

  const total = (stanzas: HTMLElement[]) => stanzas.reduce((sum, stanza) => sum + stanza.offsetWidth, 0);
  /** How long the row is at full width, the most it can be. */
  const longest = (row: HTMLElement[]) => {
    show("full");
    const most = total(row);
    show(ctxReadingWidth);
    return most;
  };
  /** In a row with poetry, as narrow as the narrowest stanza gets. */
  const narrowestInRow = (box: HTMLElement, least: number) => {
    if (ctxWrapText) return least;
    show(0);
    const width = Math.min(...rowOf(box).filter(isOpen).map((stanza) => stanza.offsetWidth));
    show(ctxReadingWidth);
    return width;
  };

  /** On its own the passage is centred, or fills the screen. Dragged to the edge of the screen it is "full". */
  const dragAlone = (): Omit<Drag, "x"> => {
    const { box, room, zoom, width, least } = measure();
    const stop = narrowest(box, least);
    // How far the width must change to move this edge by 1px: 2 when centred. Tried out,
    // before anything is drawn, and wider if there is room: poetry can't be tried
    // narrower than its lines.
    const step = width + 20 <= room ? 20 : -20;
    const edgeAt = (tried: number) => {
      show(tried);
      return box.getBoundingClientRect()[side] / zoom;
    };
    const moved = Math.abs(edgeAt(width + step) - edgeAt(width));
    show(ctxReadingWidth);
    const gain = moved > 1 ? Math.min(2, 20 / moved) : 1;
    return { zoom, widthAt: (by) => draggedWidth(width + by * gain, room, stop), end: () => {} };
  };

  /**
   * In a row, all stanzas get the same width, and the row never gets longer than at full
   * width: there any drag stops, and is then "full". A row that fits the screen stays
   * centred, as a stanza on its own does: dragged by either end, both ends move and reach
   * the edges of the screen together.
   *
   * Dragged by an edge further in, the stanzas before it push it along. The row keeps its
   * start where it is until the drag ends (centred, the edge would move away from the
   * pointer), or until its other end is at the edge of the screen: then the start makes
   * room. In a row too long for the screen, the edge stops at the edge of the screen; by
   * the edge a stanza starts at, its end and what follows stay in place.
   */
  const dragInRow = (): Omit<Drag, "x"> => {
    const { box, room, zoom, least } = measure();
    const row = rowOf(box);
    const index = row.indexOf(box);
    const fromStart = side === (getComputedStyle(box).direction === "rtl" ? "right" : "left");
    const shared = narrowestInRow(box, least);
    const atEnd = !(fromStart ? row.slice(0, index) : row.slice(index + 1)).some(isOpen);
    const length = total(row);
    const most = longest(row);
    const fits = length <= room + 1;
    // The stanzas whose widths move this edge.
    const moving = <T,>(all: T[]) => fromStart ? all.slice(index) : all.slice(0, index + 1);
    const distance = total(moving(row));
    show(ctxWrapText ? least : 0);
    const stanzas = row.map((stanza) => ({ width: stanza.offsetWidth, open: isOpen(stanza) }));
    show(ctxReadingWidth);
    const upTo = (width: number): ReadingWidth =>
      stanzas.reduce((sum, stanza) => sum + (stanza.open ? Math.max(stanza.width, width) : stanza.width), 0) >= most - 1 ? "full" : width;
    const gap = Math.max(0, (room - length) / 2);

    if (atEnd && fits) {
      return {
        zoom,
        widthAt: (by) => by > 0 && by > gap - SNAP ? "full" : upTo(widthToReach(length + 2 * by, stanzas, shared, room)),
        end: () => {},
      };
    }
    const screen = passage().closest("main")!.getBoundingClientRect();
    const edgeAt = box.getBoundingClientRect()[side];
    const toScreenEdge = (side === "left" ? edgeAt - screen.left : screen.right - edgeAt) / zoom - 8;
    const shortest = moving(stanzas).reduce((sum, stanza) => sum + stanza.width, 0);
    return {
      zoom,
      widthAt: (by) => {
        // Already as long as it gets.
        if (by > 0 && length >= most - 1) return undefined;
        const atScreenEdge = by > 0 && by > toScreenEdge - SNAP;
        if (atScreenEdge && fits) return "full";
        const to = distance + (atScreenEdge ? Math.max(0, toScreenEdge) : by);
        // A stanza of a few words is narrower than any width to choose.
        return by > 0 && to < shortest ? undefined : upTo(widthToReach(to, moving(stanzas), shared, room));
      },
      place: (width) => {
        row[0].style.marginInlineStart = "";
        if (width === undefined) return;
        const now = total(row);
        const start = fromStart ? gap + length - now : Math.min(gap, room - now);
        row[0].style.marginInlineStart = `${Math.max(0, start)}px`;
      },
      end: () => { row[0].style.marginInlineStart = ""; },
    };
  };

  const finish = () => {
    const ended = drag.current;
    drag.current = null;
    setDragging(false);
    ended?.end();
    return ended?.result;
  };

  return (
    <div
      ref={ref}
      role="separator"
      aria-orientation="vertical"
      aria-label="Text width"
      aria-valuetext={ctxReadingWidth === "full" ? "Full width" : ctxReadingWidth === undefined ? "Compact" : `${Math.round(ctxReadingWidth)} pixels`}
      tabIndex={0}
      className={`group/width absolute inset-y-0 z-[2] hidden w-4 cursor-col-resize touch-none outline-none sm:block ${side === "left" ? "-left-[9px]" : "-right-[9px]"}`}
      // Not the start of a selection.
      onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, ...(sharesScreen ? dragInRow() : dragAlone()) };
        setDragging(true);
      }}
      onPointerMove={(event) => {
        const from = drag.current;
        if (!from) return;
        const moved = ((event.clientX - from.x) / from.zoom) * (side === "left" ? -1 : 1);
        if (from.result === undefined && Math.abs(moved) < 3) return;
        from.result = from.widthAt(moved);
        show(from.result ?? ctxReadingWidth);
        from.place?.(from.result ?? ctxReadingWidth);
      }}
      onPointerUp={() => {
        const result = finish();
        if (result !== undefined) save(result);
      }}
      onPointerCancel={() => {
        finish();
        show(ctxReadingWidth);
      }}
      onDoubleClick={() => save(undefined)}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        const wider = event.key === (side === "left" ? "ArrowLeft" : "ArrowRight");
        event.preventDefault();
        const { box, width, least, room } = measure();
        // In a row, poetry may keep this stanza wider than the width they share.
        const from = sharesScreen && typeof ctxReadingWidth === "number" ? Math.min(width, ctxReadingWidth) : width;
        const next = draggedWidth(from + (wider ? KEY_STEP : -KEY_STEP), room, sharesScreen ? narrowestInRow(box, least) : narrowest(box, least));
        if (!sharesScreen || next === "full") return save(next);
        const most = longest(rowOf(box));
        show(next);
        save(wider && total(rowOf(box)) >= most - 1 ? "full" : next);
      }}
    >
      {/* Covers the border from top to bottom, tapering round its corners, in the yellow of a selection. */}
      <div data-width-line className={`absolute -inset-y-px w-2 border-[#FFC300] transition-opacity group-hover/width:opacity-100 group-focus-visible/width:opacity-100 ${side === "left" ? "left-2 rounded-l border-l-[length:calc(2px*var(--zoom-cap,1))]" : "right-2 rounded-r border-r-[length:calc(2px*var(--zoom-cap,1))]"} ${dragging ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
};
