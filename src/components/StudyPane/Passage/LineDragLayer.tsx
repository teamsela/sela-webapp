import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { PassageProps } from "@/lib/data";
import {
  Box,
  canDropOn,
  flowLines,
  GAP_REACH,
  GapEdit,
  LineDropTarget,
  lineMoveEdits,
  linesAfterMove,
  movableSelection,
  MovableSelection,
  movedWordIds,
} from "@/lib/structureGaps";

/*
  Dragging selected words to another line (desktop).

  Select words next to each other in one line, then drag them: onto the line
  above or the gap above their line (they join its end), onto the line below
  (they join its start), or into the gap just below their own line (they
  become a line of their own). Anywhere else shows the not-allowed cursor, and letting go there
  changes nothing; so does Escape. See lineMoveEdits for what each drop does.

  While dragging, the lines a drop would change are faded and the new layout
  is drawn over them as outlines, the words that move in their own colour
  (dragging the middle of a line carries the words beside it along, so more
  than the selection can move).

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

const dropLabel = (sel: MovableSelection, target: LineDropTarget | null): string => {
  if (!target) return "Drop on the line above or below, or in the gap below this line";
  const n = movedWordIds(sel, target).length;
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

/** The drop target under the pointer, for a selection in the line `row`. */
const findDrop = (row: Element, sel: MovableSelection, x: number, y: number): Drop => {
  const strophe = row.closest("[data-strophe-block]");
  if (!strophe) return { target: null };
  const rows = shownLines(strophe, languageOf(row));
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
  // The gap above the line belongs to the line above: moving up joins it.
  // (A line of their own is made only by moving down into the gap below.)
  if (prev && y >= aboveTop && y <= own.top + GAP_REACH) return { target: "prevLine", box: prev };
  if (y >= own.bottom - GAP_REACH && y <= belowBottom) {
    const at = next ? (own.bottom + next.top) / 2 : own.bottom;
    return { target: "ownLine", rule: { x1: left, x2: right, y: at } };
  }
  if (prev && y >= prev.top && y < prev.bottom) return { target: "prevLine", box: prev };
  if (next && y > next.top && y <= next.bottom) return { target: "nextLine", box: next };
  return { target: null };
};

/* ---------- The preview of the new layout ---------- */

/** `html`: a copy of the word box itself (its colours, border, verse number, text), drawn again in the preview. */
type WordShape = { id: number; box: Box; html: string; font: string };
/** `wraps`: the line goes on to another row when it is too long for its box. */
type RowShape = { box: Box; words: WordShape[]; wraps: boolean };
/** The strophe as it looks when the drag starts (it doesn't change during it). */
type StropheShape = {
  box: Box;
  rows: RowShape[];
  rtl: boolean;
  /** Space between two words, and from one row of words to the next. */
  gap: number;
  pitch: number;
  /** How far the rows after a wrapped line's first are indented. */
  indent: number;
  /** Room kept at the end of the strophe's first row, for its buttons. */
  buttonGap: number;
  /** The passage's zoom, which the boxes on the page already have and the copies don't. */
  zoom: number;
  hebrewFont: boolean;
};

type Ghost = { id: number; box: Box; html: string; font: string; moving: boolean };
/** `outline`: the strophe's new size, when the drop adds or removes a row. */
type Preview = { veil?: Box; ghosts: Ghost[]; marks: Box[]; outline?: Box };

// The colour that marks words being moved: a light yellow, a paler cousin of
// the selection's #FFC300, as a ring like the selection's.
const MOVING = { ring: "#FFE066", fill: "rgba(255, 224, 102, 0.18)" };
const MOVING_RING = `0 0 0 2px ${MOVING.ring}, 0 4px 10px rgba(0, 0, 0, 0.12)`;

/**
  A copy of a word box as it looks now, for the preview: without its ids
  (so nothing mistakes it for the word), its margin or the selection's glow.
*/
const copyOfWordBox = (word: Element): string => {
  const copy = word.cloneNode(true) as HTMLElement;
  [copy, ...Array.from(copy.querySelectorAll<HTMLElement>("*"))].forEach((el) => {
    ["id", "data-word-id", "data-tour", "data-clicktype"].forEach((a) => el.removeAttribute(a));
  });
  copy.classList.remove("drop-shadow-md", "mx-[3px]", "mx-0");
  // (Plain borders come from the class, so they stay.)
  copy.style.boxShadow = "";
  copy.style.outline = "";
  copy.style.margin = "0";
  copy.style.width = "100%";
  copy.style.height = "100%";
  // Out of its line, the box's contents would sit at the top: centre them.
  copy.style.display = "flex";
  copy.style.alignItems = "center";
  copy.style.justifyContent = "center";
  return copy.outerHTML;
};

