import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  Box,
  GAP_EDITS,
  GAP_EDIT_LABELS,
  GapEdit,
  GapEditKind,
  GapKind,
  sideGapAt,
  stackedGapAt,
} from "@/lib/structureGaps";
import { StructureIcon, type StructureAction, type StructureLevel } from "../Toolbar/ToolbarIcons";
import { ToolTip } from "../Toolbar/ToolbarButton";

/*
  Desktop structure editing from the gaps (see lib/structureGaps).

  Hovering the empty space between two lines, words, strophes or stanzas draws
  a dashed divider there with the edits that gap offers, as small buttons by
  the pointer. Nothing is added to the passage's own layout: the gap is found
  from the rendered boxes, and the divider and buttons are drawn in a layer
  over the page. So every view (Hebrew, English, parallel, zoomed) stays as it
  is, and the toolbar's structure buttons keep working as before.

  Only with a mouse or trackpad (hover). Touch screens keep the toolbar.
*/

type Found = {
  kind: GapKind;
  wordId: number;
  /** The divider: a horizontal or vertical line, in viewport px. */
  rule: { x1: number; y1: number; x2: number; y2: number };
  /** Where the buttons go, in viewport px (their centre). */
  at: { x: number; y: number };
  /** Right to left (Hebrew): stanza arrows point the other way. */
  rtl: boolean;
};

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
export const shownLines = (strophe: Element, language: string | null): Element[] =>
  Array.from(strophe.querySelectorAll("[data-strophe-line]")).filter((line) => visible(line) && languageOf(line) === language);
/** In parallel, the language something on the page is in; otherwise null. */
export const languageOf = (el: Element): string | null =>
  el.closest("[data-language]")?.getAttribute("data-language") ?? null;
/** In parallel, the language whose column `x` is in. */
const languageAt = (strophe: Element, x: number): string | null =>
  languageOf(
    Array.from(strophe.querySelectorAll("[data-language]")).find((cell) => {
      const r = cell.getBoundingClientRect();
      return x >= r.left && x <= r.right;
    }) ?? strophe
  );
const firstWordIdIn = (el: Element): number | null => {
  const id = el.querySelector("[data-word-id]")?.getAttribute("data-word-id");
  return id == null ? null : Number(id);
};

// Word boxes sit 8px apart; reach only a little into them, so clicking a word
// near its edge still selects it.
const WORD_REACH = 2;
// Stanzas side by side share a border, so their gap is only what this reaches.
const STANZA_REACH = 6;

/** The gap under the pointer, if any, inside the passage. */
const findGapIn = (target: Element, x: number, y: number): Omit<Found, "rtl"> | null => {
  const column = target.closest('[id^="selaPassage_"]');
  if (!column) return null;
  const p = { x, y };

  const strophe = target.closest("[data-strophe-block]");
  if (strophe) {
    const rows = shownLines(strophe, languageAt(strophe, x));
    const boxes = rows.map(rectOf);
    // Between two lines.
    const i = stackedGapAt(boxes, p);
    if (i !== null) {
      const start = Number(rows[i].getAttribute("data-line-start"));
      const a = boxes[i - 1];
      const b = boxes[i];
      const mid = (a.bottom + b.top) / 2;
      const left = Math.min(a.left, b.left);
      const right = Math.max(a.right, b.right);
      return { kind: "line", wordId: start, rule: { x1: left, y1: mid, x2: right, y2: mid }, at: { x, y: mid } };
    }
    // Between two words of a line.
    const row = rows.find((r, k) => p.y >= boxes[k].top && p.y <= boxes[k].bottom);
    if (row) {
      const words = Array.from(row.querySelectorAll("[data-word-id]")).filter(visible);
      const wordBoxes = words.map(rectOf);
      const j = sideGapAt(wordBoxes, p, WORD_REACH);
      if (j !== null) {
        const a = wordBoxes[j - 1];
        const b = wordBoxes[j];
        const mid = b.left >= a.right - 1 ? (a.right + b.left) / 2 : (b.right + a.left) / 2;
        const top = Math.min(a.top, b.top);
        const bottom = Math.max(a.bottom, b.bottom);
        return {
          kind: "word",
          wordId: Number(words[j].getAttribute("data-word-id")),
          rule: { x1: mid, y1: top, x2: mid, y2: bottom },
          // On the gap itself, halfway up the line: reaching it never
          // crosses into the gap between lines.
          at: { x: mid, y: (top + bottom) / 2 },
        };
      }
    }
  }

  const stanza = target.closest("[data-stanza-block]");
  if (stanza) {
    // Between two strophes of the stanza.
    const strophes = Array.from(stanza.querySelectorAll("[data-strophe-block]")).filter(visible);
    const boxes = strophes.map(rectOf);
    const i = stackedGapAt(boxes, p);
    const wordId = i === null ? null : firstWordIdIn(strophes[i]);
    if (i !== null && wordId !== null) {
      const a = boxes[i - 1];
      const b = boxes[i];
      const mid = (a.bottom + b.top) / 2;
      return {
        kind: "strophe",
        wordId,
        rule: { x1: Math.min(a.left, b.left), y1: mid, x2: Math.max(a.right, b.right), y2: mid },
        at: { x, y: mid },
      };
    }
  }

  // Between two stanzas: side by side (often sharing a border), or stacked.
  const stanzas = Array.from(column.querySelectorAll("[data-stanza-block]")).filter(visible);
  const boxes = stanzas.map(rectOf);
  const side = sideGapAt(boxes, p, STANZA_REACH);
  const i = side ?? stackedGapAt(boxes, p, STANZA_REACH);
  if (i === null) return null;
  const wordId = firstWordIdIn(stanzas[i]);
  if (wordId === null) return null;
  const a = boxes[i - 1];
  const b = boxes[i];
  if (side !== null) {
    const mid = b.left >= a.right - 1 ? (a.right + b.left) / 2 : (b.right + a.left) / 2;
    const top = Math.max(a.top, b.top);
    const bottom = Math.min(a.bottom, b.bottom);
    return { kind: "stanza", wordId, rule: { x1: mid, y1: top, x2: mid, y2: bottom }, at: { x: mid, y } };
  }
  const mid = (a.bottom + b.top) / 2;
  return {
    kind: "stanza",
    wordId,
    rule: { x1: Math.min(a.left, b.left), y1: mid, x2: Math.max(a.right, b.right), y2: mid },
    at: { x, y: mid },
  };
};

