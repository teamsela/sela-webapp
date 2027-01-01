import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { PassageProps } from "@/lib/data";
import {
  Block,
  BlockTarget,
  Box,
  canMoveBlock,
  lineDropAt,
  LineDropTarget,
  LineEdit,
  lineMoveEdits,
  movableSelection,
  MovableSelection,
  movedBlock,
  movedWordIds,
  Span,
  stropheBlock,
  wordBlock,
} from "@/lib/structureGaps";

/*
  Dragging selected words or strophes to another place in the structure (desktop).
  It looks like reordering layers: a copy of them follows the pointer, and a yellow
  line shows where they will land.

  Words, or whole lines:
    between two lines                   on a line of their own
    at the start of the line below,
    or the end of the one above         join that line
    just inside the strophe below
    or above                            join that strophe, on a line of their own
    between two strophes                start a new strophe

  Strophes:
    onto the strophe beside them        become one strophe with it
    at the near end of the stanza
    after or before                     join that stanza, as strophes of their own
    between two stanzas                 start a new stanza

  Nothing else moves until the drop. What will move stays where it is, see-through,
  and the selection keeps its yellow ring. The order of the text never changes, so
  dragging the middle of something carries along what is beside it, which only
  fades. Anywhere else
  there is no line, and letting go changes nothing; so does Escape.

  A drag starts only on words already selected, or on the select button of a strophe
  already selected, so dragging anywhere else still draws the selection box, and a click without a drag still does what it did.
*/

/** What a drop does: line edits within the strophe, or a move between strophes or stanzas. */
export type StructureDrop =
  | { edits: LineEdit[] }
  | { block: Block; target: BlockTarget; joinLine: boolean };

type Found = {
  drop: StructureDrop;
  /** What moves, by word id. */
  moves: Span;
  /** The yellow line (viewport px). */
  mark: Box;
  label: string;
};
/** `outside`: not over anything it could belong to, which the cursor says. */
type Search = { found: Found | null; outside: boolean };

const LINE_LABELS: Record<LineDropTarget, string> = {
  prevLine: "Join the line above",
  nextLine: "Join the line below",
  ownLine: "On a line of their own",
};
const BLOCK_LABELS: Record<BlockTarget, string> = {
  nextStrophe: "Join the strophe below",
  prevStrophe: "Join the strophe above",
  newStropheBelow: "New strophe",
  newStropheAbove: "New strophe",
  nextStanza: "Join the next stanza",
  prevStanza: "Join the previous stanza",
  newStanzaBelow: "New stanza",
  newStanzaAbove: "New stanza",
  mergeNext: "Merge with the strophe below",
  mergePrev: "Merge with the strophe above",
};

const YELLOW = "#FFC300";
// Between lines and strophes the line is short, at the side reading starts: enough to show the place.
const MARK_WIDTH = 3;
const MARK_LENGTH = 72;

// Movement (px) before a press on the selection becomes a drag.
const DRAG_THRESHOLD = 5;
// How far into a line the space beside it reaches, as a share of a word's height.
const EDGE_SHARE = 0.3;
// How far the space between two strophes, or two stanzas, reaches into each, in px.
const INTO_OWN = 4;
const INTO_STROPHE = 12;
const INTO_STANZA = 14;
// How far past the first or last stanza a new one can be started.
const PAST_STANZA = 80;
// Near the edge of the scrolling area, a drag scrolls it.
const SCROLL_ZONE = 36;
const SCROLL_STEP = 10;

const rectOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
};
const isRtl = (el: Element) => getComputedStyle(el).direction === "rtl";

// Collapsed words are out of sight but still have a place on the page.
const visible = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && !el.closest("[data-collapsed-words]");
};
/** In parallel, the language something on the page is in; otherwise null. */
const languageOf = (el: Element): string | null =>
  el.closest("[data-language]")?.getAttribute("data-language") ?? null;
/**
  A strophe's lines on show, in one language. In parallel a strophe is one box
  across both, each verse holding its lines in Hebrew and then in English.
*/
const shownLines = (strophe: Element, language: string | null): Element[] =>
  Array.from(strophe.querySelectorAll("[data-strophe-line]")).filter((line) => visible(line) && languageOf(line) === language);
