/*
  Lighting up, in a preview, what a colour marks while the user names it:
  elements carry the colours that mark them in data-c ("scope/key …");
  those marked by the colour get the class "lit", and the preview's root gets
  data-spot ("word" or "strophe"), which its styles use to dim the rest.
*/

/** A colour id as a CSS attribute value (in double quotes). */
const cssValue = (id: string) => `"${id.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
/** What a colour marks: elements whose data-c holds it (data-c is a space-separated list). */
export const markedBy = (id: string) => `[data-c~=${cssValue(id)}]`;

/**
  For previews drawn from an HTML or SVG string (the table, the figure): the
  spotlight as a style sheet rather than classes set on its elements, so it
  holds however the browser re-draws the preview (Safari would drop the
  classes on focus until the preview was next re-drawn).
*/
export const spotStyle = (id: string | null, rules: (marked: string, kind: "word" | "strophe") => string) =>
  id ? rules(markedBy(id), spotKind(id)) : "";

/** Scrolls the preview to the first element `id` marks, if it is out of view. */
export const revealSpot = (root: HTMLElement | null, id: string | null) => {
  const el = root && id ? root.querySelector(markedBy(id)) : null;
  if (el) reveal(el, root!);
};

/** "word" for a word's colour, "strophe" for a strophe's (its fill or outline). */
export const spotKind = (id: string) => (/\/s(fill|border)\|/.test(id) ? "strophe" : "word");

/** Lights up the elements under `root` that `id` marks (or clears it all, for null); scrolls the first into view. */
export const applySpotlight = (root: HTMLElement | null, id: string | null) => {
  if (!root) return;
  let first: Element | null = null;
  root.querySelectorAll("[data-c]").forEach((el) => {
    const on = !!id && (el.getAttribute("data-c") ?? "").split(" ").includes(id);
    el.classList.toggle("lit", on);
    if (on && !first) first = el;
  });
  if (id) root.setAttribute("data-spot", spotKind(id));
  else root.removeAttribute("data-spot");
  if (first) reveal(first, root);
};

/**
  Scrolls the preview (only: never the options beside it or the page) so
  `el` is in view, if it isn't already.
*/
const reveal = (el: Element, root: HTMLElement) => {
  const doc = root.ownerDocument;
  const r = el.getBoundingClientRect();
  // A page in a frame (the print preview): scroll the frame's own page.
  if (doc !== document) {
    const win = doc.defaultView;
    if (win && (r.top < 0 || r.bottom > win.innerHeight)) win.scrollBy({ top: r.top - win.innerHeight / 3, behavior: "smooth" });
    return;
  }
  let box: HTMLElement | null = root;
  while (box && !(box.scrollHeight > box.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
  if (!box || box === document.scrollingElement || box === document.body) return;
  // On a narrow screen the options and the preview scroll together: leave the box being typed in where it is.
  if (document.activeElement && box.contains(document.activeElement) && !root.contains(document.activeElement)) return;
  const b = box.getBoundingClientRect();
  if (r.top >= b.top && r.bottom <= b.bottom) return;
  box.scrollBy({ top: r.top - b.top - b.height / 3, behavior: "smooth" });
};