const measureStrophe = (row: Element): StropheShape | null => {
  const strophe = row.closest("[data-strophe-block]");
  if (!strophe) return null;
  const lines = shownLines(strophe, languageOf(row)) as HTMLElement[];
  const rows: RowShape[] = lines.map((r) => ({
    box: rectOf(r),
    wraps: r.hasAttribute("data-wraps"),
    words: Array.from(r.querySelectorAll("[data-word-id]")).map((w) => ({
      id: Number(w.getAttribute("data-word-id")),
      box: rectOf(w),
      html: copyOfWordBox(w),
      font: getComputedStyle(w).font,
    })),
  }));
  const rtl = getComputedStyle(row).direction === "rtl";
  // Zooming scales the boxes, but not offsetWidth or the styles.
  const zoom = row.getBoundingClientRect().width / (row as HTMLElement).offsetWidth || 1;
  // The space between two word boxes, and between two rows, as laid out now.
  const words = rows.flatMap((r) => r.words);
  const sameRow = (a: Box, b: Box) => Math.abs(a.top - b.top) < (a.bottom - a.top) / 2;
  const gaps = rows.flatMap((r) =>
    r.words.slice(1).flatMap((w, i) => {
      const before = r.words[i].box;
      return sameRow(before, w.box) ? [rtl ? before.left - w.box.right : w.box.left - before.right] : [];
    })
  );
  const drops = words.slice(1).flatMap((w, i) => (sameRow(words[i].box, w.box) ? [] : [w.box.top - words[i].box.top]));
  const height = words[0] ? words[0].box.bottom - words[0].box.top : 0;
  const styles = lines.map((line) => getComputedStyle(line));
  const inFirst = lines[0]?.querySelector("[data-button-gap]")?.getBoundingClientRect().width;
  return {
    box: rectOf(strophe),
    rows,
    rtl,
    gap: gaps.length ? Math.max(0, Math.min(...gaps)) : 6 * zoom,
    // Rows in parallel may be further apart, beside longer ones in the other language.
    pitch: Math.min(height + 10 * zoom, ...drops),
    indent: Math.max(0, ...styles.map((css) => parseFloat(css.paddingInlineStart) || 0)) * zoom,
    buttonGap: inFirst ?? 0,
    zoom,
    hebrewFont: !!row.closest(".hbFont"),
  };
};