/** The gap under the pointer, if any, and which way its text reads. */
export const findGap = (target: Element, x: number, y: number): Found | null => {
  const found = findGapIn(target, x, y);
  if (!found) return null;
  return { ...found, rtl: getComputedStyle(target).direction === "rtl" };
};

/* Each edit's button shows the toolbar's icon for the same change. */
const ICON: Record<GapEditKind, { level: StructureLevel; action: StructureAction }> = {
  splitLine: { level: "line", action: "new" },
  joinLines: { level: "line", action: "prev" },
  newStrophe: { level: "strophe", action: "new" },
  joinStrophes: { level: "strophe", action: "prev" },
  newStanza: { level: "stanza", action: "new" },
  stropheToStanza: { level: "stanza", action: "new" },
  joinStanzas: { level: "stanza", action: "prev" },
};
/*
  A small, quiet menu: the app's light grey and stroke colours, so it reads as
  part of the page rather than a call to action. The buttons use the
  toolbar's icons, smaller.
*/
/*
  First a small, plain handle (three dots) in the gap; resting on it grows it
  into the menu of buttons. Between words the handle stands upright and
  narrow, on the gap halfway up the line; elsewhere it lies flat and low.
*/
const HANDLE =
  "flex cursor-pointer items-center justify-center gap-[3px] rounded-full border border-stroke/70 bg-gray-2/60 backdrop-blur-[1px] shadow-card hover:bg-gray-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-bodydark";
const HANDLE_FLAT = "h-3 w-6 flex-row";
const HANDLE_UPRIGHT = "h-6 w-3 flex-col";
const DOT = "block h-[3px] w-[3px] rounded-full bg-bodydark2";
// See-through, so the words under it still show.
const MENU = "flex rounded border border-stroke/70 bg-gray-2/60 p-0.5 shadow-card backdrop-blur-[1px]";
// Room to spare around the handle, so it's easy to land on (between words,
// only a little sideways, to leave the words themselves clickable).
const HANDLE_HIT = "p-1.5";
const HANDLE_HIT_WORD = "px-0.5 py-1.5";
const BUTTON_SIZE = 28;
const ICON_BUTTON =
  "group relative flex h-7 w-7 items-center justify-center rounded text-body hover:bg-gray hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-bodydark";
const ICON_SIZE = "1.15em";
const RULE_COLOR = "#AEB7C0"; // bodydark
const KEYFRAMES =
  "@keyframes sela-gap-grow { from { opacity: 0; transform: scale(0.4); } to { opacity: 1; transform: scale(1); } }" +
  "@keyframes sela-gap-shrink { from { opacity: 1; transform: scale(1); } to { opacity: 0; transform: scale(0.4); } }";
