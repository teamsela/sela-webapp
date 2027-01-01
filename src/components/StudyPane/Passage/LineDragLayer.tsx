import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { PassageProps } from "@/lib/data";
import {
  Box,
  GapEdit,
  lineDropAt,
  LineDropTarget,
  lineMoveEdits,
  movableSelection,
  MovableSelection,
  movedWordIds,
} from "@/lib/structureGaps";

/*
  Dragging selected words to another line (desktop). It looks like reordering
  layers: a copy of the words follows the pointer, and a yellow line shows where
  they will land.

    a horizontal line between two lines   they go on a line of their own
    a vertical line at the start of the
    line below, or the end of the one above   they join that line

  Nothing else moves until the drop. The words that will move stay where they are,
  shaded (dragging the middle of a line carries the words beside it along, so more
  than the selection can move). Anywhere else there is no line, and letting go
  changes nothing; so does Escape. See lineMoveEdits for what each drop does.

  A drag starts only on a word that's already selected, so dragging anywhere
  else still draws the selection box, and a click without a drag still
  selects or deselects as before.
*/

type Drop = {
  target: LineDropTarget;
  /** The yellow line (viewport px). */
  mark: Box;
};

const dropLabel = (sel: MovableSelection, target: LineDropTarget): string => {
  const n = movedWordIds(sel, target).length;
  const words = n === 1 ? "1 word" : `${n} words`;
  if (target === "prevLine") return `Join the line above (${words})`;
  if (target === "nextLine") return `Join the line below (${words})`;
  return `On a line of their own (${words})`;
};

// As in the layers panel.
const MARK_COLOR = "#FFC300";
const MARK_WIDTH = 4;
// Movement (px) before a press on a selected word becomes a drag.
const DRAG_THRESHOLD = 5;
// How far into a line the space beside it reaches, as a share of a word's height.
const EDGE_SHARE = 0.3;

const rectOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
};

// Collapsed words are out of sight but still have a place on the page.
const visible = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && !el.closest("[data-collapsed-words]");
};
/**
  A strophe's lines on show, in one language. In parallel a strophe is one box
  across both, each verse holding its lines in Hebrew and then in English.
*/
const shownLines = (strophe: Element, language: string | null): Element[] =>
  Array.from(strophe.querySelectorAll("[data-strophe-line]")).filter((line) => visible(line) && languageOf(line) === language);
/** In parallel, the language something on the page is in; otherwise null. */
const languageOf = (el: Element): string | null =>
  el.closest("[data-language]")?.getAttribute("data-language") ?? null;
/** Whether an event comes from a finger: told per event, as touch laptops have a mouse too. */
const isTouch = (e: PointerEvent) => e.pointerType === "touch";

/** The drop under the pointer, for a selection in the line `row`. `outside`: too far away to drop. */
const findDrop = (row: Element, sel: MovableSelection, x: number, y: number): { drop: Drop | null; outside: boolean } => {
  const nowhere = { drop: null, outside: true };
  const strophe = row.closest("[data-strophe-block]");
  if (!strophe) return nowhere;
  const rows = shownLines(strophe, languageOf(row));
  const k = rows.indexOf(row);
  if (k < 0) return nowhere;
  const boxes = rows.map(rectOf);
  const left = Math.min(...boxes.map((b) => b.left));
  const right = Math.max(...boxes.map((b) => b.right));
  if (x < left - 24 || x > right + 24) return nowhere;

  const wordsOf = (line: Element) => Array.from(line.querySelectorAll("[data-word-id]")).map(rectOf);
  const own = boxes[k];
  const prev = boxes[k - 1];
  const next = boxes[k + 1];
  const word = wordsOf(row)[0];
  const at = lineDropAt(sel, y, { own, prev, next }, (word.bottom - word.top) * EDGE_SHARE);
  if (!at) return { drop: null, outside: y < own.top || y > own.bottom };

  if (at.target === "ownLine") {
    const beside = at.side === "below" ? next : prev;
    const edge = at.side === "below" ? own.bottom : own.top;
    const middle = beside ? (edge + (at.side === "below" ? beside.top : beside.bottom)) / 2 : edge;
    return { drop: { target: at.target, mark: { left, right, top: middle - MARK_WIDTH / 2, bottom: middle + MARK_WIDTH / 2 } }, outside: false };
  }
  // Just before the first word of the line below, or after the last of the line above.
  const before = at.target === "nextLine";
  const words = wordsOf(rows[before ? k + 1 : k - 1]);
  const neighbour = before ? words[0] : words[words.length - 1];
  const rtl = getComputedStyle(row).direction === "rtl";
  const markLeft = before !== rtl ? neighbour.left - MARK_WIDTH - 2 : neighbour.right + 2;
  return {
    drop: { target: at.target, mark: { left: markLeft, right: markLeft + MARK_WIDTH, top: neighbour.top - 2, bottom: neighbour.bottom + 2 } },
    outside: false,
  };
};