const wordIdOf = (word: Element) => Number(word.getAttribute("data-word-id"));
const wordsOf = (line: Element) => Array.from(line.querySelectorAll("[data-word-id]"));
/** Whether an event comes from a finger: told per event, as touch laptops have a mouse too. */
const isTouch = (e: PointerEvent) => e.pointerType === "touch";

const horizontalMark = (box: Pick<Box, "left" | "right">, y: number, rtl: boolean): Box => {
  const length = Math.min(MARK_LENGTH, box.right - box.left);
  return {
    left: rtl ? box.right - length : box.left,
    right: rtl ? box.right : box.left + length,
    top: y - MARK_WIDTH / 2,
    bottom: y + MARK_WIDTH / 2,
  };
};

/** Dropping words in their own strophe, from the line `row`. */
const findLineDrop = (row: Element, strophe: Element, sel: MovableSelection, x: number, y: number): Search => {
  const rows = shownLines(strophe, languageOf(row));
  const k = rows.indexOf(row);
  const boxes = rows.map(rectOf);
  const left = Math.min(...boxes.map((b) => b.left));
  const right = Math.max(...boxes.map((b) => b.right));
  if (k < 0 || x < left - 24 || x > right + 24) return { found: null, outside: true };

  const own = boxes[k];
  const prev = boxes[k - 1];
  const next = boxes[k + 1];
  const word = rectOf(wordsOf(row)[0]);
  const at = lineDropAt(sel, y, { own, prev, next }, (word.bottom - word.top) * EDGE_SHARE);
  if (!at) return { found: null, outside: y < own.top || y > own.bottom };

  const ids = movedWordIds(sel, at.target);
  const rtl = isRtl(row);
  let mark: Box;
  if (at.target === "ownLine") {
    const beside = at.side === "below" ? next : prev;
    const edge = at.side === "below" ? own.bottom : own.top;
    mark = horizontalMark({ left, right }, beside ? (edge + (at.side === "below" ? beside.top : beside.bottom)) / 2 : edge, rtl);
  } else {
    mark = joinMark(rows[at.target === "nextLine" ? k + 1 : k - 1], at.target === "nextLine", rtl);
  }
  return {
    found: {
      drop: { edits: lineMoveEdits(sel, at.target) },
      moves: { first: ids[0], last: ids[ids.length - 1] },
      mark,
      label: LINE_LABELS[at.target],
    },
    outside: false,
  };
};

/** Just before a line's first word, or after its last. */
const joinMark = (line: Element, atStart: boolean, rtl: boolean): Box => {
  const words = wordsOf(line);
  const word = rectOf(atStart ? words[0] : words[words.length - 1]);
  const left = atStart !== rtl ? word.left - MARK_WIDTH - 2 : word.right + 2;
  return { left, right: left + MARK_WIDTH, top: word.top - 2, bottom: word.bottom + 2 };
};

/** Every strophe and stanza on the page, in order. */
const piecesIn = (container: Element) => ({
  strophes: Array.from(container.querySelectorAll("[data-strophe-block]")),
  stanzas: Array.from(container.querySelectorAll("[data-stanza-block]")),
});

