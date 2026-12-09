import { createContext, useCallback, useContext, useState, type Dispatch, type SetStateAction } from "react";

/** A section's open state: a section id, null (all closed) or a flag. */
export type PanelSectionValue = string | number | boolean | null;

export type PanelSections = {
  open: Record<string, PanelSectionValue>;
  setOpen: Dispatch<SetStateAction<Record<string, PanelSectionValue>>>;
};

/*
  Which accordion section of a side panel (Syntax, Motif, Sounds, Structure)
  is open. The study screen keeps it (PanelSectionsContext) rather than each
  panel, so it is part of what the tutorial saves at the start of a step and
  puts back on Back, and so a panel reopens with the sections it was left
  with. Kept apart from FormatContext so a panel doesn't pull in the whole
  study screen to read it.

  Outside the study screen (a panel rendered on its own, as in tests) it
  falls back to the panel's own state.
*/
export const PanelSectionsContext = createContext<PanelSections | null>(null);

export function usePanelSection<T extends PanelSectionValue>(
  key: string,
  initial: T,
): [T, (next: SetStateAction<T>) => void] {
  const shared = useContext(PanelSectionsContext);
  const [local, setLocal] = useState<T>(initial);
  const value = shared ? (key in shared.open ? (shared.open[key] as T) : initial) : local;
  const setShared = shared?.setOpen;

  const set = useCallback(
    (next: SetStateAction<T>) => {
      if (!setShared) {
        setLocal(next);
        return;
      }
      setShared((prev) => {
        const current = (key in prev ? prev[key] : initial) as T;
        const resolved = typeof next === "function" ? (next as (p: T) => T)(current) : next;
        return { ...prev, [key]: resolved };
      });
    },
    // `initial` is a constant per call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setShared, key],
  );

  return [value, set];
}
