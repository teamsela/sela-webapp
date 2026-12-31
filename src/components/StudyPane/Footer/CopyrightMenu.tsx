"use client";

import { useEffect, useRef, useState } from "react";
import { IconChevronDown, IconCopyright } from "@tabler/icons-react";
import clsx from "clsx";

import BSBModal from "@/components/Modals/Footer/BSBModal";
import DiscoveryModal from "@/components/Modals/Footer/DiscoveryModal";
import ESVModal from "@/components/Modals/Footer/ESVModal";
import HebrewLexiconModal from "@/components/Modals/Footer/HebrewLexiconModal";
import OHBModal from "@/components/Modals/Footer/OHBModal";
import ScripturaModal from "@/components/Modals/Footer/ScripturaModal";
import SDBHModal from "@/components/Modals/Footer/SDBHModal";
import StepBibleModal from "@/components/Modals/Footer/StepBibleModal";

const SOURCES = [DiscoveryModal, StepBibleModal, BSBModal, ESVModal, OHBModal, HebrewLexiconModal, SDBHModal, ScripturaModal];

/** One button that lists the sources Sela draws on; each opens its copyright notice. */
export const CopyrightMenu = () => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="copyright-information"
        className={clsx(
          "flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-xs transition hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
          open ? "text-primary" : "text-slate-500 dark:text-slate-400",
        )}
      >
        <IconCopyright size={16} stroke={2} aria-hidden="true" />
        <span>
          Copyright<span className="max-sm:sr-only"> information</span>
        </span>
        <IconChevronDown size={14} stroke={2} aria-hidden="true" className={clsx("transition-transform", open ? "rotate-0" : "rotate-180")} />
      </button>
      {/* Hidden rather than removed when closed: a notice opened from the list belongs to it. */}
      <ul
        id="copyright-information"
        aria-label="Copyright information"
        onClick={() => setOpen(false)}
        className={clsx(
          "absolute bottom-full right-0 mb-2 w-max max-w-[calc(100vw-2rem)] rounded-md border border-stroke bg-white py-1 text-sm text-slate-600 shadow-card dark:bg-gray-900 dark:text-slate-300",
          open ? "block" : "hidden",
        )}
      >
        {SOURCES.map((Source, index) => (
          <li key={index}>
            <Source triggerClassName="block w-full !px-4 py-1.5 hover:bg-whiter hover:!no-underline hover:text-primary" />
          </li>
        ))}
      </ul>
    </div>
  );
};