// Growing and shrinking: slow at both ends.
const ANIMATION_MS = 320;
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
// Between words the menu sits above the line, so its tooltips open above it
// too, clear of the words being split.
const TIPS_ABOVE =
  "[&_[data-tooltip]]:top-auto [&_[data-tooltip]]:bottom-full [&_[data-tooltip]]:mt-0 [&_[data-tooltip]]:mb-3 [&_[data-tooltip]>span:first-child]:top-auto [&_[data-tooltip]>span:first-child]:bottom-[-3px]";

// Buttons stay this far inside the window's edges.
const EDGE = 8;
// Space between the pointer and the menu beside it, in px.
const POINTER_GAP = 14;
// How long the pointer rests in a gap before its buttons show, in ms.
export const SHOW_DELAY = 450;
/**
  Whether an event comes from a finger. Hover (a mouse, trackpad or pen) is
  told from touch per event, not from what the device says it has: touch
  laptops, 2-in-1s and tablets with a keyboard and trackpad often report only
  touch (no hover) while a mouse is moving, which would switch these edits
  off. A finger never shows them; anything that hovers does.
*/
export const isTouch = (e: Event) => (e as PointerEvent).pointerType === "touch";
// How long the buttons stay after the pointer leaves the gap, so there is time
// to reach them, in ms.
const HIDE_DELAY = 400;

