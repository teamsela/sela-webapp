"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { LuBookOpen, LuGripVertical, LuMaximize2, LuPictureInPicture2, LuSearch, LuX } from "react-icons/lu";

import { eventBus } from "@/lib/eventBus";
import { MANUAL, findSection, searchManual } from "@/lib/help/manual";
import { ManualSectionView, ManualTopicView } from "./ManualTopicView";

const FIRST_SECTION = MANUAL[0].sections[0].id;

// The minimized manual: a small window the user can drag anywhere, with no
// backdrop, so the study stays clickable while they follow the steps.
const MINI_WIDTH = 380;
const MINI_MARGIN = 12;

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

/**
 * The Sela manual: every tool, in the order Box Display, Toolbar, Smart
 * Tools, with a search box. Opened from the profile menu (Sela Manual)
 * and from the "Open the full manual" link in the ⓘ pop-ups.
 */
export const HelpManual = ({
  open,
  initialSectionId,
  openKey,
  startMinimized = false,
  onClose,
}: {
  open: boolean;
  initialSectionId?: string;
  /** Changes on every open request, so a repeat request still applies. */
  openKey?: number;
  /** Open as the small window, centred (how the ⓘ pop-ups open). */
  startMinimized?: boolean;
  onClose: () => void;
}) => {
  const [mounted, setMounted] = useState(false);
  const [sectionId, setSectionId] = useState(initialSectionId ?? FIRST_SECTION);
  const [query, setQuery] = useState("");
  const titleId = useId();
  const contentRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [minimized, setMinimized] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const miniRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => setMounted(true), []);

  // Each time it opens: go to the asked-for section and clear the search. Set while
  // rendering, not in an effect, or the last size would flash up before the asked-for one.
  const request = open ? `${openKey}|${initialSectionId}|${startMinimized}` : null;
  const [shownRequest, setShownRequest] = useState<string | null>(null);
  if (request !== shownRequest) {
    setShownRequest(request);
    if (open) {
      setSectionId(initialSectionId && findSection(initialSectionId) ? initialSectionId : FIRST_SECTION);
      setQuery("");
      setMinimized(startMinimized);
      setPos(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    window.setTimeout(() => (startMinimized ? miniRef.current : searchRef.current)?.focus(), 0);
  }, [open, initialSectionId, openKey, startMinimized]);

  // Escape closes the full manual. The small window closes only while focus is in it:
  // once the reader is working in the study, Escape belongs to the study.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (minimized && !miniRef.current?.contains(document.activeElement)) return;
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, minimized, onClose]);

  // Dragging the minimized window by its title bar, kept on screen.
  useEffect(() => {
    if (!minimized) return;
    const keepOnScreen = (x: number, y: number) => {
      const h = miniRef.current?.offsetHeight ?? 200;
      const w = miniRef.current?.offsetWidth ?? MINI_WIDTH;
      return {
        x: clamp(x, MINI_MARGIN, window.innerWidth - w - MINI_MARGIN),
        y: clamp(y, MINI_MARGIN, window.innerHeight - h - MINI_MARGIN),
      };
    };
    const onMove = (e: PointerEvent) => {
      if (!drag.current) return;
      setPos(keepOnScreen(e.clientX - drag.current.dx, e.clientY - drag.current.dy));
    };
    const onUp = () => {
      drag.current = null;
    };
    const onResize = () => setPos((p) => (p ? keepOnScreen(p.x, p.y) : p));
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("resize", onResize);
    };
  }, [minimized]);

  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [sectionId, query]);

  const results = useMemo(() => searchManual(query), [query]);
  const current = findSection(sectionId) ?? findSection(FIRST_SECTION)!;
  const searching = query.trim().length > 0;

  if (!open || !mounted) return null;

  const goTo = (id: string) => {
    setQuery("");
    setSectionId(id);
  };

  // What the reader is looking at: search results, or the current section.
  const page = (
    <>
    {searching ? (
      <div>
        <p className="mb-3 text-sm text-body" role="status">
          {results.length === 0
            ? `No results for "${query.trim()}". Try another word, such as "merge" or "color".`
            : `${results.length} result${results.length === 1 ? "" : "s"} for "${query.trim()}"`}
        </p>
        <div className="space-y-4">
          {results.map(({ part, section, topic }) => (
            <div key={`${section.id}-${topic.id}`}>
              <button
                type="button"
                onClick={() => goTo(section.id)}
                className="mb-1 text-xs font-medium text-body hover:text-primary hover:underline"
              >
                {part.title} › {section.title}
              </button>
              <ManualTopicView topic={topic} />
            </div>
          ))}
        </div>
      </div>
    ) : (
      <div>
        {/* The minimized window shows the section name in its title bar. */}
        {!minimized && (
          <>
            <p className="text-xs font-semibold uppercase tracking-wide text-body">{current.part.title}</p>
            <h3 className="mt-0.5 text-xl font-semibold text-black dark:text-white">{current.section.title}</h3>
          </>
        )}
        {current.section.id === current.part.sections[0].id && (
          <p className="mt-2 text-sm leading-relaxed text-body dark:text-bodydark">{current.part.intro}</p>
        )}
        <div className={minimized && current.section.id !== current.part.sections[0].id ? "" : "mt-4"}>
          <ManualSectionView section={current.section} />
        </div>
      </div>
    )}
    </>
  );

  if (minimized) {
    // Pop-ups start centred; minimizing the full manual parks it top right.
    const place: React.CSSProperties = pos
      ? { left: pos.x, top: pos.y }
      : startMinimized
        ? { left: "50%", top: "50%", transform: "translate(-50%, -50%)" }
        : { left: window.innerWidth - MINI_WIDTH - MINI_MARGIN * 2, top: 120 };
    return createPortal(
      <div
        ref={miniRef}
        className="ClickBlock fixed z-[100000] flex max-h-[60vh] outline-none w-[380px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl border border-t-[5px] border-stroke border-t-primary bg-white shadow-[0_2px_6px_rgba(15,23,42,0.22),0_12px_28px_rgba(15,23,42,0.18)] dark:border-strokedark dark:border-t-primary dark:bg-boxdark"
        style={place}
        tabIndex={-1}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        data-help-manual
        data-minimized
      >
        <div
          className="flex cursor-move touch-none select-none items-center gap-2 border-b border-stroke bg-primary/5 px-3 py-2 dark:border-strokedark dark:bg-meta-4"
          title="Drag to move"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button")) return;
            const r = miniRef.current!.getBoundingClientRect();
            drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
            setPos({ x: r.left, y: r.top });
          }}
        >
          <LuGripVertical className="shrink-0 text-body" aria-hidden="true" />
          <LuBookOpen className="shrink-0 text-primary" aria-hidden="true" />
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-sm font-semibold text-black dark:text-white">
            {searching ? `Search: ${query.trim()}` : current.section.title}
          </h2>
          <button
            type="button"
            onClick={() => setMinimized(false)}
            title="Back to the full manual, with contents and search"
            className="flex shrink-0 items-center gap-1 rounded-full border border-stroke bg-white px-2.5 py-1 text-xs font-medium text-black transition hover:border-primary hover:text-primary dark:border-strokedark dark:bg-boxdark dark:text-white"
          >
            <LuMaximize2 size={13} aria-hidden="true" />
            Full manual
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manual"
            title="Close"
            className="flex h-7 w-7 items-center justify-center rounded-full text-body transition hover:bg-white hover:text-black dark:hover:bg-boxdark dark:hover:text-white"
          >
            <LuX size={16} />
          </button>
        </div>
        <p className="border-b border-stroke bg-white px-4 py-1.5 text-xs text-body dark:bg-boxdark dark:border-strokedark">
          You can work in your study now. Drag this bar to move the window.
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{page}</div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div
      className="ClickBlock fixed inset-0 z-[100000] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-help-manual
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-boxdark">
        {/* Header: title, search, close */}
        <div className="flex flex-wrap items-center gap-3 border-b border-stroke px-5 py-4 dark:border-strokedark">
          <div className="flex items-center gap-2 text-primary">
            <LuBookOpen size={22} aria-hidden="true" />
            <h2 id={titleId} className="text-lg font-semibold">
              Sela Manual
            </h2>
          </div>
          <label className="relative ml-auto flex min-w-[220px] flex-1 items-center sm:max-w-sm">
            <span className="sr-only">Search the manual</span>
            <LuSearch className="pointer-events-none absolute left-3 text-body" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search, e.g. new line, merge, indent"
              className="w-full rounded-full border border-stroke bg-gray-2 py-2 pl-9 pr-4 text-sm text-black outline-none focus:border-primary dark:border-strokedark dark:bg-meta-4 dark:text-white"
            />
          </label>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            title="Shrink the manual to a small window you can move, so you can work on the passage while you read"
            className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-opacity-90"
          >
            <LuPictureInPicture2 size={16} aria-hidden="true" />
            Follow along in my study
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manual"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-2 text-body transition hover:text-black dark:bg-meta-4 dark:hover:text-white"
          >
            <LuX size={18} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1">
          {/* Contents */}
          <nav aria-label="Manual contents" className="hidden w-64 shrink-0 overflow-y-auto border-r border-stroke px-3 py-4 dark:border-strokedark md:block">
            {MANUAL.map((part, i) => (
              // Each part is a clear heading (numbered badge, dark bold text),
              // set apart by a rule, with its sections indented under a guide line.
              <div key={part.id} className={i > 0 ? "mt-3 border-t border-stroke pt-3 dark:border-strokedark" : ""}>
                <p className="flex items-center gap-2 px-2 pb-1.5 text-[15px] font-bold text-black dark:text-white">
                  <span
                    aria-hidden="true"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold leading-none text-white"
                  >
                    {i + 1}
                  </span>
                  <span>
                    <span className="sr-only">{i + 1}. </span>
                    {part.title}
                  </span>
                </p>
                <ul className="ml-[18px] border-l border-stroke pl-1.5 dark:border-strokedark">
                  {part.sections.map((section) => {
                    const active = !searching && section.id === current.section.id;
                    return (
                      <li key={section.id}>
                        <button
                          type="button"
                          onClick={() => goTo(section.id)}
                          aria-current={active ? "page" : undefined}
                          className={`w-full rounded-md px-2 py-1.5 text-left text-sm transition ${
                            active ? "bg-primary/10 font-medium text-primary" : "text-black hover:bg-gray-2 dark:text-white dark:hover:bg-meta-4"
                          }`}
                        >
                          {section.title}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <div className="border-t border-stroke px-2 pt-3 text-sm dark:border-strokedark">
              <Link href="/dashboard/tutorials" className="text-primary hover:underline" onClick={onClose}>
                Interactive tutorials →
              </Link>
            </div>
          </nav>

          {/* Content */}
          <div ref={contentRef} className="min-w-0 flex-1 overflow-y-auto px-5 py-5">
            {/* Small screens: pick a section from a list instead of the sidebar. */}
            {!searching && (
              <label className="mb-4 block md:hidden">
                <span className="sr-only">Section</span>
                <select
                  value={current.section.id}
                  onChange={(e) => goTo(e.target.value)}
                  className="w-full rounded-md border border-stroke bg-white px-3 py-2 text-sm dark:border-strokedark dark:bg-boxdark"
                >
                  {MANUAL.map((part) => (
                    <optgroup key={part.id} label={part.title}>
                      {part.sections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            )}

            {page}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

/**
 * Keeps the manual's open state and opens it on the `openHelpManual` event.
 * Mount once per page, somewhere that stays mounted (the study header): the
 * ⓘ pop-ups open here too, so switching tabs or collapsing the panel that
 * opened one doesn't close it while the reader follows its steps.
 */
export const HelpManualHost = () => {
  const [state, setState] = useState<{ open: boolean; sectionId?: string; minimized: boolean; key: number }>({
    open: false,
    minimized: false,
    key: 0,
  });

  useEffect(() => {
    const onOpen = (payload: { sectionId?: string; minimized?: boolean }) =>
      setState((s) => ({ open: true, sectionId: payload?.sectionId, minimized: !!payload?.minimized, key: s.key + 1 }));
    eventBus.on("openHelpManual", onOpen);
    return () => eventBus.off("openHelpManual", onOpen);
  }, []);

  return (
    <HelpManual
      open={state.open}
      initialSectionId={state.sectionId}
      openKey={state.key}
      startMinimized={state.minimized}
      onClose={() => setState((s) => ({ ...s, open: false }))}
    />
  );
};

/** Opens the full manual (profile menu), optionally at one section. */
export const openHelpManual = (sectionId?: string) => {
  eventBus.emit("openHelpManual", { sectionId });
};

/** True when a HelpManualHost is mounted to receive open requests. */
export const hasHelpManualHost = () => (eventBus.all.get("openHelpManual")?.length ?? 0) > 0;

/** Opens one section as the small window, centred (the ⓘ pop-ups). */
export const openManualPopup = (sectionId: string) => {
  eventBus.emit("openHelpManual", { sectionId, minimized: true });
};

export default HelpManual;
