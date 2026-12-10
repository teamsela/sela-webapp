import { useEffect, useRef } from "react";

/*
  The tour announces each step as it begins (with its target). Listeners
  tidy the screen so it matches what the step describes (the footer folds
  Word Information).
*/

export const TOUR_STEP_EVENT = "sela:tour-step";

export const announceTourStep = (target: string | undefined) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(TOUR_STEP_EVENT, { detail: { target } }));
};

/** Run `handler` with each announced step's target. */
export const useTourStep = (handler: (target: string | undefined) => void) => {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const listener = (event: Event) => ref.current((event as CustomEvent<{ target?: string }>).detail?.target);
    window.addEventListener(TOUR_STEP_EVENT, listener);
    return () => window.removeEventListener(TOUR_STEP_EVENT, listener);
  }, []);
};