export const StructureGapLayer = ({
  containerRef,
  enabled,
  onEdit,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  enabled: boolean;
  onEdit: (edit: GapEdit) => void;
}) => {
  const [found, setFound] = useState<Found | null>(null);
  // The handle grown into the menu.
  // handle -> open (growing) -> closing (shrinking) -> handle
  const [menu, setMenu] = useState<"handle" | "open" | "closing">("handle");
  const closeTimer = useRef<number | undefined>(undefined);
  const openMenu = () => {
    window.clearTimeout(closeTimer.current);
    setMenu("open");
  };
  const closeMenu = () => {
    setMenu((m) => (m === "open" ? "closing" : m));
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(
      () => setMenu((m) => (m === "closing" ? "handle" : m)),
      ANIMATION_MS
    );
  };
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  const overButtons = useRef(false);
  const clearTimer = useRef<number | undefined>(undefined);
  const frame = useRef(0);
  const showTimer = useRef<number | undefined>(undefined);
  const pending = useRef<Found | null>(null);
  const shownRef = useRef(false);
  shownRef.current = found !== null;

  const active = enabled;

  const clearSoon = useCallback(() => {
    window.clearTimeout(clearTimer.current);
    clearTimer.current = window.setTimeout(() => {
      if (!overButtons.current) setFound(null);
    }, HIDE_DELAY);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !active) {
      setFound(null);
      return;
    }
    const onMove = (e: PointerEvent) => {
      // A finger on the screen (scrolling, tapping): no gap edits.
      if (isTouch(e)) {
        pending.current = null;
        window.clearTimeout(showTimer.current);
        showTimer.current = undefined;
        return;
      }
      // The menu is drawn outside the passage, so a move here means the
      // pointer isn't on it (whatever an unmatched enter/leave left behind).
      overButtons.current = false;
      // Not while dragging a selection box or pressing a button.
      if (e.buttons !== 0) {
        setFound(null);
        return;
      }
      const target = e.target as Element | null;
      const { clientX, clientY } = e;
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        if (!target) return;
        const next = findGap(target, clientX, clientY);
        if (next) {
          window.clearTimeout(clearTimer.current);
          if (shownRef.current) {
            // Same gap: the menu stays where it opened, so the pointer can
            // reach it.
            setFound((prev) => (prev && prev.kind === next.kind && prev.wordId === next.wordId ? prev : next));
          } else {
            // Shown after a short pause, so moving across the passage doesn't
            // flash buttons under the pointer.
            pending.current = next;
            if (showTimer.current === undefined) {
              showTimer.current = window.setTimeout(() => {
                showTimer.current = undefined;
                if (pending.current) setFound(pending.current);
              }, SHOW_DELAY);
            }
          }
        } else {
          pending.current = null;
          window.clearTimeout(showTimer.current);
          showTimer.current = undefined;
          clearSoon();
        }
      });
    };
    // Off the passage (onto the footer, the toolbar, out of the window): a gap
    // still waiting out its pause is dropped too, so it doesn't appear later
    // under a pointer that has gone elsewhere.
    const onLeave = () => {
      pending.current = null;
      window.clearTimeout(showTimer.current);
      showTimer.current = undefined;
      clearSoon();
    };
    // A tap puts away buttons a mouse left showing.
    const onDown = (e: PointerEvent) => {
      if (isTouch(e) && !overButtons.current) onLeave();
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("mouseleave", onLeave);
      cancelAnimationFrame(frame.current);
      window.clearTimeout(clearTimer.current);
      window.clearTimeout(showTimer.current);
      showTimer.current = undefined;
    };
  }, [containerRef, active, clearSoon]);

  // Scrolling moves the passage under a fixed divider: drop it.
  useEffect(() => {
    if (!found) return;
    const drop = () => {
      overButtons.current = false;
      setFound(null);
    };
    window.addEventListener("scroll", drop, true);
    window.addEventListener("resize", drop);
    return () => {
      window.removeEventListener("scroll", drop, true);
      window.removeEventListener("resize", drop);
    };
  }, [found]);

  // No menu on screen: the pointer can't be on it. (A menu removed under the
  // pointer never gets its mouseleave.)
  useEffect(() => {
    if (!found || !active) overButtons.current = false;
  }, [found, active]);

  // A new gap starts as a handle again.
  useEffect(() => {
    window.clearTimeout(closeTimer.current);
    setMenu("handle");
  }, [found?.kind, found?.wordId]);

  if (!active || !found || typeof document === "undefined") return null;

  const { rule, kind } = found;
  const horizontal = rule.y1 === rule.y2;
  const edits = GAP_EDITS[kind];
  // Half the opened menu's width, to keep it inside the window.
  const half = (edits.length * BUTTON_SIZE + 6) / 2;
  // Beside the pointer, not under it (between words it sits on the gap).
  const beside = kind === "word" ? 0 : 12 + POINTER_GAP;
  const left = Math.min(Math.max(found.at.x + beside, EDGE + half), window.innerWidth - EDGE - half);

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[9998]" data-structure-gap={kind}>
      <style>{KEYFRAMES}</style>
      <div
        aria-hidden="true"
        className="absolute"
        style={
          horizontal
            ? { left: rule.x1, top: rule.y1 - 1, width: rule.x2 - rule.x1, borderTop: `2px dashed ${RULE_COLOR}` }
            : { left: rule.x1 - 1, top: rule.y1, height: rule.y2 - rule.y1, borderLeft: `2px ${kind === "word" ? "solid" : "dashed"} ${RULE_COLOR}` }
        }
      />
      <div
        role="group"
        aria-label="Structure"
        data-gap-open={menu === "open" ? "true" : "false"}
        className={`pointer-events-auto absolute ${kind === "word" ? `${HANDLE_HIT_WORD} ${TIPS_ABOVE}` : HANDLE_HIT}`}
        style={{ left, top: found.at.y, transform: "translate(-50%, -50%)" }}
        onMouseEnter={() => {
          overButtons.current = true;
          window.clearTimeout(clearTimer.current);
          // Between words the handle stays a handle until it's clicked (the
          // pointer often rests there on its way to a word).
          if (kind !== "word") openMenu();
          else if (menu === "closing") openMenu();
        }}
        onMouseLeave={() => {
          overButtons.current = false;
          closeMenu();
          clearSoon();
        }}
        // Keep the passage's drag-to-select from starting under the buttons.
        onMouseDown={(e) => e.stopPropagation()}
      >
        {menu !== "handle" ? (
          <div
            className={MENU}
            style={{
              animation: `${menu === "open" ? "sela-gap-grow" : "sela-gap-shrink"} ${ANIMATION_MS}ms ${EASE} both`,
              transformOrigin: "center",
            }}
          >
            {edits.map((edit) => (
              <button
                key={edit}
                type="button"
                data-gap-edit={edit}
                aria-label={GAP_EDIT_LABELS[edit]}
                className={ICON_BUTTON}
                onClick={() => {
                  overButtons.current = false;
                  setFound(null);
                  onEdit({ kind: edit, wordId: found.wordId });
                }}
              >
                <StructureIcon level={ICON[edit].level} action={ICON[edit].action} rtl={found.rtl} size={ICON_SIZE} />
                <ToolTip text={GAP_EDIT_LABELS[edit]} />
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            data-gap-handle
            aria-label={kind === "word" ? "Line options" : "Structure options"}
            aria-expanded={false}
            className={`${HANDLE} ${kind === "word" ? HANDLE_UPRIGHT : HANDLE_FLAT}`}
            // Keyboard focus opens it too. (Between words, the focus a mouse
            // click gives is left to onClick.)
            onFocus={(e) => {
              if (kind !== "word" || e.currentTarget.matches(":focus-visible")) openMenu();
            }}
            onClick={openMenu}
          >
            <span className={DOT} />
            <span className={DOT} />
            <span className={DOT} />
          </button>
        )}
      </div>
    </div>,
    document.body
  );
};
