import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { PassageProps } from "@/lib/data";
import {
  Box,
  canDropOn,
  GAP_REACH,
  GapEdit,
  LineDropTarget,
  lineMoveEdits,
  movableSelection,
  MovableSelection,
} from "@/lib/structureGaps";

/*
  Dragging selected words to another line (desktop).

  Select words next to each other in one line, then drag them: onto the line
  above (they join its end), onto the line below (they join its start), or
  into the gap just above or below their own line (they become a line of
  their own). Anywhere else shows the not-allowed cursor, and letting go there
  changes nothing; so does Escape. See lineMoveEdits for what each drop does.

  A drag starts only on a word that's already selected, so dragging anywhere
  else still draws the selection box, and a click without a drag still
  selects or deselects as before.
*/

type Drop = {
  target: LineDropTarget | null;
  /** What to outline: a line's box, or the gap's divider (viewport px). */
  box?: Box;
  rule?: { x1: number; x2: number; y: number };
};

/** How many words a drop moves: dragging the middle of a line carries the words beside it along. */
const movedCount = (sel: MovableSelection, target: LineDropTarget): number =>
  target === "prevLine" ? sel.last - sel.lineFirst + 1 : target === "nextLine" ? sel.lineLast - sel.first + 1 : sel.last - sel.first + 1;

const dropLabel = (sel: MovableSelection, target: LineDropTarget | null): string => {
  if (!target) return "Drop on the line above or below, or in the gap beside this line";
  const n = movedCount(sel, target);
  const words = n === 1 ? "1 word" : `${n} words`;
  if (target === "prevLine") return `Join the line above (${words})`;
  if (target === "nextLine") return `Join the line below (${words})`;
  return n === 1 ? "Put it on a line of its own" : `Put them on a line of their own (${words})`;
};

// Movement (px) before a press on a selected word becomes a drag.
const DRAG_THRESHOLD = 5;
// How far above or below the line a drop counts as the gap (px).
const OWN_LINE_BAND = 8;

const rectOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
};

/** The drop target under the pointer, for a selection in the line `row`. */
const findDrop = (row: Element, sel: MovableSelection, x: number, y: number): Drop => {
  const strophe = row.closest("[data-strophe-block]");
  if (!strophe) return { target: null };
  const rows = Array.from(strophe.querySelectorAll("[data-strophe-line]")).filter(
    (r) => r.getBoundingClientRect().height > 0
  );
  const k = rows.indexOf(row);
  if (k < 0) return { target: null };
  const own = rectOf(row);
  const left = Math.min(...rows.map((r) => rectOf(r).left));
  const right = Math.max(...rows.map((r) => rectOf(r).right));
  if (x < left - 24 || x > right + 24) return { target: null };

  // The gaps just above and below the line.
  const prev = k > 0 ? rectOf(rows[k - 1]) : null;
  const next = k < rows.length - 1 ? rectOf(rows[k + 1]) : null;
  const aboveTop = prev ? prev.bottom - GAP_REACH : own.top - OWN_LINE_BAND;
  const belowBottom = next ? next.top + GAP_REACH : own.bottom + OWN_LINE_BAND;
  if (y >= aboveTop && y <= own.top + GAP_REACH) {
    const at = prev ? (prev.bottom + own.top) / 2 : own.top;
    return { target: "ownLine", rule: { x1: left, x2: right, y: at } };
  }
  if (y >= own.bottom - GAP_REACH && y <= belowBottom) {
    const at = next ? (own.bottom + next.top) / 2 : own.bottom;
    return { target: "ownLine", rule: { x1: left, x2: right, y: at } };
  }
  if (prev && y >= prev.top && y < prev.bottom) return { target: "prevLine", box: prev };
  if (next && y > next.top && y <= next.bottom) return { target: "nextLine", box: next };
  return { target: null };
};

export const LineDragLayer = ({
  containerRef,
  enabled,
  passage,
  selectedWordIds,
  onMove,
  onDraggingChange,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  enabled: boolean;
  passage: PassageProps;
  selectedWordIds: number[];
  onMove: (edits: GapEdit[]) => void;
  onDraggingChange?: (dragging: boolean) => void;
}) => {
  const [drag, setDrag] = useState<{ x: number; y: number; drop: Drop; label: string } | null>(null);
  const [canHover, setCanHover] = useState(false);

  // The latest values, for listeners added once per press.
  const latest = useRef({ passage, selectedWordIds, onMove, onDraggingChange });
  latest.current = { passage, selectedWordIds, onMove, onDraggingChange };

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanHover(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  const active = enabled && canHover;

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
      let drop: Drop = { target: null };

      const finish = () => {
        window.removeEventListener("mousemove", onDragMove, true);
        window.removeEventListener("mouseup", onUp, true);
        window.removeEventListener("keydown", onKey, true);
        html.classList.remove("sela-line-dragging", "sela-line-nodrop");
        setDrag(null);
        if (dragging) latest.current.onDraggingChange?.(false);
      };
      const onDragMove = (m: MouseEvent) => {
        if (!dragging) {
          if (Math.hypot(m.clientX - startX, m.clientY - startY) < DRAG_THRESHOLD) return;
          dragging = true;
          latest.current.onDraggingChange?.(true);
          html.classList.add("sela-line-dragging");
        }
        drop = findDrop(row, sel, m.clientX, m.clientY);
        if (drop.target && !canDropOn(sel, drop.target)) drop = { target: null };
        html.classList.toggle("sela-line-nodrop", !drop.target);
        setDrag({ x: m.clientX, y: m.clientY, drop, label: dropLabel(sel, drop.target) });
      };
      const onUp = (u?: MouseEvent) => {
        // This press is ours: the passage's selection box doesn't see its end
        // either (it would clear the selection).
        u?.stopPropagation();
        const target = drop.target;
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
        drop = { target: null };
        onUp();
      };
      window.addEventListener("mousemove", onDragMove, true);
      window.addEventListener("mouseup", onUp, true);
      window.addEventListener("keydown", onKey, true);
    };

    el.addEventListener("mousemove", onHover);
    el.addEventListener("mousedown", onDown, true);
    return () => {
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
        <div className="pointer-events-none fixed inset-0 z-[9998]" data-line-drag={drag.drop.target ?? "none"}>
          {drag.drop.box && (
            <div
              aria-hidden="true"
              className="absolute rounded border-2 border-bodydark2 bg-gray/40"
              style={{
                left: drag.drop.box.left - 4,
                top: drag.drop.box.top,
                width: drag.drop.box.right - drag.drop.box.left + 8,
                height: drag.drop.box.bottom - drag.drop.box.top,
              }}
            />
          )}
          {drag.drop.rule && (
            <div
              aria-hidden="true"
              className="absolute"
              style={{
                left: drag.drop.rule.x1,
                top: drag.drop.rule.y - 1.5,
                width: drag.drop.rule.x2 - drag.drop.rule.x1,
                borderTop: "3px dashed #8A99AF",
              }}
            />
          )}
          <div
            role="status"
            className="absolute whitespace-nowrap rounded bg-black px-3 py-1 text-xs text-white shadow-card"
            style={{ left: drag.x + 14, top: drag.y + 16 }}
          >
            {drag.label}
          </div>
        </div>
      )}
    </>,
    document.body
  );
};
