import { createContext, useCallback, useContext, useSyncExternalStore } from "react";

// Cross-column layout coordination for parallel/counter display. The two
// language columns and the counter column are independent DOM subtrees (three
// separate <PassageBlock/> renders in Passage), so nothing intrinsically keeps a
// strophe row aligned across them. A strophe heading is the thing that breaks
// alignment: it can wrap to a different number of lines per column, and the
// counter column reserves heading space with a placeholder that assumes one line.
//
// Three mechanisms fix this:
//   1. Passage measures each language column's natural width and applies the max
//      as a min-width to both, so a heading wraps identically in each (handled with
//      refs/props, not this context).
//   2. The language StropheBlock reports its measured heading height here, keyed by
//      stropheId; the counter column reads it back and reserves exactly that
//      height instead of a single placeholder line.
//   3. While a heading is being typed, its text box exists in one column only.
//      The box publishes its text and height to the draft store below, and the
//      other columns open the same space for it until it closes.
//
// Lives in its own module (not Passage/index) so StropheBlock and
// CounterStropheBlock can import it without a circular dependency.

// The heading being typed right now. Kept in a store rather than React state so
// a keystroke redraws only the mirrored heading, not every word in the passage.
export type HeadingDraft = { owner: string; stropheId: number; text: string; height: number };

export const createHeadingDraftStore = () => {
  let draft: HeadingDraft | null = null;
  const listeners = new Set<() => void>();
  const set = (next: HeadingDraft | null) => {
    draft = next;
    listeners.forEach((listener) => listener());
  };
  return {
    get: () => draft,
    publish: (next: HeadingDraft) => set(next),
    // Only the box that owns the draft clears it, so a box that is closing
    // can't wipe out one that has just opened.
    clear: (owner: string) => {
      if (draft?.owner === owner) set(null);
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
export type HeadingDraftStore = ReturnType<typeof createHeadingDraftStore>;

export type StropheAlignContextValue = {
  headingHeights: Record<number, number>;
  reportHeadingHeight: (stropheId: number, height: number) => void;
  headingDrafts: HeadingDraftStore;
};

export const StropheAlignContext = createContext<StropheAlignContextValue | null>(null);

const noSubscription = () => () => {};

// Reads one value off the open draft; the caller redraws only when it changes.
export const useHeadingDraft = <T extends string | number | boolean | null>(
  store: HeadingDraftStore | undefined,
  select: (draft: HeadingDraft | null) => T,
): T => {
  const getSnapshot = () => select(store?.get() ?? null);
  return useSyncExternalStore(store?.subscribe ?? noSubscription, getSnapshot, getSnapshot);
};

// Height of this strophe's open heading box, in whichever column it is; null when none is open.
export const useHeadingDraftHeight = (stropheId: number) => {
  const store = useContext(StropheAlignContext)?.headingDrafts;
  const select = useCallback(
    (draft: HeadingDraft | null) => (draft?.stropheId === stropheId ? draft.height : null),
    [stropheId],
  );
  return useHeadingDraft(store, select);
};
