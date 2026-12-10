"use client";

import { useRef } from "react";

import { WELCOME_PREVIEW_EVENT } from "./OrientationWelcome";

export const SECRET_TAPS = 7;
/** Longest pause between taps, in ms, before the count starts over. */
export const SECRET_TAP_GAP = 1500;

/*
  A hidden way to preview what a new account sees on its first visit:
  click the page heading (the h2 inside) seven times in a row. Nothing about
  it shows, and the preview saves nothing.
*/
export const SecretTap = ({ children }: { children: React.ReactNode }) => {
  const taps = useRef<{ count: number; last: number }>({ count: 0, last: 0 });
  return (
    <div
      onClick={(e) => {
        if (!(e.target as Element).closest("h2")) return;
        const now = Date.now();
        const t = taps.current;
        t.count = now - t.last <= SECRET_TAP_GAP ? t.count + 1 : 1;
        t.last = now;
        if (t.count >= SECRET_TAPS) {
          t.count = 0;
          window.dispatchEvent(new Event(WELCOME_PREVIEW_EVENT));
        }
      }}
    >
      {children}
    </div>
  );
};