/** Dropping words: in their own strophe, in the one beside it, or between the two. */
const findWordDrop = (
  container: Element, passage: PassageProps, row: Element, block: Block, sel: MovableSelection | null, x: number, y: number
): Search => {
  const nowhere: Search = { found: null, outside: true };
  const { strophes } = piecesIn(container);
  const strophe = row.closest("[data-strophe-block]")!;
  const stanza = strophe.closest("[data-stanza-block]")!;
  const k = strophes.indexOf(strophe);
  const own = rectOf(strophe);
  const rtl = isRtl(row);
  const language = languageOf(row);
  const found = (target: BlockTarget, mark: Box, joinLine = false): Search => ({
    found: { drop: { block, target, joinLine }, moves: movedBlock(block, target), mark, label: joinLine ? LINE_LABELS[target === "nextStrophe" ? "nextLine" : "prevLine"] : BLOCK_LABELS[target] },
    outside: false,
  });
  // Where text starts in a strophe, for the line to start there too.
  const textOf = (el: Element): Pick<Box, "left" | "right"> => {
    const lines = shownLines(el, language).map(rectOf);
    return lines.length ? { left: Math.min(...lines.map((b) => b.left)), right: Math.max(...lines.map((b) => b.right)) } : rectOf(el);
  };

  for (const down of [true, false]) {
    const other = strophes[down ? k + 1 : k - 1];
    const beside = other && other.closest("[data-stanza-block]") === stanza ? rectOf(other) : null;
    // Between the two strophes, or between the last one and the end of its stanza.
    const around = rectOf(stanza);
    const inColumn = x >= around.left && x <= around.right;
    const target = down ? "newStropheBelow" : "newStropheAbove";
    const from = down ? own.bottom - INTO_OWN : own.top + INTO_OWN;
    const to = down ? (beside ? beside.top + INTO_STROPHE : around.bottom + INTO_STROPHE) : beside ? beside.bottom - INTO_STROPHE : own.top - INTO_STROPHE;
    if (inColumn && y >= Math.min(from, to) && y <= Math.max(from, to) && canMoveBlock(passage, block, target)) {
      const middle = beside ? (down ? (own.bottom + beside.top) / 2 : (own.top + beside.bottom) / 2) : down ? own.bottom + 4 : own.top - 4;
      return found(target, horizontalMark(own, middle, rtl));
    }
    if (!other) continue;
    const box = rectOf(other);
    if (x < box.left || x > box.right || y < box.top || y > box.bottom) continue;
    const into = down ? "nextStrophe" : "prevStrophe";
    const lines = shownLines(other, language);
    const line = lines[down ? 0 : lines.length - 1];
    if (!line) return found(into, horizontalMark(textOf(other), down ? box.top + 5 : box.bottom - 5, rtl));
    const lineBox = rectOf(line);
    // Part of the line beside it can join its line. Whole lines stay lines.
    const reaches = sel && (down ? sel.lineIndex === sel.lineCount - 1 : sel.lineIndex === 0) && !(sel.first === sel.lineFirst && sel.last === sel.lineLast);
    const word = rectOf(wordsOf(line)[0]);
    const edge = (word.bottom - word.top) * EDGE_SHARE;
    if (reaches && (down ? y > lineBox.top + edge && y <= lineBox.bottom : y < lineBox.bottom - edge && y >= lineBox.top)) {
      return found(into, joinMark(line, down, rtl), true);
    }
    return found(into, horizontalMark(textOf(other), down ? lineBox.top - 1 : lineBox.bottom + 1, rtl));
  }

  if (y >= own.top && y <= own.bottom && x >= own.left && x <= own.right) {
    // Several lines stay where they are in their own strophe.
    return sel ? findLineDrop(row, strophe, sel, x, y) : { found: null, outside: false };
  }
  return nowhere;
};

