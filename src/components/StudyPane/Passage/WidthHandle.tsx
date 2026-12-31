import React, { useContext, useRef, useState } from "react";

import { updateMetadataInDb } from "@/lib/studyPersistence";
import { FormatContext } from "..";
import { draggedWidth, READING_WIDTH, readingWidthVariables, type ReadingWidth } from "./readingWidth";

const KEY_STEP = 40;

type Drag = { x: number; width: number; limit: number; room: number; zoom: number; gain: number; result?: ReadingWidth };

/**
 * The edge of a stanza of prose, to drag wider or narrower, up to the whole screen.
 * The width is the whole passage's. Double-clicking goes back to the usual width.
 */
export const WidthHandle = ({ side, sharesScreen }: {
  side: "left" | "right";
  /** Other stanzas are beside it. */
  sharesScreen: boolean;
}) => {
  const { ctxReadingWidth, ctxSetReadingWidth, ctxStudyId, ctxStudyMetadata, ctxInViewMode } = useContext(FormatContext);
  const ref = useRef<HTMLDivElement | null>(null);
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);

  const passage = () => ref.current!.closest<HTMLElement>("#selaPassage")!;
  const show = (width: ReadingWidth | undefined) => {
    Object.entries(readingWidthVariables(width, sharesScreen)).forEach(([name, value]) => passage().style.setProperty(name, value));
  };
  const save = (width: ReadingWidth | undefined) => {
    show(width);
    ctxStudyMetadata.readingWidth = width;
    ctxSetReadingWidth(width);
    if (!ctxInViewMode) updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
  };

  /** Where a drag starts from: the width in use, which the screen or the text may keep below the one chosen. */
  const measure = (x: number): Drag => {
    const box = ref.current!.parentElement!;
    const room = passage().offsetWidth - 16;
    const zoom = passage().getBoundingClientRect().width / passage().offsetWidth || 1;
    const chosen = ctxReadingWidth === "full" ? room : ctxReadingWidth ?? READING_WIDTH;
    const width = Math.min(chosen, room, box.offsetWidth);
    // A short text doesn't fill the width. Made wider, the passage goes on from its
    // widest stanza, or that one would jump narrower first.
    const widest = Math.max(...Array.from(passage().querySelectorAll<HTMLElement>("[data-stanza-block]"), (stanza) => stanza.offsetWidth), width);
    const limit = Math.min(chosen, room, widest);
    // How far the width must change to move this edge by 1px: 2 when the passage is
    // centred, less when stanzas before this one grow too. Tried out, before anything is drawn.
    const edgeAt = (tried: number) => {
      show(tried);
      return box.getBoundingClientRect()[side] / zoom;
    };
    const moved = Math.abs(edgeAt(width) - edgeAt(width - 20));
    show(ctxReadingWidth);
    return { x, width, limit, room, zoom, gain: moved > 1 ? Math.min(2, 20 / moved) : 1 };
  };

  return (
    <div
      ref={ref}
      role="separator"
      aria-orientation="vertical"
      aria-label="Text width"
      aria-valuetext={ctxReadingWidth === "full" ? "Full screen" : `${ctxReadingWidth ?? READING_WIDTH} pixels`}
      tabIndex={0}
      title="Drag to change the width of the text. Double-click to reset."
      className={`group/width absolute inset-y-0 z-[2] hidden w-3 cursor-col-resize touch-none outline-none sm:block ${side === "left" ? "-left-[7px]" : "-right-[7px]"}`}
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
        from.result = draggedWidth((moved > 0 ? from.limit : from.width) + moved * from.gain, from.room);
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
        const { width, limit, room } = measure(0);
        save(draggedWidth(wider ? limit + KEY_STEP : width - KEY_STEP, room));
      }}
    >
      <div className={`mx-auto h-full w-[3px] rounded-full bg-primary transition-opacity group-hover/width:opacity-100 group-focus-visible/width:opacity-100 ${dragging ? "opacity-100" : "opacity-0"}`} />
      {/* Shows that the edge can be dragged, near the top as a stanza can be taller than the screen. */}
      <div aria-hidden="true" className={`absolute left-1/2 top-[min(50%,220px)] h-10 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-bodydark transition-opacity group-hover/width:opacity-0 ${dragging ? "opacity-0" : ""}`} />
    </div>
  );
};
