/*
  Keyboard undo and redo on the study page, the same as the toolbar's Undo and
  Redo buttons:

    undo   Cmd+Z (Mac), Ctrl+Z
    redo   Cmd+Shift+Z (Mac), Ctrl+Shift+Z, Ctrl+Y

  While typing in a text box, a note or a title, the keys are left to the
  browser, which undoes the typing there.
*/

export type HistoryShortcut = "undo" | "redo";

type KeyInput = Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey"> & {
  isComposing?: boolean;
  defaultPrevented?: boolean;
  target: EventTarget | null;
};

/** Whether keys typed here belong to a text field rather than to the page. */
export const isTextEntry = (target: EventTarget | null): boolean => {
  if (!target || typeof (target as Element).closest !== "function") return false;
  const el = target as HTMLElement;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = ((el as HTMLInputElement).type || "text").toLowerCase();
    return !["button", "checkbox", "radio", "range", "color", "submit", "reset", "file", "image"].includes(type);
  }
  return !!el.closest('[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]');
};

/** The history step a key press asks for, if any. */
export const historyShortcut = (e: KeyInput): HistoryShortcut | null => {
  if (e.defaultPrevented || e.isComposing || e.altKey) return null;
  if (!e.metaKey && !e.ctrlKey) return null;
  if (isTextEntry(e.target)) return null;
  const key = e.key.toLowerCase();
  if (key === "z") return e.shiftKey ? "redo" : "undo";
  // Ctrl+Y is redo on Windows and Linux; Cmd+Y belongs to the browser on a Mac.
  if (key === "y" && e.ctrlKey && !e.metaKey && !e.shiftKey) return "redo";
  return null;
};
