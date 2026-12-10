"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { subscribeTourTick, useTourTick } from "./tourTicker";
import {
  BUBBLE_WIDTH, DONE, EDGE, NOTHING, PAD, RING, Z,
  findTargets, isRendered, measure, outlinePads, plainSelector, reveal, sameMeasure, sameRect,
  type Measured, type Rect,
} from "./tourMeasure";
import { placeBubble } from "./bubblePlacement";
import { IconArrowDown, IconArrowUp, IconCheck, IconChevronDown, IconChevronUp, IconCircle, IconCircleCheckFilled, IconHandFinger, IconX } from "@tabler/icons-react";

/*
  Highlight-and-bubble for a guided tour, in the app's own style.

  With a target: everything but the target is dimmed (a ring with a large
  box-shadow), and a bubble sits below the target, or above it when there is
  no room. Clicks pass through, so the user works the real control.
  Without a target: a dimmed backdrop with the bubble centered.

  The target is looked up by selector and re-measured on the shared tour
  tick (tourTicker: a few times a second, and at once on scroll, resize and
  taps), so the highlight follows scrolling, resizing and layout changes.
  Measuring lives in tourMeasure.ts; where the bubble goes on larger screens
  in bubblePlacement.ts. Each part of a
  selector list ("a, b") lights up its first visible match, and the lit area
  covers all of them, so a control and the panel it opens (a dropdown, a
  popover) can be lit together while the rest of the screen stays dimmed.

  Visibility is measured inside every scrolling panel the target sits in (the
  passage scrolls on its own, not with the page), so only the part the user
  can actually see is lit. When a step begins, a target that is out of view
  is scrolled to the middle of its panel. If the user later scrolls it out of
  view, the ring is dropped and the bubble says which way to scroll, with a
  "Show me" button that brings it back.

  A selector part written "all:<selector>" lights every match instead of the
  first (the same line in the English and Hebrew panes, several lines).

  Toolbar tooltips ([data-tooltip] inside a target) are uncovered while they
  show, on their own (no outline), so the outline hugs the button. While the
  overlay is up, toolbar tooltips open above their buttons, so they never
  land where the bubble sits.

  The bubble gives way to the study screen's side panel (Layer, Structure,
  Motif...): while the panel is open the bubble stays to its left, and for a
  target inside the panel it sits beside the panel, level with the target.

  `target` is what the user acts on; it anchors the bubble. `highlight`
  (default: the target) is what is lit, e.g. the result of the action once a
  step is done. The bubble stays where it was while the highlight moves.

  While the overlay is up, clicks and key presses outside the target, the
  `allow` areas and the bubble are blocked (the bubble nudges instead), so the
  user can't knock the tutorial off course. Scrolling is never blocked, and
  Tab from outside the step jumps to the control the step asks for. On a
  read-only card (`interactive={false}`) the target is only pointed at, not
  clickable, and a lit result is never clickable: once a step is done the
  next move is Continue.

  `tone="result"` draws a slightly heavier ring around what an action did.
  `docked` (phones): the bubble spans the screen, less 12px each side, and
  docks above the bottom bar, or under the header when what it points at is
  in the lower part of the screen (the bottom bar, its menus, a tool panel).
  The bottom bar's selection tools, menus and color panel stay usable on
  every step the user acts in, since on a phone that is where the tools are.
  `touch`: "tap" rather than "click" in the bubble's own words.
*/