/** Dropping strophes: onto the strophe beside them, in the stanza beside theirs, or between the two. `stacked`: stanzas are laid out one under the other. */
const findStropheDrop = (
  container: Element, passage: PassageProps, strophe: Element, block: Block, chosen: Element[], stacked: boolean, x: number, y: number
): Search => {
  const { strophes, stanzas } = piecesIn(container);
  const stanza = strophe.closest("[data-stanza-block]")!;
  const k = stanzas.indexOf(stanza);
  const own = rectOf(stanza);
  const rtl = isRtl(stanza);
  const found = (target: BlockTarget, mark: Box): Search => ({
    found: { drop: { block, target, joinLine: false }, moves: movedBlock(block, target), mark, label: BLOCK_LABELS[target] },
    outside: false,
  });

  // On the strophe right beside them: one strophe with it.
  for (const down of [true, false]) {
    const other = strophes[down ? strophes.indexOf(chosen[chosen.length - 1]) + 1 : strophes.indexOf(chosen[0]) - 1];
    if (!other) continue;
    const box = rectOf(other);
    // The near end of a strophe in another stanza is for joining just the stanza.
    const near = other.closest("[data-stanza-block]") === stanza ? 0 : Math.max(INTO_STROPHE, (box.bottom - box.top) / 3);
    const top = box.top + (down ? near : 0);
    const bottom = box.bottom - (down ? 0 : near);
    if (x < box.left || x > box.right || y < top || y > bottom) continue;
    const lines = shownLines(other, other.querySelector('[data-language="english"]') ? "english" : null);
    const line = lines[down ? 0 : lines.length - 1];
    // Collapsed: beside the whole box.
    const left = rtl ? box.right + 2 : box.left - MARK_WIDTH - 2;
    const mark = line ? joinMark(line, down, isRtl(line)) : { left, right: left + MARK_WIDTH, top: box.top, bottom: box.bottom };
    return found(down ? "mergeNext" : "mergePrev", mark);
  }

  for (const down of [true, false]) {
    const other = stanzas[down ? k + 1 : k - 1];
    const box = other && rectOf(other);
    const target = down ? "newStanzaBelow" : "newStanzaAbove";
    if (canMoveBlock(passage, block, target)) {
      if (stacked) {
        const from = down ? own.bottom - INTO_STANZA : own.top + INTO_STANZA;
        const to = box ? (down ? box.top + INTO_STANZA : box.bottom - INTO_STANZA) : from + (down ? PAST_STANZA : -PAST_STANZA);
        if (x >= own.left && x <= own.right && y >= Math.min(from, to) && y <= Math.max(from, to)) {
          const edge = down ? own.bottom : own.top;
          return found(target, horizontalMark(own, box ? (edge + (down ? box.top : box.bottom)) / 2 : edge + (down ? 5 : -5), rtl));
        }
      } else {
        // The next stanza is to the right, or in Hebrew to the left.
        const right = down !== rtl;
        const edge = right ? own.right : own.left;
        const past = box ? INTO_STANZA : PAST_STANZA;
        const top = Math.min(own.top, box?.top ?? own.top);
        const bottom = Math.max(own.bottom, box?.bottom ?? own.bottom);
        if (y >= top && y <= bottom && x >= edge - (right ? INTO_STANZA : past) && x <= edge + (right ? past : INTO_STANZA)) {
          // The whole height of the stanzas: it divides the page, not just a line of text.
          const middle = box ? (edge + (right ? box.left : box.right)) / 2 : edge + (right ? 5 : -5);
          return found(target, { left: middle - MARK_WIDTH / 2, right: middle + MARK_WIDTH / 2, top, bottom });
        }
      }
    }
    if (!box || x < box.left || x > box.right || y < box.top || y > box.bottom) continue;
    // A collapsed stanza shows none of its strophes: what landed there would vanish.
    const inside = Array.from(other.querySelectorAll("[data-strophe-block]")).filter(visible).map(rectOf);
    if (inside.length === 0) continue;
    const near = inside[down ? 0 : inside.length - 1];
    return found(down ? "nextStanza" : "prevStanza", horizontalMark(near, down ? near.top - 4 : near.bottom + 4, rtl));
  }
  return { found: null, outside: x < own.left || x > own.right || y < own.top || y > own.bottom };
};

/* ---------- What is drawn while dragging ---------- */

/** A copy of something dragged, and where it was when the drag started. */
type Copy = { box: Box; html: string };

