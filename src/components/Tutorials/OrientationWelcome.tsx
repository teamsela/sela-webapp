"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { LuArrowRight, LuClock3, LuShieldCheck, LuBookOpen, LuX } from "react-icons/lu";

import { fetchTutorialStudies } from "@/lib/actions";
import { tutorialInfo } from "@/lib/tutorials/catalog";
import { ORIENTATION_TOUR_ID } from "@/lib/tutorials/orientationTour";
import { tourForStudy } from "@/lib/tutorials/tours";
import { tutorialHref } from "./TutorialsLibrary";

/*
  The welcome a new account gets on its first visit to the dashboard: an
  invitation to take the Orientation.

  "New" means the account was made in the last NEW_ACCOUNT_DAYS days and has
  not seen the welcome yet. Seeing it is remembered on the account (Clerk's
  unsafeMetadata, so it follows the user to other devices) and in this
  browser (in case saving to the account fails). Any way out of it (Start,
  Maybe later, the close button, Escape) counts as seen.

  A preview (see WELCOME_PREVIEW_EVENT) shows it to anyone and remembers nothing.
*/

export const WELCOME_METADATA_KEY = "orientationWelcomed";
export const WELCOME_STORAGE_KEY = "sela.orientationWelcomed";
export const NEW_ACCOUNT_DAYS = 7;
/** Dispatch on window to preview the welcome (see SecretTap on the Tutorials page). */
export const WELCOME_PREVIEW_EVENT = "sela:preview-orientation-welcome";

const DAY = 24 * 60 * 60 * 1000;

export function shouldWelcome({
  createdAt,
  metadata,
  seenHere,
  now = Date.now(),
}: {
  createdAt: Date | number | null | undefined;
  metadata: Record<string, unknown> | null | undefined;
  seenHere: boolean;
  now?: number;
}): boolean {
  if (seenHere || metadata?.[WELCOME_METADATA_KEY]) return false;
  if (createdAt == null) return false;
  const made = typeof createdAt === "number" ? createdAt : createdAt.getTime();
  return now - made >= 0 && now - made <= NEW_ACCOUNT_DAYS * DAY;
}

const seenInThisBrowser = () => {
  try {
    return !!window.localStorage.getItem(WELCOME_STORAGE_KEY);
  } catch {
    return false;
  }
};

/* The first words of Psalm 1, as word boxes; "not" is outlined as in the Orientation. */
const PREVIEW_WORDS = [
  { he: "אַשְׁרֵי", en: "blessed" },
  { he: "הָאִישׁ", en: "the man" },
  { he: "אֲשֶׁר", en: "who" },
  { he: "לֹא", en: "not", picked: true },
  { he: "הָלַךְ", en: "walks" },
];

const WordStrip = () => (
  <div dir="rtl" aria-hidden className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
    {PREVIEW_WORDS.map((w) => (
      <div
        key={w.he}
        className={`flex min-w-[3.25rem] flex-col items-center rounded-md border bg-white px-1.5 py-1.5 sm:min-w-[3.75rem] sm:px-2 shadow-sm dark:bg-boxdark ${
          w.picked ? "border-[#FFC107] ring-2 ring-[#FFC107]" : "border-stroke dark:border-strokedark"
        }`}
      >
        <span lang="he" className="hbFont text-lg leading-tight text-black dark:text-white">
          {w.he}
        </span>
        <span dir="ltr" className="text-[11px] leading-tight text-body">
          {w.en}
        </span>
      </div>
    ))}
  </div>
);

