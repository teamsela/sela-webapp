import { useEffect, useRef } from "react";
import { scaleToShow } from "@/lib/sampleStudy";

/** Zooming can rewrap lines, so it is measured again after each change, a few times at most. */
const MAX_TRIES = 5;
/** For the passage and side panel to take their places. */
const SETTLE_MS = 100;

/** Once, as the study opens: zooms out until the first open stanza is all in view. */
export const useFitFirstStanza = (
  enabled: boolean,
  hasPassage: boolean,
  scale: number,
  setScale: (scale: number) => void,
) => {
  const triesLeft = useRef(MAX_TRIES);

  useEffect(() => {
    if (!enabled || !hasPassage || triesLeft.current === 0) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      await document.fonts?.ready;
      if (cancelled) return;
      const area = document.querySelector('[data-tour="passage-area"]');
      const stanza = document.querySelector('[data-stanza-block]:has([aria-label="Collapse stanza"])');
      if (!area || !stanza) return;
      triesLeft.current -= 1;
      const from = area.getBoundingClientRect();
      const { right, bottom } = stanza.getBoundingClientRect();
      const next = scaleToShow(
        scale,
        { right: right - from.left + area.scrollLeft, bottom: bottom - from.top + area.scrollTop },
        { width: area.clientWidth, height: area.clientHeight },
      );
      if (next === scale) triesLeft.current = 0;
      else setScale(next);
    }, SETTLE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, hasPassage, scale, setScale]);
};
