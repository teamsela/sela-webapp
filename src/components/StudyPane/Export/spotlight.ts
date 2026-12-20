/*
  Lighting up, in a preview, what a colour marks while the user names it:
  elements carry the colours that mark them in data-c ("scope/key …");
  those marked by the colour get the class "lit", and the preview's root gets
  data-spot ("word" or "strophe"), which its styles use to dim the rest.
*/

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
  (first as Element | null)?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
};