/** A copy of a dragged word's box, and where it was when the drag started. */
type Copy = { id: number; box: Box; html: string };

/** Without its ids (so nothing mistakes it for the word) and the gaps beside it. */
const copyOfWordBox = (word: Element): string => {
  const copy = word.cloneNode(true) as HTMLElement;
  [copy, ...Array.from(copy.querySelectorAll<HTMLElement>("*"))].forEach((el) => {
    ["id", "data-word-id", "data-tour", "data-clicktype"].forEach((a) => el.removeAttribute(a));
  });
  copy.classList.remove("mx-[3px]", "mx-0");
  copy.style.margin = "0";
  copy.style.width = "100%";
  copy.style.height = "100%";
  // Out of its line, the box's contents would sit at the top: centre them.
  copy.style.display = "flex";
  copy.style.alignItems = "center";
  copy.style.justifyContent = "center";
  return copy.outerHTML;
};

const wordsIn = (row: Element, ids: number[]): Element[] => {
  const wanted = new Set(ids);
  return Array.from(row.querySelectorAll("[data-word-id]")).filter((w) => wanted.has(Number(w.getAttribute("data-word-id"))));
};

type Drag = {
  /** How far the pointer has come. */
  dx: number;
  dy: number;
  drop: Drop | null;
  label: string;
  copies: Copy[];
  /** The words that will move, where they are now. */
  moving: Box[];
  /** The passage's zoom, which the boxes on the page already have and the copies don't. */
  zoom: number;
  hebrewFont: boolean;
};