/** Without the ids, so nothing mistakes it for the real one. */
const copyOf = (el: Element): HTMLElement => {
  const copy = el.cloneNode(true) as HTMLElement;
  [copy, ...Array.from(copy.querySelectorAll<HTMLElement>("*"))].forEach((part) => {
    ["id", "data-word-id", "data-tour", "data-clicktype", "data-strophe-block", "data-strophe-id", "data-strophe-select", "data-strophe-line"].forEach((a) => part.removeAttribute(a));
  });
  copy.style.margin = "0";
  copy.style.width = "100%";
  copy.style.height = "100%";
  return copy;
};
const copyOfWord = (word: Element): Copy => {
  const copy = copyOf(word);
  copy.classList.remove("mx-[3px]", "mx-0", "drop-shadow-md");
  // The selection's ring, which the word itself still shows. Its own border stays.
  copy.style.boxShadow = "";
  copy.style.outline = "";
  // Out of its line, the box's contents would sit at the top: centre them.
  copy.style.display = "flex";
  copy.style.alignItems = "center";
  copy.style.justifyContent = "center";
  return { box: rectOf(word), html: copy.outerHTML };
};
const copyOfStrophe = (strophe: Element): Copy => {
  const copy = copyOf(strophe);
  copy.style.overflow = "hidden";
  // Without the selection's ring, as for words.
  copy.classList.remove("outline", "outline-offset-1", "outline-2", "outline-[#FFC300]", "shadow-md");
  // Its buttons would sit right under the pointer. Hidden, they still keep their room.
  const buttons = copy.querySelector<HTMLElement>("[data-pinned-buttons]");
  if (buttons) buttons.style.visibility = "hidden";
  // In parallel its columns are the passage's grid's, which the copy is not in.
  const [hebrew, english] = ["hebrew", "english"].map((language) => strophe.querySelector<HTMLElement>(`[data-language="${language}"]`));
  if (hebrew && english) {
    const zoom = zoomOf(strophe);
    const gap = (rectOf(english).left - rectOf(hebrew).right) / zoom;
    copy.style.gridTemplateColumns = `${hebrew.offsetWidth}px ${english.offsetWidth}px`;
    copy.style.columnGap = `${gap}px`;
  }
  return { box: rectOf(strophe), html: copy.outerHTML };
};
/** As a clip-path for something that covers the window. */
const withinPane = ({ left, right, top, bottom }: Box) => `polygon(${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px, ${left}px ${bottom}px)`;
/** Zooming scales what getBoundingClientRect reports, but not offsetWidth. */
const zoomOf = (el: Element) => el.getBoundingClientRect().width / (el as HTMLElement).offsetWidth || 1;

type Drag = {
  /** How far the pointer has come. */
  dx: number;
  dy: number;
  found: Found | null;
  copies: Copy[];
  /** What will move, where it is now; `chosen`: part of the selection, not carried along. */
  moving: { box: Box; chosen: boolean }[];
  /** The passage's zoom, which the boxes on the page already have and the copies don't. */
  zoom: number;
  hebrewFont: boolean;
  /** The part of the screen the passage shows in, which the marks on it stay within. */
  pane: Box;
};

type Grabbed = {
  search: (x: number, y: number) => Search;
  copies: () => Copy[];
  moving: (moves: Span) => { box: Box; chosen: boolean }[];
  from: Element;
};

