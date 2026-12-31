import { createContext, useContext, useSyncExternalStore } from "react";

// Keeps the in-text counts beside a single language level with its strophes.
// The counts are a separate stack of boxes, so they need to know how much room
// a strophe heading takes: StropheBlock reports the height it measured, and
// while a heading is being typed its text box publishes its height to the draft
// store below. (In parallel the counts are part of each verse's row.)
//
// Lives in its own module (not Passage/index) so StropheBlock and
// CounterStropheBlock can import it without a circular dependency.

/**
 * The row above a strophe's words when it has no heading. As tall as a heading
 * of one line, so the words start at the same height with or without one.
 */
export const EMPTY_HEADING_ROW = "h-7";

// The heading being typed right now. Kept in a store rather than React state so
// a keystroke redraws only the space beside it, not every word in the passage.
export type HeadingDraft = { owner: string; stropheId: number; height: number };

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

// Height of this strophe's open heading box; null when none is open.
export const useHeadingDraftHeight = (stropheId: number) => {
  const store = useContext(StropheAlignContext)?.headingDrafts;
  const getSnapshot = () => {
    const draft = store?.get();
    return draft?.stropheId === stropheId ? draft.height : null;
  };
  return useSyncExternalStore(store?.subscribe ?? noSubscription, getSnapshot, getSnapshot);
};
