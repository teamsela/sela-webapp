import { useEffect } from "react";

const EDITABLE = 'input, textarea, [contenteditable="true"]';
const editableAround = (node: Node | null) =>
  (node instanceof Element ? node : node?.parentElement)?.closest(EDITABLE) ?? null;

/** A press anywhere drops text the browser has highlighted. The passage draws its own box around
    words, so it takes over the press that would otherwise do this, and the highlight got stuck.
    Text selected in a field is left alone: the toolbars beside it act on it. */
export const useClearStrayTextSelection = () => {
  useEffect(() => {
    const clear = (event: MouseEvent) => {
      // A right click may be to copy the text; Shift+click extends it.
      if (event.button !== 0 || event.shiftKey) return;
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) return;
      if (editableAround(document.activeElement) || editableAround(event.target as Node)) return;
      if (editableAround(selection.anchorNode)) return;
      selection.removeAllRanges();
    };
    document.addEventListener("mousedown", clear, true);
    return () => document.removeEventListener("mousedown", clear, true);
  }, []);
};