export const LineDragLayer = ({
  containerRef,
  enabled,
  passage,
  selectedWordIds,
  onMove,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  enabled: boolean;
  passage: PassageProps;
  selectedWordIds: number[];
  onMove: (edits: GapEdit[]) => void;
}) => {
  const [drag, setDrag] = useState<Drag | null>(null);

  // The latest values, for listeners added once per press.
  const latest = useRef({ passage, selectedWordIds, onMove });
  latest.current = { passage, selectedWordIds, onMove };

  // On for every device: a drag starts only from a mouse, trackpad or pen
  // (see onDown), so touch screens keep scrolling and tapping as before.
  const active = enabled;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !active) return;
    const html = document.documentElement;

    // A grab cursor over a selected word that can be moved.
    const onHover = (e: MouseEvent) => {
      if (e.buttons !== 0) return;
      const word = (e.target as Element | null)?.closest?.("[data-word-id]");
      const id = word ? Number(word.getAttribute("data-word-id")) : NaN;
      const { passage, selectedWordIds } = latest.current;
      const grab = selectedWordIds.includes(id) && movableSelection(passage, selectedWordIds) !== null;
      html.classList.toggle("sela-line-grab", grab);
    };

    const onDown = (e: MouseEvent) => {
      // The mouse events a finger's tap brings with it: leave them to the words.
      if (lastPointer === "touch") return;
      if (e.button !== 0 || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
      const word = (e.target as Element | null)?.closest?.("[data-word-id]");
      if (!word) return;
      const { passage, selectedWordIds } = latest.current;
      const id = Number(word.getAttribute("data-word-id"));
      if (!selectedWordIds.includes(id)) return;
      const sel = movableSelection(passage, selectedWordIds);
      if (!sel) return;
      const row = word.closest("[data-strophe-line]");
      const lineStart = row?.getAttribute("data-line-start");
      if (!row || Number(lineStart) !== sel.lineFirst) return;

      // A press on the selection: not the start of a selection box.
      e.stopPropagation();
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      let dragging = false;
      let drop: Drop | null = null;
      let copies: Copy[] = [];

      const finish = () => {
        window.removeEventListener("mousemove", onDragMove, true);
        window.removeEventListener("mouseup", onUp, true);
        window.removeEventListener("keydown", onKey, true);
        html.classList.remove("sela-line-dragging", "sela-line-nodrop");
        setDrag(null);
      };
      const onDragMove = (m: MouseEvent) => {
        if (!dragging) {
          if (Math.hypot(m.clientX - startX, m.clientY - startY) < DRAG_THRESHOLD) return;
          dragging = true;
          copies = wordsIn(row, selectedWordIds).map((w) => ({
            id: Number(w.getAttribute("data-word-id")),
            box: rectOf(w),
            html: copyOfWordBox(w),
          }));
          html.classList.add("sela-line-dragging");
        }
        const found = findDrop(row, sel, m.clientX, m.clientY);
        drop = found.drop;
        html.classList.toggle("sela-line-nodrop", found.outside);
        setDrag({
          dx: m.clientX - startX,
          dy: m.clientY - startY,
          drop,
          label: drop ? dropLabel(sel, drop.target) : "",
          copies,
          moving: wordsIn(row, drop ? movedWordIds(sel, drop.target) : selectedWordIds).map(rectOf),
          zoom: row.getBoundingClientRect().width / (row as HTMLElement).offsetWidth || 1,
          hebrewFont: !!row.closest(".hbFont"),
        });
      };
      const onUp = (u?: MouseEvent) => {
        // This press is ours: the passage's selection box doesn't see its end
        // either (it would clear the selection).
        u?.stopPropagation();
        const target = drop?.target;
        const wasDragging = dragging;
        finish();
        if (!wasDragging) return; // a click: the word's own click handler runs
        // The click that follows the drop is not a click on a word.
        const swallow = (c: MouseEvent) => {
          c.stopPropagation();
          c.preventDefault();
        };
        window.addEventListener("click", swallow, { capture: true, once: true });
        window.setTimeout(() => window.removeEventListener("click", swallow, true), 0);
        if (target) {
          const edits = lineMoveEdits(sel, target);
          if (edits.length > 0) latest.current.onMove(edits);
        }
      };
      const onKey = (k: KeyboardEvent) => {
        if (k.key !== "Escape") return;
        k.preventDefault();
        drop = null;
        onUp();
      };
      window.addEventListener("mousemove", onDragMove, true);
      window.addEventListener("mouseup", onUp, true);
      window.addEventListener("keydown", onKey, true);
    };

    // What pressed last: a tap's mousedown follows its (touch) pointerdown.
    let lastPointer = "";
    const onPointer = (e: PointerEvent) => {
      lastPointer = isTouch(e) ? "touch" : e.pointerType;
    };
    el.addEventListener("pointerdown", onPointer, true);
    el.addEventListener("mousemove", onHover);
    el.addEventListener("mousedown", onDown, true);
    return () => {
      el.removeEventListener("pointerdown", onPointer, true);
      el.removeEventListener("mousemove", onHover);
      el.removeEventListener("mousedown", onDown, true);
      html.classList.remove("sela-line-grab", "sela-line-dragging", "sela-line-nodrop");
    };
  }, [containerRef, active]);

  if (!active || typeof document === "undefined") return null;

  return createPortal(
    <>
      <style>{`
        html.sela-line-grab [data-word-id]:hover { cursor: grab; }
        html.sela-line-dragging, html.sela-line-dragging * { cursor: grabbing !important; }
        html.sela-line-dragging.sela-line-nodrop, html.sela-line-dragging.sela-line-nodrop * { cursor: not-allowed !important; }
      `}</style>
      {drag && (
        <div className="pointer-events-none fixed inset-0 z-[9998]" data-line-drag={drag.drop?.target ?? "none"}>
          {drag.moving.map((b, i) => (
            <div
              key={i}
              aria-hidden="true"
              data-moving-word
              className="absolute rounded"
              style={{
                left: b.left,
                top: b.top,
                width: b.right - b.left,
                height: b.bottom - b.top,
                background: "rgba(100, 116, 139, 0.22)",
                boxShadow: "0 2px 8px rgba(15, 23, 42, 0.3)",
              }}
            />
          ))}
          <div aria-hidden="true" className="absolute left-0 top-0 opacity-75" style={{ transform: `translate(${drag.dx}px, ${drag.dy}px)` }}>
            {drag.copies.map(({ id, box, html }) => (
              <div
                key={id}
                data-dragged-copy
                className={`absolute ${drag.hebrewFont ? "hbFont" : ""}`}
                style={{
                  left: box.left,
                  top: box.top,
                  width: (box.right - box.left) / drag.zoom,
                  height: (box.bottom - box.top) / drag.zoom,
                  transform: `scale(${drag.zoom})`,
                  transformOrigin: "0 0",
                }}
                // A copy of the word box, from the page.
                dangerouslySetInnerHTML={{ __html: html }}
              />
            ))}
          </div>
          {drag.drop && (
            <div
              aria-hidden="true"
              data-drop-line
              className="absolute rounded-full"
              style={{
                left: drag.drop.mark.left,
                top: drag.drop.mark.top,
                width: drag.drop.mark.right - drag.drop.mark.left,
                height: drag.drop.mark.bottom - drag.drop.mark.top,
                backgroundColor: MARK_COLOR,
              }}
            />
          )}
          <div role="status" className="sr-only">{drag.label}</div>
        </div>
      )}
    </>,
    document.body
  );
};