export const StructureDragLayer = ({
  containerRef,
  enabled,
  passage,
  selectedWordIds,
  selectedStropheIds,
  stacked,
  onDrop,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  enabled: boolean;
  passage: PassageProps;
  selectedWordIds: number[];
  selectedStropheIds: number[];
  /** Stanzas are laid out one under the other. */
  stacked: boolean;
  onDrop: (drop: StructureDrop) => void;
}) => {
  const [drag, setDrag] = useState<Drag | null>(null);

  // The latest values, for listeners added once per press.
  const latest = useRef({ passage, selectedWordIds, selectedStropheIds, stacked, onDrop });
  latest.current = { passage, selectedWordIds, selectedStropheIds, stacked, onDrop };
  /** Sets the cursor again for what the pointer is on. */
  const refreshCursor = useRef(() => {});

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !enabled) return;
    const html = document.documentElement;

    /** What a press here would drag, if anything. */
    const grabbedAt = (target: Element | null): Grabbed | null => {
      const { passage, selectedWordIds, selectedStropheIds, stacked } = latest.current;
      const word = target?.closest("[data-word-id]");
      if (word && selectedWordIds.includes(wordIdOf(word))) {
        const row = word.closest("[data-strophe-line]");
        const block = wordBlock(passage, selectedWordIds);
        if (!row || !block) return null;
        const sel = movableSelection(passage, selectedWordIds);
        const strophe = row.closest("[data-strophe-block]")!;
        const within = ({ first, last }: Span) =>
          shownLines(strophe, languageOf(row)).flatMap(wordsOf).filter((w) => wordIdOf(w) >= first && wordIdOf(w) <= last);
        return {
          from: row,
          search: (x, y) => findWordDrop(el, passage, row, block, sel, x, y),
          copies: () => within(block).map(copyOfWord),
          moving: (moves) => within(moves).map((w) => ({ box: rectOf(w), chosen: wordIdOf(w) >= block.first && wordIdOf(w) <= block.last })),
        };
      }
      // A strophe is dragged by its select button. Its words stay free to be selected.
      const strophe = target?.closest("[data-strophe-select]")?.closest("[data-strophe-block]");
      if (!strophe || !selectedStropheIds.includes(Number(strophe.getAttribute("data-strophe-block")))) return null;
      const block = stropheBlock(passage, selectedStropheIds);
      if (!block) return null;
      const spans = new Map(
        passage.stanzaProps.flatMap((stanza) => stanza.strophes).map((s) => [s.stropheId, s.lines[0].words[0].wordId] as const)
      );
      const within = ({ first, last }: Span) =>
        piecesIn(el).strophes.filter((s) => {
          const id = spans.get(Number(s.getAttribute("data-strophe-block")));
          return id !== undefined && id >= first && id <= last;
        });
      return {
        from: strophe,
        search: (x, y) => findStropheDrop(el, passage, strophe, block, within(block), stacked, x, y),
        copies: () => within(block).map(copyOfStrophe),
        moving: (moves) => within(moves).map((s) => ({
          box: rectOf(s),
          chosen: selectedStropheIds.includes(Number(s.getAttribute("data-strophe-block"))),
        })),
      };
    };

    // A move cursor over what can be dragged.
    const onHover = (e: MouseEvent) => {
      if (e.buttons !== 0) return;
      hovered = e.target as Element | null;
      refreshCursor.current();
    };
    let hovered: Element | null = null;
    refreshCursor.current = () => {
      html.classList.toggle("sela-line-grab", grabbedAt(hovered) !== null);
    };

    const onDown = (e: MouseEvent) => {
      // The mouse events a finger's tap brings with it: leave them to the page.
      if (lastPointer === "touch") return;
      if (e.button !== 0 || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as Element | null;
      const grabbed = grabbedAt(target);
      if (!grabbed) return;
      const { first, last } = wordBlock(latest.current.passage, latest.current.selectedWordIds) ??
        stropheBlock(latest.current.passage, latest.current.selectedStropheIds)!;

      // A press on the selection: not the start of a selection box.
      e.stopPropagation();
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      let x = startX;
      let y = startY;
      let dragging = false;
      let found: Found | null = null;
      let copies: Copy[] = [];
      let scrolling = 0;

      const update = () => {
        const search = grabbed.search(x, y);
        found = search.found;
        html.classList.toggle("sela-line-nodrop", search.outside);
        setDrag({
          dx: x - startX,
          dy: y - startY,
          found,
          copies,
          moving: grabbed.moving(found?.moves ?? { first, last }),
          zoom: zoomOf(grabbed.from),
          hebrewFont: !!grabbed.from.closest(".hbFont"),
          pane: rectOf(el.closest("main") ?? html),
        });
      };
      // The place to drop may be off the screen.
      const scroll = () => {
        scrolling = requestAnimationFrame(scroll);
        const pane = el.closest("main");
        if (!pane) return;
        const box = rectOf(pane);
        const step = (at: number, from: number, to: number) => (at < from + SCROLL_ZONE ? -SCROLL_STEP : at > to - SCROLL_ZONE ? SCROLL_STEP : 0);
        const { scrollLeft, scrollTop } = pane;
        pane.scrollBy(step(x, box.left, box.right), step(y, box.top, box.bottom));
        if (pane.scrollLeft !== scrollLeft || pane.scrollTop !== scrollTop) update();
      };
      const finish = () => {
        cancelAnimationFrame(scrolling);
        window.removeEventListener("mousemove", onDragMove, true);
        window.removeEventListener("mouseup", onUp, true);
        window.removeEventListener("keydown", onKey, true);
        html.classList.remove("sela-line-dragging", "sela-line-nodrop");
        setDrag(null);
      };
      const onDragMove = (m: MouseEvent) => {
        x = m.clientX;
        y = m.clientY;
        if (!dragging) {
          if (Math.hypot(x - startX, y - startY) < DRAG_THRESHOLD) return;
          dragging = true;
          copies = grabbed.copies();
          html.classList.add("sela-line-dragging");
          scrolling = requestAnimationFrame(scroll);
        }
        update();
      };
      const onUp = (u?: MouseEvent) => {
        // This press is ours: the passage's selection box doesn't see its end
        // either (it would clear the selection).
        u?.stopPropagation();
        const dropped = found;
        const wasDragging = dragging;
        finish();
        if (!wasDragging) {
          // A click: the word's or button's own click handler runs.
          return;
        }
        // The click that follows the drop is not a click on the page.
        const swallow = (c: MouseEvent) => {
          c.stopPropagation();
          c.preventDefault();
        };
        window.addEventListener("click", swallow, { capture: true, once: true });
        window.setTimeout(() => window.removeEventListener("click", swallow, true), 0);
        if (dropped) latest.current.onDrop(dropped.drop);
      };
      const onKey = (k: KeyboardEvent) => {
        if (k.key !== "Escape") return;
        k.preventDefault();
        finish();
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
  }, [containerRef, enabled]);

  // The pointer needn't move after the click that selects.
  useEffect(() => refreshCursor.current(), [selectedWordIds, selectedStropheIds]);

  if (!enabled || typeof document === "undefined") return null;

  return createPortal(
    <>
      <style>{`
        /* Not the grab hands: Windows has none, and the browser's own are drawn unevenly there. */
        html.sela-line-grab [data-word-id]:hover, html.sela-line-grab [data-strophe-select]:hover { cursor: move; }
        html.sela-line-dragging, html.sela-line-dragging * { cursor: move !important; }
        /* Nothing lights up under the pointer: only the yellow line says where it lands. */
        html.sela-line-dragging main * { pointer-events: none !important; }
        html.sela-line-dragging.sela-line-nodrop, html.sela-line-dragging.sela-line-nodrop * { cursor: not-allowed !important; }
      `}</style>
      {drag && (
        <div className="pointer-events-none fixed inset-0 z-[9998]" data-structure-drag={drag.found?.label ?? "none"}>
          <div className="absolute inset-0" style={{ clipPath: withinPane(drag.pane) }}>
          {drag.moving.map(({ box, chosen }, i) => (
            <div
              key={i}
              aria-hidden="true"
              data-moving={chosen ? "chosen" : "carried"}
              className="absolute rounded"
              style={{
                left: box.left,
                top: box.top,
                width: box.right - box.left,
                height: box.bottom - box.top,
                // Makes what is under it look see-through; the selection's ring stays solid.
                background: "rgba(255, 255, 255, 0.6)",
                boxShadow: chosen ? `0 0 0 2px ${YELLOW}` : undefined,
              }}
            />
          ))}
          </div>
          {/* Faint, so that the yellow line stands out. */}
          <div aria-hidden="true" className="absolute left-0 top-0 opacity-30" style={{ transform: `translate(${drag.dx}px, ${drag.dy}px)` }}>
            {drag.copies.map(({ box, html }, i) => (
              <div
                key={i}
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
                // A copy of the box, from the page.
                dangerouslySetInnerHTML={{ __html: html }}
              />
            ))}
          </div>
          <div className="absolute inset-0" style={{ clipPath: withinPane(drag.pane) }}>
          {drag.found && (
            <div
              aria-hidden="true"
              data-drop-line
              className="absolute rounded-full"
              style={{
                left: drag.found.mark.left,
                top: drag.found.mark.top,
                width: drag.found.mark.right - drag.found.mark.left,
                height: drag.found.mark.bottom - drag.found.mark.top,
                backgroundColor: YELLOW,
              }}
            />
          )}
          </div>
          <div role="status" className="sr-only">{drag.found?.label}</div>
        </div>
      )}
    </>,
    document.body
  );
};
