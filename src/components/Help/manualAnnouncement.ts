"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";

/*
  "New: the Sela Manual" — shown once to every signed-in user, the first time
  they open a study after the manual shipped: the page dims, the profile menu
  opens, and a callout points at Sela Manual.

  Seen is remembered on the account (Clerk unsafeMetadata, so it follows the
  user to other devices) and in this browser (in case saving fails), like the
  Orientation welcome. Any way out (Open the manual, Got it, Escape, a click
  outside) counts as seen. It waits while a tutorial is running.
*/

export const MANUAL_ANNOUNCED_METADATA_KEY = "helpManualAnnounced";
export const MANUAL_ANNOUNCED_STORAGE_KEY = "sela.helpManualAnnounced";
/** Dispatch on window to show the announcement again (remembers nothing). */
export const MANUAL_ANNOUNCEMENT_PREVIEW_EVENT = "sela:preview-manual-announcement";

/** How long after the study opens before the menu opens (lets the page settle). */
export const ANNOUNCE_DELAY_MS = 1200;

/** Set once the user has opened the manual: the menu's "New" chip then goes away. */
export const MANUAL_OPENED_STORAGE_KEY = "sela.helpManualOpened";

export const hasOpenedManual = () => {
  try {
    return window.localStorage.getItem(MANUAL_OPENED_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
};

export const markManualOpened = () => {
  try {
    window.localStorage.setItem(MANUAL_OPENED_STORAGE_KEY, new Date().toISOString());
  } catch {
    // Storage blocked: the chip just stays.
  }
};

export function shouldAnnounceManual({
  metadata,
  seenHere,
  tutorialRunning,
}: {
  metadata: Record<string, unknown> | null | undefined;
  seenHere: boolean;
  tutorialRunning: boolean;
}): boolean {
  return !tutorialRunning && !seenHere && !metadata?.[MANUAL_ANNOUNCED_METADATA_KEY];
}

const seenInThisBrowser = () => {
  try {
    return !!window.localStorage.getItem(MANUAL_ANNOUNCED_STORAGE_KEY);
  } catch {
    return false;
  }
};

const tutorialRunning = () =>
  typeof document !== "undefined" && document.documentElement.hasAttribute("data-tour-open");

/**
 * `announcing` is "first" (remember it when dismissed), "preview", or null.
 * `dismiss` records it as seen (unless a preview).
 */
export const useManualAnnouncement = () => {
  const { isLoaded, isSignedIn, user } = useUser();
  const [announcing, setAnnouncing] = useState<null | "first" | "preview">(null);
  const checkedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user || checkedFor.current === user.id) return;
    checkedFor.current = user.id;
    const timer = window.setTimeout(() => {
      if (
        shouldAnnounceManual({
          metadata: user.unsafeMetadata as Record<string, unknown>,
          seenHere: seenInThisBrowser(),
          tutorialRunning: tutorialRunning(),
        })
      ) {
        setAnnouncing("first");
      }
    }, ANNOUNCE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [isLoaded, isSignedIn, user]);

  useEffect(() => {
    const preview = () => setAnnouncing("preview");
    window.addEventListener(MANUAL_ANNOUNCEMENT_PREVIEW_EVENT, preview);
    return () => window.removeEventListener(MANUAL_ANNOUNCEMENT_PREVIEW_EVENT, preview);
  }, []);

  const dismiss = useCallback(() => {
    if (announcing === "first") {
      const now = new Date().toISOString();
      try {
        window.localStorage.setItem(MANUAL_ANNOUNCED_STORAGE_KEY, now);
      } catch {
        // private mode: the account still remembers
      }
      if (user) {
        user
          .update({ unsafeMetadata: { ...(user.unsafeMetadata ?? {}), [MANUAL_ANNOUNCED_METADATA_KEY]: now } })
          .catch((err) => console.error("Failed to save that the manual announcement was seen", err));
      }
    }
    setAnnouncing(null);
  }, [announcing, user]);

  return { announcing, dismiss };
};