export type TourOverlayProps = {
  target?: string;
  title: string;
  body: string;
  /** Several things to do, each ticked off as it is done. */
  checklist?: { label: string; done: boolean }[];
  /** e.g. "Strophes · Task 2 of 30"; omitted on welcome/finish cards. */
  progress?: string;
  done?: boolean;
  /** Extra space between target and bubble (see TourStep.clearance). */
  clearance?: number;
  /** Dim everything but the target (default true). */
  dim?: boolean;
  /** "corner": bubble at the bottom right, clear of the passage; "over": on top of `over` (see TourStep.placement). */
  placement?: "near" | "corner" | "over" | "center";
  /** A green box under the body before the step is done (TourStep.callout). */
  callout?: string;
  /** A green box just under the title (TourStep.lead). */
  lead?: string;
  /** The passage reads right to left (Hebrew): the bubble prefers the left. */
  rtl?: boolean;
  /** Room kept free above the footer (the review button), in px. */
  reserveBottom?: number;
  /** What the bubble must not cover (selector list), besides the target. */
  keepClear?: string;
  /** With placement "over": the element the bubble sits on (selector). */
  over?: string;
  /** Once done, keep the text and checklist instead of the done message (TourStep.keepTextWhenDone). */
  keepTextWhenDone?: boolean;
  /** A click that the tour blocks (outside the step), e.g. to close a color picker. */
  onBlockedClick?: () => void;
  /** What to make glow, briefly, when the tour blocks a click: what to click instead (TourStep.missGlow). */
  missGlow?: string;
  /** Extra places the user may click (selector list); see the note at the top. */
  allow?: string;
  /** Whether the target can be clicked (false on read-only cards). Default true. */
  interactive?: boolean;
  /** What to light (default: the target); see the note at the top. */
  highlight?: string;
  /** "result": a slightly heavier ring, showing what the user's action did. */
  tone?: "target" | "result";
  /** Phones: dock the bubble above the bottom bar or under the header (see the note at the top). */
  docked?: boolean;
  /** Touch screens: "tap" in the bubble's own words. */
  touch?: boolean;
  /** Once done: what changed and what it's for (TourStep.doneText). */
  doneText?: string;
  /** What to do, shown apart from the explanation as the call to action (TourStep.action). */
  action?: string;
  /** Draws the title, text and checklist (e.g. control names as the controls). Default: plain text. */
  formatText?: (text: string) => ReactNode;
  onClose: () => void;
  /** Buttons in the bubble's footer, right-aligned. */
  actions: ReactNode;
};

const NAVIGATION_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " ", "Tab", "Escape"]);
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';
const BLOCKED_EVENTS = ["pointerdown", "mousedown", "click", "dblclick", "contextmenu", "touchstart", "keydown"] as const;

const PHONE_TOOLS = "[data-phone-tools]";
/** The bubble's blue top bar and its shadow (see the bubble). */
const BUBBLE_SHADOW =
  "shadow-[inset_0_6px_0_0_#3C50E0,0_24px_48px_-12px_rgba(15,23,42,0.35),0_4px_12px_rgba(15,23,42,0.12)]";

/** The done message's opening; a step's doneText may start with it (drawn bold). */
const NICE = "Nice, that\u2019s it.";
const DOCK_EDGE = 12;
const DOCK_GAP = 10; // between the bubble and what it points at, on phones