export const OrientationWelcomeDialog = ({
  href,
  preview,
  onClose,
}: {
  href: string;
  preview: boolean;
  onClose: () => void;
}) => {
  const startRef = useRef<HTMLAnchorElement>(null);
  const info = tutorialInfo({ name: "Orientation", book: "psalms", passage: "1" });

  useEffect(() => {
    startRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-999999 flex items-center justify-center bg-black/60 px-4 py-6 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="orientation-welcome-title"
        aria-describedby="orientation-welcome-body"
        className="relative max-h-full w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl dark:bg-boxdark"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 rounded-full p-1.5 text-body hover:bg-gray-2 hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-meta-4 dark:hover:text-white"
        >
          <LuX size={20} aria-hidden />
        </button>

        <div className="rounded-t-2xl bg-gradient-to-b from-primary/10 to-transparent px-6 pb-5 pt-9 sm:px-8">
          <WordStrip />
          <p className="mt-3 text-center text-xs text-body">Psalm 1:1, one Hebrew word per box</p>
        </div>

        <div className="px-6 pb-6 sm:px-8 sm:pb-8">
          {preview && (
            <p className="mb-3 inline-block rounded-full bg-meta-6/20 px-2.5 py-0.5 text-xs font-medium text-black dark:text-white">
              Preview: this is what a new account sees
            </p>
          )}
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">Welcome to Sela</p>
          <h2 id="orientation-welcome-title" className="mt-1 text-2xl font-bold text-black dark:text-white">
            Start with the Orientation
          </h2>
          <p id="orientation-welcome-body" className="mt-3 leading-relaxed text-body">
            A hands-on tour of the workspace. Working through Psalm 1, you’ll try each core tool yourself, one
            step at a time.
          </p>

          <ul className="mt-5 grid gap-2.5 text-sm sm:grid-cols-3">
            <li className="flex items-center gap-2 text-black dark:text-white">
              <LuClock3 size={18} aria-hidden className="shrink-0 text-primary" />
              {info.duration || "About 10 minutes"}
            </li>
            <li className="flex items-center gap-2 text-black dark:text-white">
              <LuBookOpen size={18} aria-hidden className="shrink-0 text-primary" />
              {info.covers.length || 5} core tools
            </li>
            <li className="flex items-center gap-2 text-black dark:text-white">
              <LuShieldCheck size={18} aria-hidden className="shrink-0 text-primary" />
              A practice copy
            </li>
          </ul>
          <p className="mt-2 text-sm text-body">Nothing you do in it changes your own studies.</p>

          <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-5 py-3 font-medium text-body hover:bg-gray-2 hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-meta-4 dark:hover:text-white"
            >
              Maybe later
            </button>
            <Link
              ref={startRef}
              href={href}
              onClick={onClose}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 font-medium text-white hover:bg-opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Start orientation
              <LuArrowRight size={18} aria-hidden />
            </Link>
          </div>
          <p className="mt-5 border-t border-stroke pt-4 text-center text-xs text-body dark:border-strokedark">
            You can take it any time from{" "}
            <Link href="/dashboard/tutorials" onClick={onClose} className="font-medium text-primary hover:underline">
              Tutorials
            </Link>{" "}
            in the menu.
          </p>
        </div>
      </div>
    </div>
  );
};

/* Mounted once in the dashboard layout. */
export const OrientationWelcome = () => {
  const { isLoaded, isSignedIn, user } = useUser();
  const [open, setOpen] = useState<null | "welcome" | "preview">(null);
  const [href, setHref] = useState("/dashboard/tutorials");
  const checkedFor = useRef<string | null>(null);

  // A new account: once per signed-in user per page load.
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user || checkedFor.current === user.id) return;
    checkedFor.current = user.id;
    if (
      shouldWelcome({
        createdAt: user.createdAt,
        metadata: user.unsafeMetadata as Record<string, unknown>,
        seenHere: seenInThisBrowser(),
      })
    ) {
      setOpen("welcome");
    }
  }, [isLoaded, isSignedIn, user]);

  useEffect(() => {
    const preview = () => setOpen("preview");
    window.addEventListener(WELCOME_PREVIEW_EVENT, preview);
    return () => window.removeEventListener(WELCOME_PREVIEW_EVENT, preview);
  }, []);

  // Where Start goes: the Orientation's study (the Tutorials page if it can't be found).
  useEffect(() => {
    if (!open) return;
    let live = true;
    fetchTutorialStudies()
      .then((list) => {
        const one = list.find((t) => tourForStudy(t).id === ORIENTATION_TOUR_ID) ?? list[0];
        if (live && one) setHref(tutorialHref(one.id));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [open]);

  const close = useCallback(() => {
    if (open === "welcome") {
      try {
        window.localStorage.setItem(WELCOME_STORAGE_KEY, new Date().toISOString());
      } catch {
        // private mode: the account still remembers
      }
      if (user) {
        user
          .update({ unsafeMetadata: { ...(user.unsafeMetadata ?? {}), [WELCOME_METADATA_KEY]: new Date().toISOString() } })
          .catch((err) => console.error("Failed to save that the welcome was seen", err));
      }
    }
    setOpen(null);
  }, [open, user]);

  if (!open) return null;
  return <OrientationWelcomeDialog href={href} preview={open === "preview"} onClose={close} />;
};
