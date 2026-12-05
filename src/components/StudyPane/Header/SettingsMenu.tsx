'use client';

import { useEffect, useRef, useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";

import { useHebrewFont } from "@/components/Settings/HebrewFontProvider";
import { HEBREW_FONT_OPTIONS } from "@/lib/hebrewFont";

const GearIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const ChevronRight = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 18l6-6-6-6" />
  </svg>
);

const SAMPLE_WORD = "שָׁלוֹם";

const rowClass =
  "flex h-10 w-full items-center gap-2 px-3.5 text-left text-sm text-black transition-colors hover:bg-[#F1F5F9]";
const dividerClass = "my-1 border-t border-[#E2E8F0]";
const sectionLabelClass =
  "px-3.5 pb-0.5 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]";

const SettingsMenu = () => {
  const [open, setOpen] = useState(false);
  const [fontOpen, setFontOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const { isSignedIn, user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const { hebrewFont, setHebrewFont } = useHebrewFont();

  const close = () => {
    setOpen(false);
    setFontOpen(false);
  };

  // close on click outside / Escape
  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const currentFontLabel =
    HEBREW_FONT_OPTIONS.find((o) => o.value === hebrewFont)?.label ?? HEBREW_FONT_OPTIONS[0].label;

  const name = user?.fullName || user?.username || "";
  const email = user?.primaryEmailAddress?.emailAddress || "";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label="Settings"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className={`flex h-11 w-11 items-center justify-center rounded-[10px] border transition-colors ${
          open
            ? "border-primary bg-[#EEF2FF] text-primary"
            : "border-[#D9D9D9] bg-[#F2F2F2] text-black hover:bg-[#E6E6E6]"
        }`}
      >
        <GearIcon />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Settings"
          className="absolute right-0 top-full z-50 mt-2 w-[280px] rounded-[10px] border border-[#D9D9D9] bg-white py-1.5 shadow-lg"
        >
          {isSignedIn && user && (
            <>
              <div className="flex items-center gap-2.5 px-3.5 pb-2.5 pt-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={user.imageUrl} alt="" className="h-8 w-8 rounded-full" />
                <div className="flex min-w-0 flex-col">
                  {name && <span className="truncate text-sm font-semibold text-black">{name}</span>}
                  {email && <span className="truncate text-xs text-[#64748B]">{email}</span>}
                </div>
              </div>
              <div className={dividerClass} />
            </>
          )}

          <div className={sectionLabelClass}>Display</div>
          <div className="relative">
            <button
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={fontOpen}
              onClick={() => setFontOpen((v) => !v)}
              className={`${rowClass} ${fontOpen ? "bg-[#F1F5F9]" : ""}`}
            >
              <span className="flex-1">Hebrew font</span>
              <span className="text-[#64748B]">{currentFontLabel}</span>
              <ChevronRight />
            </button>

            {fontOpen && (
              <div
                role="menu"
                aria-label="Hebrew font"
                className="absolute right-[calc(100%+8px)] top-0 w-[250px] rounded-[10px] border border-[#D9D9D9] bg-white py-1.5 shadow-lg"
              >
                {HEBREW_FONT_OPTIONS.map((opt) => {
                  const selected = opt.value === hebrewFont;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => {
                        setHebrewFont(opt.value);
                        setFontOpen(false);
                      }}
                      className={`flex h-11 w-full items-center gap-2 px-3.5 text-left transition-colors ${
                        selected ? "bg-[#EEF2FF]" : "hover:bg-[#F1F5F9]"
                      }`}
                    >
                      <span className="w-4 text-sm text-primary" aria-hidden="true">
                        {selected ? "✓" : ""}
                      </span>
                      <span className="flex-1 text-sm text-black">{opt.label}</span>
                      {/* Each sample is pinned to its own font so the options can be compared. */}
                      <span dir="rtl" lang="he" className={`hebrew-font-sample-${opt.value} text-xl leading-none text-black`}>
                        {SAMPLE_WORD}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className={dividerClass} />
          <button
            type="button"
            role="menuitem"
            disabled
            className="flex h-10 w-full cursor-not-allowed items-center gap-2 px-3.5 text-left text-sm text-[#64748B]"
          >
            <span className="flex-1">Export study…</span>
            <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
              Soon
            </span>
          </button>

          {isSignedIn && (
            <>
              <div className={dividerClass} />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close();
                  openUserProfile();
                }}
                className={rowClass}
              >
                Manage account
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close();
                  signOut({ redirectUrl: "/" });
                }}
                className={rowClass}
              >
                Sign out
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default SettingsMenu;
