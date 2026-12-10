"use client";
import { useEffect, useRef } from "react";

/*
  One shared clock for everything the tutorial watches on screen (where the
  target is, where the bars are, whether the side panel is open, whether the
  step is done). Before, four separate timers each searched the page 4–7 times
  a second; now a single timer does one pass for all of them, it stops while
  the tab is hidden, and scrolling, resizing, taps and finished transitions
  trigger a pass on the next frame so the bubble still follows at once.
*/
type Fn = () => void;

const FALLBACK_MS = 250;
const subscribers = new Set<{ current: Fn }>();
let timer: ReturnType<typeof setInterval> | undefined;
let frame: number | undefined;

const runAll = () => {
  frame = undefined;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
  subscribers.forEach((fn) => fn.current());
};

const kick = () => {
  if (frame !== undefined) return;
  frame =
    typeof requestAnimationFrame === "function"
      ? requestAnimationFrame(runAll)
      : (setTimeout(runAll, 16) as unknown as number);
};

const TRIGGERS: Array<[EventTarget | null, string]> = [];
const start = () => {
  timer = setInterval(runAll, FALLBACK_MS);
  if (typeof window === "undefined") return;
  TRIGGERS.length = 0;
  TRIGGERS.push(
    [window, "resize"],
    [window, "scroll"],
    [document, "pointerup"],
    [document, "keyup"],
    [document, "transitionend"],
    [document, "visibilitychange"]
  );
  TRIGGERS.forEach(([target, type]) => target?.addEventListener(type, kick, { capture: true, passive: true }));
};
const stop = () => {
  if (timer !== undefined) clearInterval(timer);
  timer = undefined;
  if (frame !== undefined && typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame);
  frame = undefined;
  TRIGGERS.forEach(([target, type]) => target?.removeEventListener(type, kick, { capture: true }));
};

/** Add a subscriber to the shared tick; returns the unsubscribe. */
export function subscribeTourTick(sub: { current: Fn }): () => void {
  subscribers.add(sub);
  if (subscribers.size === 1) start();
  return () => {
    subscribers.delete(sub);
    if (subscribers.size === 0) stop();
  };
}

/** Run `fn` (now too, unless `immediate` is false) and on every shared tick while `active`. */
export function useTourTick(fn: Fn, active = true, deps: unknown[] = [], immediate = true): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!active) return;
    const sub = ref;
    if (immediate) sub.current();
    return subscribeTourTick(sub);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, ...deps]);
}