/** Outlines of the lines a drop would make, over the lines it changes. */
const previewOf = (shape: StropheShape, sel: MovableSelection, target: LineDropTarget | null, selected: number[]): Preview => {
  const all = new Map(shape.rows.flatMap((r) => r.words.map((w) => [w.id, w] as const)));
  if (!target) {
    // No drop here: just show what's being dragged.
    return { ghosts: [], marks: selected.map((id) => all.get(id)?.box).filter((b): b is Box => !!b) };
  }
  const after = linesAfterMove(shape.rows.map((r) => r.words.map((w) => w.id)), sel, target);
  if (!after) return { ghosts: [], marks: [] };
  const moving = new Set(movedWordIds(sel, target));
  const { rows, rtl, gap, pitch, indent, buttonGap } = shape;
  const firstTop = (r: RowShape) => r.words[0]?.box.top ?? r.box.top;
  const lastTop = (r: RowShape) => r.words.at(-1)?.box.top ?? r.box.top;
  const starts = rows.map((r) => r.words[0]?.box).filter((b): b is Box => !!b);
  // Distances from the side reading starts.
  const origin = rtl ? Math.max(...starts.map((b) => b.right)) : Math.min(...starts.map((b) => b.left));
  const wraps = rows.slice(after.from, after.to + 1).some((r) => r.wraps);
  const room = Math.max(...rows.map((r) => (rtl ? origin - r.box.left : r.box.right - origin)));
  const ghosts: Ghost[] = [];
  const top = firstTop(rows[after.from]);
  const flow = flowLines(
    after.lines.map((line) => line.map((id) => all.get(id)!.box).map((b) => b.right - b.left)),
    { gap, indent, room: wraps ? room : Infinity, firstRoom: wraps && after.from === 0 ? room - buttonGap : undefined }
  );
  after.lines.forEach((line, i) =>
    line.forEach((id, j) => {
      const w = all.get(id)!;
      const { row, start } = flow.lines[i][j];
      const width = w.box.right - w.box.left;
      const left = rtl ? origin - start - width : origin + start;
      const y = top + row * pitch;
      ghosts.push({
        id,
        box: { left, right: left + width, top: y, bottom: y + (w.box.bottom - w.box.top) },
        html: w.html,
        font: w.font,
        moving: moving.has(id),
      });
    })
  );
  // When the drop adds or removes a row, every later line of the strophe moves
  // down or up by as much.
  const shift = flow.rows * pitch - (lastTop(rows[after.to]) + pitch - top);
  const moves = Math.abs(shift) > 1;
  const later = moves ? rows.slice(after.to + 1) : [];
  later.forEach((r) =>
    r.words.forEach((w) =>
      ghosts.push({
        id: w.id,
        box: { ...w.box, top: w.box.top + shift, bottom: w.box.bottom + shift },
        html: w.html,
        font: w.font,
        moving: false,
      })
    )
  );
  // Around the words only: the strophe's buttons beside them stay in sight.
  const covered = [...rows.slice(after.from, after.to + 1), ...later].flatMap((r) => r.words);
  const boxes = [...covered, ...ghosts].map((w) => w.box);
  const veil: Box = {
    top: Math.min(...boxes.map((b) => b.top)) - 2,
    bottom: Math.max(...boxes.map((b) => b.bottom)) + 2,
    left: Math.min(...boxes.map((b) => b.left)) - 6,
    right: Math.max(...boxes.map((b) => b.right)) + 6,
  };
  const outline = moves ? { ...shape.box, bottom: shape.box.bottom + shift } : undefined;
  return { veil, ghosts, marks: [], outline };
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
  const [drag, setDrag] = useState<{ x: number; y: number; drop: Drop; label: string; preview: Preview; hebrewFont: boolean; zoom: number } | null>(null);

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
      let drop: Drop = { target: null };
      let shape: StropheShape | null = null;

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
          shape = measureStrophe(row);
          html.classList.add("sela-line-dragging");
        }
        drop = findDrop(row, sel, m.clientX, m.clientY);
        if (drop.target && !canDropOn(sel, drop.target)) drop = { target: null };
        html.classList.toggle("sela-line-nodrop", !drop.target);
        const preview = shape ? previewOf(shape, sel, drop.target, latest.current.selectedWordIds) : { ghosts: [], marks: [] };
        setDrag({ x: m.clientX, y: m.clientY, drop, label: dropLabel(sel, drop.target), preview, hebrewFont: !!shape?.hebrewFont, zoom: shape?.zoom ?? 1 });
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
        <div className="pointer-events-none fixed inset-0 z-[9998]" data-line-drag={drag.drop.target ?? "none"}>
          {drag.preview.veil && (
            <div
              aria-hidden="true"
              className="absolute rounded bg-white/90"
              style={{
                left: drag.preview.veil.left,
                top: drag.preview.veil.top,
                width: drag.preview.veil.right - drag.preview.veil.left,
                height: drag.preview.veil.bottom - drag.preview.veil.top,
              }}
            />
          )}
          {drag.preview.outline && (
            <div
              aria-hidden="true"
              data-strophe-outline
              className="absolute rounded"
              style={{
                left: drag.preview.outline.left,
                top: drag.preview.outline.top,
                width: drag.preview.outline.right - drag.preview.outline.left,
                height: drag.preview.outline.bottom - drag.preview.outline.top,
                border: "1.5px solid #AEB7C0",
                boxShadow: "0px 1px 3px rgba(0, 0, 0, 0.12)",
              }}
            />
          )}
          {drag.preview.marks.map((b, i) => (
            <div
              key={`mark-${i}`}
              aria-hidden="true"
              className="absolute rounded"
              style={{
                left: b.left - 2,
                top: b.top - 2,
                width: b.right - b.left + 4,
                height: b.bottom - b.top + 4,
                boxShadow: `0 0 0 2px ${MOVING.ring}`,
                background: MOVING.fill,
              }}
            />
          ))}
          {drag.preview.ghosts.map((g) => (
            <div
              key={g.id}
              aria-hidden="true"
              data-ghost-moving={g.moving ? "true" : "false"}
              className={`absolute overflow-visible rounded ${drag.hebrewFont ? "hbFont" : ""}`}
              style={{
                left: g.box.left,
                top: g.box.top,
                width: g.box.right - g.box.left,
                height: g.box.bottom - g.box.top,
                font: g.font,
                boxShadow: g.moving ? MOVING_RING : undefined,
              }}
            >
              <div
                style={{
                  width: (g.box.right - g.box.left) / drag.zoom,
                  height: (g.box.bottom - g.box.top) / drag.zoom,
                  transform: `scale(${drag.zoom})`,
                  transformOrigin: "0 0",
                  // The layer itself reads left to right, which the corner above goes by.
                  ...(drag.hebrewFont && { position: "absolute", left: 0, top: 0 }),
                }}
                // A copy of the word box, from the page.
                dangerouslySetInnerHTML={{ __html: g.html }}
              />
            </div>
          ))}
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
