import React, { useContext, useRef, useState } from "react";

import { updateMetadataInDb } from "@/lib/studyPersistence";
import { FormatContext } from "..";
import { collapsedStanzas, draggedWidth, MIN_COLUMN, MIN_READING_WIDTH, readingWidthVariables, SNAP, type ReadingWidth, widthToReach } from "./readingWidth";

const KEY_STEP = 40;

/** `widthAt`: the width that brings the edge `moved` px (unzoomed, outward) from where it was; undefined: none does. `place` puts a row where it belongs at that width. */
type Drag = { x: number; zoom: number; widthAt: (moved: number) => ReadingWidth | undefined; end: () => void; result?: ReadingWidth; place?: () => void };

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

  const rowOf = (box: HTMLElement) => Array.from(box.parentElement!.querySelectorAll<HTMLElement>("[data-stanza-block]"));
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
   * In a row, all stanzas get the same width. Dragged by either end, a row that fits the
   * screen stays centred, as a stanza on its own does: both ends move, reach the edges of
   * the screen together, and it is then "full".
   *
   * Dragged by an edge further in, the stanzas before it push it along. The row keeps its
   * start where it is until the drag ends (centred, the edge would move away from the
   * pointer), and the edge stops at the edge of the screen. So it does in a row too long
   * for the screen; by the outer edge of the first stanza, its other end stays in place.
   */
  const dragInRow = (): Omit<Drag, "x"> => {
    const { box, room, zoom, least } = measure();
    const row = rowOf(box);
    const shared = narrowestInRow(box, least);
    const startSide = getComputedStyle(box).direction === "rtl" ? "right" : "left";
    const fromStart = side === startSide;
    const atEnd = fromStart || !row.slice(row.indexOf(box) + 1).some(isOpen);
    const total = row.reduce((sum, stanza) => sum + stanza.offsetWidth, 0);
    if (atEnd && total <= room + 1) {
      show(ctxWrapText ? least : 0);
      const stanzas = row.map((stanza) => ({ width: stanza.offsetWidth, open: isOpen(stanza) }));
      show(ctxReadingWidth);
      const gap = (room - total) / 2;
      return {
        zoom,
        widthAt: (by) => by > 0 && by > gap - SNAP ? "full" : widthToReach(total + 2 * by, stanzas, shared, room),
        end: () => {},
      };
    }
    const upToThis = fromStart ? row : row.slice(0, row.indexOf(box) + 1);
    const held = [passage().firstElementChild as HTMLElement, row[0]];
    const start = held.map((element) => {
      const parent = element.parentElement!;
      const inset = parseFloat(getComputedStyle(parent).paddingInlineStart) || 0;
      return Math.abs(element.getBoundingClientRect()[startSide] - parent.getBoundingClientRect()[startSide]) / zoom - inset;
    });
    const hold = (margins: number[]) => held.forEach((element, i) => { element.style.marginInlineStart = `${margins[i]}px`; });
    hold(start);

    const length = () => upToThis.reduce((sum, stanza) => sum + stanza.offsetWidth, 0);
    const distance = length();
    const screen = passage().closest("main")!.getBoundingClientRect();
    const edge = box.getBoundingClientRect()[side];
    const toScreenEdge = (side === "left" ? edge - screen.left : screen.right - edge) / zoom - 8;
    show(ctxWrapText ? least : 0);
    const stanzas = upToThis.map((stanza) => ({ width: stanza.offsetWidth, open: isOpen(stanza) }));
    const shortest = stanzas.reduce((sum, stanza) => sum + stanza.width, 0);
    show(ctxReadingWidth);
    return {
      zoom,
      widthAt: (by) => {
        const to = distance + (by > 0 && by > toScreenEdge - SNAP ? Math.max(0, toScreenEdge) : by);
        // A stanza of a few words is narrower than any width to choose.
        return by > 0 && to < shortest ? undefined : widthToReach(to, stanzas, shared, room);
      },
      place: fromStart ? () => {
        const outer = start[0] + distance - length();
        hold([Math.max(0, outer), Math.max(0, start[1] + Math.min(0, outer))]);
      } : undefined,
      end: () => held.forEach((element) => { element.style.marginInlineStart = ""; }),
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
        from.place?.();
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
        const wider = event.key === (side === "left" ? "ArrowLeft" : "ArrowRight");
        if (!wider && event.key !== (side === "left" ? "ArrowRight" : "ArrowLeft")) return;
        event.preventDefault();
        const { box, width, least, room } = measure();
        // In a row, poetry may keep this stanza wider than the width they share.
        const from = sharesScreen && typeof ctxReadingWidth === "number" ? Math.min(width, ctxReadingWidth) : width;
        const next = draggedWidth(from + (wider ? KEY_STEP : -KEY_STEP), room, sharesScreen ? narrowestInRow(box, least) : narrowest(box, least));
        save(sharesScreen && next === "full" ? room : next);
      }}
    >
      {/* Covers the border from top to bottom, tapering round its corners, in the yellow of a selection. */}
      <div data-width-line className={`absolute -inset-y-px w-2 border-[#FFC300] transition-opacity group-hover/width:opacity-100 group-focus-visible/width:opacity-100 ${side === "left" ? "left-2 rounded-l border-l-[length:calc(2px*var(--zoom-cap,1))]" : "right-2 rounded-r border-r-[length:calc(2px*var(--zoom-cap,1))]"} ${dragging ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
};