const TourOverlay = ({ target, title, body, checklist, progress, done, clearance = 0, dim = true, placement = "near", over, keepClear, keepTextWhenDone = false, onBlockedClick, missGlow, allow, interactive = true, highlight, tone = "target", docked = false, touch = false, doneText, callout, lead, rtl = false, reserveBottom = 0, action, formatText = (t: string) => t, onClose, actions }: TourOverlayProps) => {
  const [measured, setMeasured] = useState<Measured>(NOTHING);
  const { rect, boxes, tips, offscreen } = measured;
  const pads = outlinePads(boxes);
  // Where the bubble is anchored: the target itself (no tooltips), kept while
  // the highlight moves to the result.
  const [anchor, setAnchor] = useState<Rect | null>(null);
  // What the bubble keeps clear of, piece by piece.
  const [avoid, setAvoid] = useState<Rect[]>([]);
  useTourTick(() => {
    // The target's own pieces too (a word and a button far apart are kept
    // clear of one by one, not as the area between them).
    const next = keepClear ? measure([keepClear, target].filter(Boolean).join(", "), false).boxes : [];
    setAvoid((prev) => (prev.length === next.length && prev.every((r, i) => sameRect(r, next[i])) ? prev : next));
  }, true, [keepClear, target]);
  // "over" steps: where the element the bubble sits on is.
  const [overRect, setOverRect] = useState<Rect | null>(null);
  useTourTick(() => {
    const r = placement === "over" && over ? measure(over, false).rect : null;
    setOverRect((prev) => (sameRect(prev, r) ? prev : r));
  }, true, [placement, over]);
  // Toolbar tooltips open above their buttons while a step shows (see
  // ToolbarButton), so they don't land where this bubble sits.
  useEffect(() => {
    document.documentElement.setAttribute("data-tour-open", "");
    return () => document.documentElement.removeAttribute("data-tour-open");
  }, []);
  // The side panel's left edge, while it is open (the bubble stays left of it).
  const [panelLeft, setPanelLeft] = useState<number | null>(null);
  const [nudge, setNudge] = useState(false);
  // A blocked click on a step with `missGlow`: those elements glow for a moment.
  const [missRects, setMissRects] = useState<DOMRect[] | null>(null);
  const missGlowRef = useRef(missGlow);
  missGlowRef.current = missGlow;
  const onBlockedClickRef = useRef(onBlockedClick);
  onBlockedClickRef.current = onBlockedClick;
  const bubbleRef = useRef<HTMLDivElement>(null);

  // What may be used during this step (the bubble aside): the target on an
  // interactive step, the `allow` areas, and the phone's editing tools.
  const allowedSelector = plainSelector(
    [interactive ? target : undefined, allow, docked && interactive ? PHONE_TOOLS : undefined].filter(Boolean).join(", ")
  );

  // Controls that can't be used during the step show a "not allowed" cursor
  // instead of a hand, so the screen doesn't invite clicks it will refuse
  // (see html[data-tour-blocking] in globals.css). The usable ones are marked
  // data-tour-allowed, refreshed as they appear (menus, pickers, sheets).
  // (Not while a click anywhere is what the step wants: closing a picker.)
  const clickAnywhere = !!onBlockedClick;
  useEffect(() => {
    const root = document.documentElement;
    if (!clickAnywhere) root.setAttribute("data-tour-blocking", "");
    return () => {
      root.removeAttribute("data-tour-blocking");
    };
  }, [clickAnywhere]);
  useEffect(
    () => () => document.querySelectorAll("[data-tour-allowed]").forEach((el) => el.removeAttribute("data-tour-allowed")),
    []
  );
  useTourTick(() => {
    const now = new Set<Element>(allowedSelector ? Array.from(document.querySelectorAll(allowedSelector)) : []);
    document.querySelectorAll("[data-tour-allowed]").forEach((el) => {
      if (!now.has(el)) el.removeAttribute("data-tour-allowed");
    });
    now.forEach((el) => {
      if (!el.hasAttribute("data-tour-allowed")) el.setAttribute("data-tour-allowed", "");
    });
  }, true, [allowedSelector]);

  // Block interaction outside the step (see the note at the top).
  useEffect(() => {
    const allowed = allowedSelector;
    const isAllowed = (node: EventTarget | null) => {
      if (!(node instanceof Node)) return true;
      if (bubbleRef.current?.contains(node)) return true;
      // The tutorial's own controls outside the bubble (the review list).
      if ((node instanceof Element ? node : node.parentElement)?.closest("[data-tour-ui]")) return true;
      if (!allowed) return false;
      return Array.from(document.querySelectorAll(allowed)).some((el) => el.contains(node));
    };
    let nudgeTimer: number | undefined;
    let missTimer: number | undefined;
    // Keyboard users: Tab from outside the step jumps straight to the control
    // the step asks for (then the bubble), instead of walking the whole page.
    const jumpToStep = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return false;
      const focused = document.activeElement;
      if (focused && focused !== document.body && isAllowed(focused)) return false;
      const stepEls = interactive && target ? findTargets(target) : [];
      const into = (el: Element | null | undefined) =>
        el instanceof HTMLElement ? (el.matches(FOCUSABLE) ? el : el.querySelector<HTMLElement>(FOCUSABLE)) : null;
      const next = stepEls.map(into).find(Boolean) ?? into(bubbleRef.current);
      if (!next) return false;
      event.preventDefault();
      next.focus();
      return true;
    };
    const block = (event: Event) => {
      if (event instanceof KeyboardEvent) {
        if (event.type === "keydown" && jumpToStep(event)) return;
        if (NAVIGATION_KEYS.has(event.key) && !(event.target instanceof HTMLElement && event.target.isContentEditable)) return;
        const focused = document.activeElement;
        if (focused && focused !== document.body && isAllowed(focused)) return;
      }
      if (isAllowed(event.target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.type === "pointerdown" || event.type === "touchstart") {
        if (onBlockedClickRef.current) {
          // The click did something the step wants (closing a picker): no nudge.
          onBlockedClickRef.current();
          return;
        }
        setNudge(true);
        window.clearTimeout(nudgeTimer);
        nudgeTimer = window.setTimeout(() => setNudge(false), 700);
        const glow = missGlowRef.current ? findTargets(missGlowRef.current) : [];
        if (glow.length) {
          // Cleared, then set on the next frame, so a second miss restarts the glow.
          setMissRects(null);
          window.clearTimeout(missTimer);
          window.requestAnimationFrame(() => setMissRects(glow.map((el) => el.getBoundingClientRect())));
          missTimer = window.setTimeout(() => setMissRects(null), 1500);
        }
      }
    };
    BLOCKED_EVENTS.forEach((type) => window.addEventListener(type, block, true));
    return () => {
      BLOCKED_EVENTS.forEach((type) => window.removeEventListener(type, block, true));
      window.clearTimeout(nudgeTimer);
      window.clearTimeout(missTimer);
    };
  }, [allowedSelector, interactive, target]);
  // No glow carried into another step.
  useEffect(() => setMissRects(null), [missGlow]);

  const [bubbleHeight, setBubbleHeight] = useState(180);
  // Phones: the bubble's full height (measured while it is full), and whether
  // the user expanded a bubble that had shrunk to one line.
  const [fullHeight, setFullHeight] = useState(180);
  const [expanded, setExpanded] = useState(false);
  // The user's choice to keep the bubble small (one line), on every screen;
  // it stays so on the next steps, and across reloads, until they expand it.
  const [minimized, setMinimizedState] = useState(() => {
    try {
      return window.localStorage.getItem("sela.tour.minimized") === "1";
    } catch {
      return false;
    }
  });
  const setMinimized = (on: boolean) => {
    setMinimizedState(on);
    try {
      window.localStorage.setItem("sela.tour.minimized", on ? "1" : "0");
    } catch {
      // the choice just won't survive a reload
    }
  };
  // Phones: where the header ends and the bottom bar begins. The bar grows
  // when words are selected (the selection bar), and the bubble must move
  // with it so it never covers Select repeats or Done.
  const [chrome, setChrome] = useState({ header: 0, bar: 0 });
  useTourTick(() => {
    const header = Math.round(document.getElementById("selaHeader")?.getBoundingClientRect().bottom ?? 0);
    const bar = Math.round(document.querySelector("[data-bottom-bar]")?.getBoundingClientRect().top ?? window.innerHeight);
    setChrome((prev) => (prev.header === header && prev.bar === bar ? prev : { header, bar }));
  }, docked);
  useEffect(() => setExpanded(false), [title]);

  // Track the side panel (open, closed, resized) for every kind of step.
  useTourTick(() => {
    const panel = document.querySelector('[data-tour="info-pane"]');
    const pr = panel && isRendered(panel) ? panel.getBoundingClientRect() : null;
    const next = pr && pr.left < window.innerWidth ? Math.round(pr.left) : null;
    setPanelLeft((prev) => (prev === next ? prev : next));
  });

  const lit = highlight ?? target;

  // Measured before the browser paints, so a new step's bubble never shows
  // for a frame where the previous step's target was.
  useLayoutEffect(() => {
    if (!lit) {
      setMeasured(NOTHING);
      setAnchor(null);
      return;
    }
    // When a step begins (or its result appears), bring it into view.
    const first = measure(lit);
    if (first.offscreen || first.partlyHidden) reveal(lit);

    const update = () => {
      setMeasured((prev) => {
        const next = measure(lit);
        return sameMeasure(prev, next) ? prev : next;
      });
      const a = target ? measure(target, false).rect : null;
      setAnchor((prev) => (a && !sameRect(prev, a) ? a : prev));
    };
    update();
    const sub = { current: update };
    return subscribeTourTick(sub);
  }, [lit, target]);

  useLayoutEffect(() => {
    if (!bubbleRef.current) return;
    const h = bubbleRef.current.offsetHeight;
    setBubbleHeight((prev) => (prev === h ? prev : h));
    if (bubbleRef.current.dataset.compact !== "true") setFullHeight((prev) => (prev === h ? prev : h));
  }, [title, body, lead, rect, anchor, offscreen, done, checklist, expanded, fullHeight]);

  // The bubble sits by the target (anchor), not by the result, and never on
  // top of the side panel: `rightLimit` is how far right it may reach.
  const place = anchor ?? rect;
  const panelOpen = panelLeft !== null && panelLeft - EDGE - BUBBLE_WIDTH >= EDGE;
  const rightLimit = panelOpen ? panelLeft - EDGE : window.innerWidth - EDGE;
  const targetInPanel = panelOpen && !!place && place.left >= panelLeft;
  let bubbleStyle: React.CSSProperties = {};
  let compact = false;
  // Whether the bubble would shrink if not expanded (offers "Hide" when expanded).
  // What the bubble keeps clear of: the target while the step is to do, the
  // result (lit in green) once it's done.
  const showingResult = tone === "result" && !!rect;
  const avoidBox = showingResult ? rect : place;
  const avoidSelector = showingResult ? lit : target;

  if (docked) {
    const header = chrome.header;
    const bar = chrome.bar || window.innerHeight;
    const litBox = rect ?? place;
    // A phone on its side is wide but short: the bubble takes one side, the
    // one away from what the step points at (the passage's first lines are on
    // the left, the tools panel on the right), from the header down.
    const wide = window.innerWidth > 600;
    if (wide) {
      const width = Math.min(420, window.innerWidth / 2 - DOCK_EDGE * 2);
      // Judged by what is drawn there: an outline around a whole line spans the
      // screen, but its words sit to the left (English) or right (Hebrew).
      const cx = (() => {
        const els = avoidSelector ? findTargets(avoidSelector) : [];
        const words = els.flatMap((el) => Array.from(el.querySelectorAll("[data-word-id]")));
        if (!words.length && els[0]) {
          // No words in it (a title box, a text field): the text starts at
          // its left in English, its right in Hebrew; that's the side to keep free.
          const r = els[0].getBoundingClientRect();
          const textEl = els[0].querySelector("span, textarea, input") ?? els[0];
          const st = window.getComputedStyle(textEl);
          const fromRight = st.textAlign === "right" || (st.direction === "rtl" && st.textAlign !== "left");
          return fromRight ? r.right - 60 : r.left + 60;
        }
        const boxes = (words.length ? words : els).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
        if (!boxes.length) return avoidBox ? avoidBox.left + avoidBox.width / 2 : window.innerWidth / 2;
        return (Math.min(...boxes.map((r) => r.left)) + Math.max(...boxes.map((r) => r.right))) / 2;
      })();
      const onRight = !!avoidBox && cx < window.innerWidth / 2;
      const left = onRight ? window.innerWidth - DOCK_EDGE - width : DOCK_EDGE;
      const top = header + 8;
      bubbleStyle = !place && !lit
        ? { position: "fixed", left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: Math.min(460, window.innerWidth - 24), maxHeight: "80dvh", overflowY: "auto", zIndex: Z + 1 }
        : { position: "fixed", left, top, width, maxHeight: Math.max(160, bar - header - 16), overflowY: "auto", zIndex: Z + 1 };
      if (litBox && !expanded && interactive && !done) {
        const overlapsX = litBox.left < left + width && litBox.left + litBox.width > left;
        const overlapsY = litBox.top < top + fullHeight && litBox.top + litBox.height > top;
        compact = overlapsX && overlapsY;
      }
    } else {
      // Upright: full width, right next to what the step points at: below it
      // when it is in the top half of the screen, above it otherwise, and
      // always between the header and the bottom bar.
      const targetLow = !!avoidBox && avoidBox.top + avoidBox.height / 2 > window.innerHeight * 0.5;
      const common: React.CSSProperties = {
        position: "fixed",
        left: DOCK_EDGE,
        right: DOCK_EDGE,
        overflowY: "auto",
        zIndex: Z + 1,
      };
      const COMPACT_HEIGHT = 64;
      const topFor = (h: number) => {
        if (!avoidBox) return header + 8;
        const raw = targetLow ? avoidBox.top - DOCK_GAP - h : avoidBox.top + avoidBox.height + DOCK_GAP;
        return Math.max(header + 8, Math.min(raw, bar - 8 - h));
      };
      // Lit in pieces far apart (a word, and Select repeats in the bar): the
      // bubble can go in a gap between them, beside both.
      const gapTop = (h: number): number | undefined => {
        if (showingResult || boxes.length < 2) return undefined;
        const sorted = [...boxes].sort((x, y) => x.top - y.top);
        let best: { top: number; room: number } | undefined;
        for (let i = 0; i < sorted.length - 1; i++) {
          const from = Math.max(header + 8, sorted[i].top + sorted[i].height + PAD + DOCK_GAP);
          const to = Math.min(bar - 8, sorted[i + 1].top - PAD - DOCK_GAP);
          if (to - from >= h && (!best || to - from > best.room)) best = { top: from, room: to - from };
        }
        return best?.top;
      };
      if (!place && !lit) {
        bubbleStyle = { ...common, top: "50%", transform: "translateY(-50%)", maxHeight: "70dvh" };
      } else if (gapTop(fullHeight) !== undefined && !minimized) {
        const top = gapTop(fullHeight)!;
        bubbleStyle = { ...common, top, maxHeight: Math.max(120, bar - 8 - top) };
      } else {
        let top = topFor(fullHeight);
        // Shrink to one line when the full bubble can't fit beside what the
        // step points at without covering it, unless expanded. Only on steps
        // where the user must reach it, and not once done (the message about
        // what changed is the point then).
        if (litBox && !expanded && interactive && !done) {
          compact = top < litBox.top + litBox.height && top + fullHeight > litBox.top;
        }
        if (compact || minimized) top = topFor(COMPACT_HEIGHT);
        bubbleStyle = { ...common, top, maxHeight: Math.max(120, bar - 8 - top) };
      }
    }
  } else {
    bubbleStyle = placeBubble({
      place,
      rect,
      anchor,
      offscreen,
      placement,
      over: overRect,
      avoid,
      targetInPanel,
      panelOpen,
      rightLimit,
      bubbleHeight,
      clearance,
      showingResult,
      rtl,
      reserveBottom,
      viewport: { width: window.innerWidth, height: window.innerHeight },
    });
  }

  // The user shrank it: one line on every step until they expand it again.
  if (minimized) compact = true;

  return (
    <>
      {rect && dim && (
        // The dimming, with a hole cut out for each lit piece. Clicks pass
        // through (pointer-events: none); blocking is done by the listener.
        <svg aria-hidden className="pointer-events-none fixed inset-0 h-full w-full" style={{ zIndex: Z }}>
          <defs>
            <mask id="tour-dim-holes">
              <rect x="0" y="0" width="100%" height="100%" fill="white" />
              {boxes.map((box, i) => (
                <rect key={i} x={box.left - pads[i].left} y={box.top - pads[i].top} width={box.width + pads[i].left + pads[i].right} height={box.height + pads[i].top + pads[i].bottom} rx="8" fill="black" />
              ))}
              {tips.map((tip, i) => (
                // A showing tooltip is uncovered exactly, with no outline, so
                // it doesn't light the buttons around it.
                <rect key={`tip${i}`} x={tip.left} y={tip.top} width={tip.width} height={tip.height} rx="4" fill="black" />
              ))}
            </mask>
          </defs>
          <rect x="0" y="0" width="100%" height="100%" fill="rgba(15, 23, 42, 0.45)" mask="url(#tour-dim-holes)" />
        </svg>
      )}
      {rect &&
        boxes.map((box, i) => (
          // An outline round each lit piece: blue for "use this", green once done.
          <div
            key={i}
            aria-hidden
            className="pointer-events-none rounded-lg"
            style={{
              position: "fixed",
              top: box.top - pads[i].top,
              left: box.left - pads[i].left,
              width: box.width + pads[i].left + pads[i].right,
              height: box.height + pads[i].top + pads[i].bottom,
              boxShadow: tone === "result" ? `0 0 0 3px ${DONE}` : `0 0 0 2px ${RING}`,
              zIndex: Z,
            }}
          />
        ))}
      {missRects?.map((r, i) => (
        // What to click instead, after a click the step doesn't want: a blue glow, pulsing twice.
        <div
          key={`miss${i}`}
          aria-hidden
          className="tour-miss-glow pointer-events-none rounded-lg"
          style={{ position: "fixed", top: r.top - PAD, left: r.left - PAD, width: r.width + 2 * PAD, height: r.height + 2 * PAD, zIndex: Z }}
        />
      ))}
      {rect && tone === "result" && boxes[0] && (
        // A tick on the (first) result's outline: this is what the step did.
        <span
          aria-hidden
          className="pointer-events-none flex items-center justify-center rounded-full text-white shadow"
          style={{ position: "fixed", top: boxes[0].top - PAD - 11, left: boxes[0].left + boxes[0].width + PAD - 11, width: 22, height: 22, background: DONE, zIndex: Z }}
        >
          <IconCheck size={14} stroke={3} />
        </span>
      )}
      {rect ? null : offscreen ? (
        // Target scrolled away: dim lightly, but let the wheel reach the page.
        dim && <div aria-hidden className="pointer-events-none fixed inset-0 bg-black/40" style={{ zIndex: Z }} />
      ) : !lit ? (
        // A card with nothing to point at (welcome, explanations).
        <div aria-hidden className="fixed inset-0 bg-black/60" style={{ zIndex: Z }} />
      ) : (
        // The target isn't on screen yet (still rendering, or hidden): dim
        // lightly but never cover the page, so nothing becomes unclickable.
        dim && <div aria-hidden className="pointer-events-none fixed inset-0 bg-black/40" style={{ zIndex: Z }} />
      )}

      <div
        ref={bubbleRef}
        // Clicks in the bubble are tour clicks, not "outside" clicks: popovers
        // such as the ESV box ignore them, so Continue doesn't close them.
        data-tour-ui
        role="dialog"
        aria-label={title}
        style={bubbleStyle}
        data-compact={compact ? "true" : "false"}
        // A thin gray border, a layered shadow and a blue bar along the top
        // (an inset shadow, so it stays put when the bubble scrolls): the
        // bubble stands out even over a white, undimmed workspace.
        className={`rounded-2xl border border-slate-300 bg-white ${compact ? "px-3 py-2" : docked ? "p-4" : "p-5"} text-left text-base text-gray-700 ${BUBBLE_SHADOW} transition-shadow dark:border-strokedark dark:bg-gray-900 dark:text-gray-200 ${nudge ? "ring-4 ring-primary/50" : ""}`}
      >
        {compact ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMinimized(false);
                setExpanded(true);
              }}
              aria-expanded={false}
              className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              {done && <IconCircleCheckFilled size={22} className="shrink-0" style={{ color: DONE }} aria-hidden />}
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-base font-semibold text-black dark:text-white" style={done ? { color: "#0B6E4F" } : undefined}>
                  {done ? "Nice, that\u2019s it" : title}
                </span>
                <span className="flex items-center gap-1 text-sm font-semibold text-primary">
                  Show the full step
                  <IconChevronDown size={14} stroke={2.4} aria-hidden />
                </span>
              </span>
            </button>
            <div className="flex shrink-0 items-center gap-2 [&>button:not(:last-child)]:hidden">{actions}</div>
          </div>
        ) : (
        <>
        <button
          type="button"
          onClick={() => setMinimized(true)}
          aria-label="Shrink the step to one line"
          title="Shrink"
          className="absolute right-12 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary transition hover:bg-primary hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <IconChevronUp size={16} stroke={2.4} />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close tour"
          className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary transition hover:bg-primary hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <IconX size={16} stroke={2} />
        </button>

        {progress && (
          <p className="pr-16 text-[13px] font-semibold uppercase tracking-wide text-body dark:text-bodydark">{progress}</p>
        )}
        <h3 className="mt-1 flex items-center gap-2 pr-16 text-xl font-semibold leading-snug text-black dark:text-white">
          {done && <IconCircleCheckFilled size={22} className="shrink-0" style={{ color: DONE }} aria-hidden />}
          <span>{formatText(title)}</span>
        </h3>
        {lead && (
          <div className="mt-3 rounded-xl px-3 py-2.5 font-semibold leading-relaxed" style={{ background: "#E7F6EF", color: "#0B6E4F" }}>
            {formatText(lead)}
          </div>
        )}
        {/* A line break in the text starts a new line. */}
        {body && <p className="mt-2 whitespace-pre-line leading-[1.65]">{formatText(body)}</p>}
        {action && !done ? (
          <div className="mt-3 flex items-start gap-2.5 rounded-xl bg-primary/10 px-3 py-2.5 font-semibold leading-relaxed text-primary">
            <IconHandFinger size={22} stroke={2} className="mt-0.5 shrink-0" aria-hidden />
            <p>
              <span className="sr-only">Your turn: </span>
              {formatText(action)}
            </p>
          </div>
        ) : null}

        {offscreen && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-primary/10 px-3 py-2 text-primary" role="status">
            <span className="flex items-center gap-1.5">
              {offscreen === "above" ? <IconArrowUp size={16} stroke={2.2} aria-hidden /> : <IconArrowDown size={16} stroke={2.2} aria-hidden />}
              {offscreen === "above" ? "It\u2019s further up. Scroll up to find it." : offscreen === "below" ? "It\u2019s further down. Scroll down to find it." : "It\u2019s out of view."}
            </span>
            <button
              type="button"
              onClick={() => reveal(lit)}
              className="whitespace-nowrap rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-white hover:bg-opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Show me
            </button>
          </div>
        )}

        {/* Every task has a checklist; once done, all of it shows ticked. */}
        {checklist && (
          <ul className="mt-3 space-y-1.5">
            {checklist.map((item) => (
              <li key={item.label} className="flex items-center gap-2">
                {item.done ? (
                  <IconCircleCheckFilled size={20} className="shrink-0" style={{ color: DONE }} aria-hidden />
                ) : (
                  <IconCircle size={20} stroke={1.8} className="shrink-0 text-slate-400" aria-hidden />
                )}
                <span className={item.done ? "text-black dark:text-white" : ""}>
                  {formatText(item.label)}
                  <span className="sr-only">{item.done ? " (done)" : " (to do)"}</span>
                </span>
              </li>
            ))}
          </ul>
        )}

        {/* Green, below the checklist: what's new. Once done, what was done
            (the title already carries the tick); before that, a step's callout. */}
        {done && !keepTextWhenDone ? (
          <div className="mt-3 rounded-xl px-3 py-2.5" style={{ background: "#E7F6EF", color: "#0B6E4F" }} role="status">
            <p className="leading-relaxed">
              {doneText && doneText.startsWith(NICE) ? (
                <>
                  <span className="font-semibold">{NICE}</span>
                  {formatText(doneText.slice(NICE.length))}
                </>
              ) : doneText ? (
                formatText(doneText)
              ) : (
                <span className="font-semibold">{NICE}</span>
              )}{" "}
              Take a look, then {touch ? "tap" : "click"} Continue.
            </p>
          </div>
        ) : callout ? (
          <div className="mt-3 rounded-xl px-3 py-2.5" style={{ background: "#E7F6EF", color: "#0B6E4F" }} role="status">
            <p className="whitespace-pre-line leading-relaxed">{formatText(callout)}</p>
          </div>
        ) : null}


        {/* Pinned to the bubble's bottom when its text scrolls (short screens), so
            Continue is always in reach. */}
        <div className={`flex items-center justify-end gap-3 ${docked ? "sticky -bottom-4 -mx-4 mt-3 bg-white px-4 pb-4 pt-3 dark:bg-gray-900" : "mt-4"}`}>
          {actions}
        </div>
        </>
        )}
      </div>
    </>
  );
};

export default TourOverlay;

export const tourPrimaryButton =
  "whitespace-nowrap rounded-lg bg-primary py-2 px-4 text-center text-base font-medium text-white hover:bg-opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary";
export const tourOutlineButton =
  "whitespace-nowrap rounded-lg border border-primary bg-white py-2 px-4 text-center text-base font-medium text-primary transition hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-transparent";
export const tourSecondaryButton =
  "whitespace-nowrap rounded-lg px-2 py-2 text-base font-medium text-slate-500 transition hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary";
