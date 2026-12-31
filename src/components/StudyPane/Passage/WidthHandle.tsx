import React, { useContext, useRef, useState } from "react";

import { updateMetadataInDb } from "@/lib/studyPersistence";
import { FormatContext } from "..";
import { draggedWidth, MIN_READING_WIDTH, readingWidthVariables, SNAP, type ReadingWidth } from "./readingWidth";

const KEY_STEP = 40;

type Drag = { x: number; width: number; least: number; room: number; zoom: number; gain: number; result?: ReadingWidth };

/**
 * The edge of a stanza, to drag wider or narrower, up to the whole screen. The width is the whole passage's. Double-clicking goes back to the usual width.
 */
export const WidthHandle = ({ side, sharesScreen }: {
  side: "left" | "right";
  /** Other stanzas are beside it. */
  sharesScreen: boolean;
}) => {
  const { ctxReadingWidth, ctxSetReadingWidth, ctxStudyId, ctxStudyMetadata, ctxInViewMode, ctxPassageProps } = useContext(FormatContext);
  const ref = useRef<HTMLDivElement | null>(null);
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);

  const passage = () => ref.current!.closest<HTMLElement>("#selaPassage")!;
  const show = (width: ReadingWidth | undefined) => {
    Object.entries(readingWidthVariables(width, sharesScreen ? (ctxPassageProps.isPoetry ? "poetry" : "prose") : undefined)).forEach(([name, value]) => passage().style.setProperty(name, value));
  };
  const save = (width: ReadingWidth | undefined) => {
    show(width);
    ctxStudyMetadata.readingWidth = width;
    ctxSetReadingWidth(width);
    if (!ctxInViewMode) updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
  };

  /** Where a drag starts from: the width this stanza has now. */
  const measure = (x: number): Drag => {
    const box = ref.current!.parentElement!;
    const room = passage().offsetWidth - 16;
    const zoom = passage().getBoundingClientRect().width / passage().offsetWidth || 1;
    const width = Math.min(room, box.offsetWidth);
    // Poetry in short lines may start out narrower than prose can get.
    const least = ctxPassageProps.isPoetry ? Math.min(MIN_READING_WIDTH, width) : MIN_READING_WIDTH;
    // How far the width must change to move this edge by 1px: 2 when the passage is
    // centred, less when stanzas before this one grow too. Tried out, before anything is
    // drawn, and wider if there is room: poetry can't be tried narrower than its lines.
    // In a centred row an edge can even move the other way: then it can't follow.
    const step = width + 20 <= room ? 20 : -20;
    const edgeAt = (tried: number) => {
      show(tried);
      return box.getBoundingClientRect()[side] / zoom;
    };
    const moved = (edgeAt(width + step) - edgeAt(width)) * Math.sign(step) * (side === "left" ? -1 : 1);
    show(ctxReadingWidth);
    return { x, width, least, room, zoom, gain: moved > 1 ? Math.min(2, 20 / moved) : 1 };
  };

  return (
    <div
      ref={ref}
      role="separator"
      aria-orientation="vertical"
      aria-label="Text width"
      aria-valuetext={ctxReadingWidth === "full" ? "Full width" : ctxReadingWidth === undefined ? "Compact" : `${ctxReadingWidth} pixels`}
      tabIndex={0}
      title="Drag to change the width of the text. Double-click to reset."
      className={`group/width absolute inset-y-0 z-[2] hidden w-4 cursor-col-resize touch-none outline-none sm:block ${side === "left" ? "-left-[9px]" : "-right-[9px]"}`}
      // Not the start of a selection.
      onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = measure(event.clientX);
        setDragging(true);
      }}
      onPointerMove={(event) => {
        const from = drag.current;
        if (!from) return;
        const moved = ((event.clientX - from.x) / from.zoom) * (side === "left" ? -1 : 1);
        if (from.result === undefined && Math.abs(moved) < 3) return;
        // The edge of a stanza in a row doesn't always keep up with the pointer.
        const screen = passage().closest("main")?.getBoundingClientRect();
        const atScreenEdge = screen && moved > 0 && (side === "left" ? event.clientX - screen.left : screen.right - event.clientX) < SNAP;
        from.result = atScreenEdge ? "full" : draggedWidth(from.width + moved * from.gain, from.room, from.least);
        show(from.result);
      }}
      onPointerUp={() => {
        const result = drag.current?.result;
        drag.current = null;
        setDragging(false);
        if (result !== undefined) save(result);
      }}
      onPointerCancel={() => {
        drag.current = null;
        setDragging(false);
        show(ctxReadingWidth);
      }}
      onDoubleClick={() => save(undefined)}
      onKeyDown={(event) => {
        const wider = event.key === (side === "left" ? "ArrowLeft" : "ArrowRight");
        if (!wider && event.key !== (side === "left" ? "ArrowRight" : "ArrowLeft")) return;
        event.preventDefault();
        const { width, least, room } = measure(0);
        save(draggedWidth(width + (wider ? KEY_STEP : -KEY_STEP), room, least));
      }}
    >
      <div className={`mx-auto h-full w-[3px] rounded-full bg-primary transition-opacity group-hover/width:opacity-100 group-focus-visible/width:opacity-100 ${dragging ? "opacity-100" : "opacity-0"}`} />
      {/* Shows that the edge can be dragged, near the top as a stanza can be taller than the screen. */}
      <div aria-hidden="true" className={`absolute left-1/2 top-[min(50%,220px)] h-12 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-body ring-2 ring-[#F1F5F9] transition-opacity group-hover/width:opacity-0 ${dragging ? "opacity-0" : ""}`} />
    </div>
  );
};
