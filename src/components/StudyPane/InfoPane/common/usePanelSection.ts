import { useCallback, useContext, useState, type SetStateAction } from "react";

import { FormatContext } from "@/components/StudyPane";

/** A section's open state: a section id, null (all closed) or a flag. */
export type PanelSectionValue = string | number | boolean | null;

/*
  Which accordion section of a side panel (Syntax, Motif, Sounds, Structure)
  is open. Kept in the study screen's state rather than in each panel, so it
  is part of what the tutorial saves at the start of a step and puts back on
  Back, and so a panel reopens with the sections it was left with.

  Outside the study screen (a panel rendered on its own, as in tests) it
  falls back to the panel's own state.
*/
export function usePanelSection<T extends PanelSectionValue>(
  key: string,
  initial: T,
): [T, (next: SetStateAction<T>) => void] {
  const { ctxOpenSections, ctxSetOpenSections } = useContext(FormatContext);
  const [local, setLocal] = useState<T>(initial);
  const shared = !!ctxSetOpenSections && !!ctxOpenSections;
  const value = shared && key in ctxOpenSections! ? (ctxOpenSections![key] as T) : shared ? initial : local;

  const set = useCallback(
    (next: SetStateAction<T>) => {
      if (!ctxSetOpenSections) {
        setLocal(next);
        return;
      }
      ctxSetOpenSections((prev) => {
        const current = (key in prev ? prev[key] : initial) as T;
        const resolved = typeof next === "function" ? (next as (p: T) => T)(current) : next;
        return { ...prev, [key]: resolved };
      });
    },
    // `initial` is a constant per call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctxSetOpenSections, key],
  );

  return [value, set];
}
