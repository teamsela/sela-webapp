import { useCallback, useEffect, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

/*
  A floating panel the user can move: dragged by a handle (its header), or
  with the arrow keys on it (Shift for bigger steps), kept inside the area
  it floats over and clear of the fixed header and toolbar, and remembered
  in this browser. `pos` is its top-left corner in that area, or null until
  it is moved (it then sits where its own styles put it); `reset` puts it
  back there. `refit` (a value that changes when the area does, such as a
  side panel's width) keeps it in view.
*/

type Pos = { x: number; y: number };

export const useDraggablePanel = (panel: RefObject<HTMLElement | null>, storageKey: string, refit?: unknown) => {
  const [pos, setPos] = useState<Pos | null>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
      return saved && typeof saved.x === "number" && typeof saved.y === "number" ? saved : null;
    } catch {
      return null;
    }
  });

  const clamp = useCallback(
    (p: Pos): Pos => {
      const el = panel.current;
      const box = el?.offsetParent as HTMLElement | null;
      if (!el || !box) return p;
      // The area's padding is where the header, toolbar and footer sit over it.
      const cs = getComputedStyle(box);
      // The fixed header (with the toolbar) can reach further down than the padding.
      const header = document.getElementById("selaHeader")?.getBoundingClientRect().bottom ?? 0;
      const top = Math.max(parseFloat(cs.paddingTop) || 0, header - box.getBoundingClientRect().top);
      const bottom = parseFloat(cs.paddingBottom) || 0;
      return {
        x: Math.max(8, Math.min(p.x, box.clientWidth - el.offsetWidth - 8)),
        y: Math.max(top + 8, Math.min(p.y, box.clientHeight - bottom - Math.min(el.offsetHeight, 120) - 8)),
      };
    },
    [panel]
  );

  const remember = useCallback(
    (p: Pos | null) => {
      try {
        if (p) window.localStorage.setItem(storageKey, JSON.stringify(p));
        else window.localStorage.removeItem(storageKey);
      } catch {
        // not remembered; it still moves
      }
    },
    [storageKey]
  );

  // Kept in view when the window (or the area) changes size.
  useEffect(() => {
    const fit = () => setPos((p) => (p ? clamp(p) : p));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [clamp, refit]);

  /** On the handle's pointer down: follow the pointer until it is let go (not from its buttons or boxes). */
  const startDrag = (ev: PointerEvent<HTMLElement>) => {
    if (ev.button !== 0 || (ev.target as Element).closest("button, input")) return;
    const el = panel.current;
    if (!el) return;
    ev.preventDefault();
    const from = { x: ev.clientX, y: ev.clientY, left: el.offsetLeft, top: el.offsetTop };
    let last = { x: from.left, y: from.top };
    const move = (m: globalThis.PointerEvent) => {
      last = clamp({ x: from.left + m.clientX - from.x, y: from.top + m.clientY - from.y });
      setPos(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      remember(last);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  /** On the handle's key down: the arrow keys move it. */
  const nudge = (ev: KeyboardEvent<HTMLElement>) => {
    const step = ev.shiftKey ? 48 : 16;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
    if (!d || (ev.target as Element).closest("button, input")) return;
    ev.preventDefault();
    const el = panel.current;
    if (!el) return;
    const next = clamp({ x: el.offsetLeft + d[0], y: el.offsetTop + d[1] });
    setPos(next);
    remember(next);
  };

  const reset = () => {
    setPos(null);
    remember(null);
  };

  return { pos, startDrag, nudge, reset };
};
