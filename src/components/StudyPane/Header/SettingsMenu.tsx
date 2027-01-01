'use client';

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";

import { useUserPreferences } from "@/components/Settings/UserPreferencesProvider";
import { HEBREW_FONT_OPTIONS } from "@/lib/hebrewFont";
import { VOCALIZATION_OPTIONS } from "@/lib/vocalization";
import { guestAuthPath } from "@/lib/guestStudy";
import { HelpManualHost, openHelpManual } from "@/components/Help/HelpManual";
import { isManualBadgeNew, useManualAnnouncement } from "@/components/Help/manualAnnouncement";
import { LuBookOpen, LuCloudOff } from "react-icons/lu";

const PersonIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);

const ChevronRight = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 18l6-6-6-6" />
  </svg>
);

const SAMPLE_WORD = "שָׁלוֹם";

type Flyout = "font" | "vocalization" | null;

type FlyoutOption = { value: string; label: string; sample: string; sampleClass?: string };

/** A row showing the current value; clicking it opens a choice list beside the menu. */
const ChoiceRow = ({
  label,
  valueLabel,
  open,
  onToggle,
  options,
  selected,
  onPick,
}: {
  label: string;
  valueLabel: string;
  open: boolean;
  onToggle: () => void;
  options: FlyoutOption[];
  selected: string;
  onPick: (value: string) => void;
}) => (
  <div className="relative">
    <button
      type="button"
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={onToggle}
      className={`${rowClass} ${open ? "bg-[#F1F5F9]" : ""}`}
    >
      <span className="flex-1">{label}</span>
      <span className="text-[#64748B]">{valueLabel}</span>
      <ChevronRight />
    </button>

    {open && (
      <div
        role="menu"
        aria-label={label}
        className="absolute right-[calc(100%+8px)] top-0 w-[270px] rounded-[10px] border border-[#D9D9D9] bg-white py-1.5 shadow-lg"
      >
        {options.map((opt) => {
          const isSelected = opt.value === selected;
          return (
            <button
              key={opt.value}
              type="button"
              role="menuitemradio"
              aria-checked={isSelected}
              onClick={() => onPick(opt.value)}
              className={`flex h-11 w-full items-center gap-2 px-3.5 text-left transition-colors ${
                isSelected ? "bg-[#EEF2FF]" : "hover:bg-[#F1F5F9]"
              }`}
            >
              <span className="w-4 text-sm text-primary" aria-hidden="true">
                {isSelected ? "✓" : ""}
              </span>
              <span className="flex-1 text-sm text-black">{opt.label}</span>
              <span dir="rtl" lang="he" className={`${opt.sampleClass ?? ""} text-xl leading-none text-black`}>
                {opt.sample}
              </span>
            </button>
          );
        })}
      </div>
    )}
  </div>
);

const rowClass =
  "flex h-10 w-full items-center gap-2 px-3.5 text-left text-sm text-black transition-colors hover:bg-[#F1F5F9]";
const dividerClass = "my-1 border-t border-[#E2E8F0]";
const sectionLabelClass =
  "px-3.5 pb-0.5 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]";

const SettingsMenu = ({ isGuest = false, isSample = false, onGuestAuth, onExport }: {
  isGuest?: boolean;
  /** The sample study: like a guest's, but there is nothing to take along to an account. */
  isSample?: boolean;
  /** Keeps the guest's work for after they sign up or in. False when it couldn't. */
  onGuestAuth?: () => boolean;
  /** Opens the export window. Without it, export shows as coming soon. */
  onExport?: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const [flyout, setFlyout] = useState<Flyout>(null);
  const ref = useRef<HTMLDivElement>(null);

  const { isSignedIn, user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const unsaved = isGuest ? "Guest" : isSample ? "Sample" : null;
  const { hebrewFont, setHebrewFont, vocalization, setVocalization } = useUserPreferences();

  // Once per user: dim the page, open this menu and point at Sela Manual.
  const { announcing, dismiss: dismissAnnouncement } = useManualAnnouncement();
  useEffect(() => {
    if (!announcing) return;
    setOpen(true);
    setFlyout(null);
  }, [announcing]);

  const close = () => {
    setOpen(false);
    setFlyout(null);
    if (announcing) dismissAnnouncement();
  };
  const leaveToAuth = (event: React.MouseEvent) => {
    if (onGuestAuth?.() === false &&
      !window.confirm("This browser can’t keep your study while you sign in, so it will be lost. Continue?")) {
      event.preventDefault();
    }
  };
  const toggleFlyout = (f: Exclude<Flyout, null>) => setFlyout((cur) => (cur === f ? null : f));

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, announcing]);

  const currentFontLabel =
    HEBREW_FONT_OPTIONS.find((o) => o.value === hebrewFont)?.label ?? HEBREW_FONT_OPTIONS[0].label;
  const currentVocalization =
    VOCALIZATION_OPTIONS.find((o) => o.value === vocalization) ?? VOCALIZATION_OPTIONS[0];
  // Short value labels for the menu row; the flyout uses the full labels.
  const vocalizationShort: Record<string, string> = { full: "Full", niqqud: "Niqqud", consonants: "Consonants" };

  const name = user?.fullName || user?.username || "";
  const email = user?.primaryEmailAddress?.emailAddress || "";

  return (
    <div className="relative" ref={ref}>
      {/* The manual is portaled to the page, so it stays open when this menu closes. */}
      <HelpManualHost />

      {/* The announcement dims the page behind the menu; a click on it dismisses. */}
      {announcing && open && (
        <div
          data-testid="manual-announcement-dim"
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/60"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={close}
        />
      )}
      {/* Profile photo opens the menu (generic person icon when signed out).
          In a guest or sample study a "not saved" button takes its place. */}
      {unsaved ? (
        <button
          type="button"
          aria-label={`${unsaved} study, not saved. Open settings`}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => (open ? close() : setOpen(true))}
          className={`flex h-9 items-center gap-2 whitespace-nowrap rounded-full border border-[#F59E0B] bg-[#FEF3C7] px-3 text-sm font-medium text-[#92400E] transition-shadow ${
            open ? "ring-2 ring-[#F59E0B] ring-offset-2" : "hover:ring-2 hover:ring-[#FCD34D] hover:ring-offset-1"
          }`}
        >
          <LuCloudOff size={16} aria-hidden="true" />
          {unsaved} · Not saved
        </button>
      ) : (
      <button
        type="button"
        aria-label="Account and settings"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className={`${announcing && open ? "relative z-50" : ""} flex h-9 w-9 items-center justify-center overflow-hidden rounded-full transition-shadow ${
          open ? "ring-2 ring-primary ring-offset-2" : "hover:ring-2 hover:ring-[#D9D9D9] hover:ring-offset-1"
        } ${isSignedIn && user ? "" : "bg-[#F2F2F2] text-[#64748B]"}`}
      >
        {isSignedIn && user ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <PersonIcon />
        )}
      </button>
      )}

      {open && (
        <div
          role="menu"
          aria-label="Settings"
          className="absolute right-0 top-full z-50 mt-2 w-[280px] rounded-[10px] border border-[#D9D9D9] bg-white py-1.5 shadow-lg"
        >
          {unsaved && (
            <>
              <div className="px-3.5 pb-3 pt-2">
                <p className="text-sm font-semibold text-black">
                  {isGuest ? "Sign in to save the study" : isSignedIn ? "Sample study" : "Sign in to create your own study"}
                </p>
                <p className="mt-1 text-sm text-[#475569]">
                  {isGuest
                    ? "What you’ve done here will be saved to your account. Otherwise it’s lost when you leave this page."
                    : "This is a sample study, so there’s nothing to save. Any changes you make here are not saved."}
                </p>
                {(isGuest || !isSignedIn) && (
                <div className="mt-3 flex gap-2">
                  <Link
                    href={isGuest ? guestAuthPath("/sign-up") : "/sign-up"}
                    onClick={leaveToAuth}
                    role="menuitem"
                    className="flex-1 rounded-full bg-primary px-3 py-2 text-center text-sm font-medium text-white transition hover:bg-opacity-90"
                  >
                    Sign up
                  </Link>
                  <Link
                    href={isGuest ? guestAuthPath("/sign-in") : "/sign-in"}
                    onClick={leaveToAuth}
                    role="menuitem"
                    className="flex-1 rounded-full border border-primary px-3 py-2 text-center text-sm font-medium text-primary transition hover:bg-primary hover:text-white"
                  >
                    Sign in
                  </Link>
                </div>
                )}
              </div>
              <div className={dividerClass} />
            </>
          )}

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
          <ChoiceRow
            label="Hebrew font"
            valueLabel={currentFontLabel}
            open={flyout === "font"}
            onToggle={() => toggleFlyout("font")}
            options={HEBREW_FONT_OPTIONS.map((o) => ({
              ...o,
              sample: SAMPLE_WORD,
              // Each sample is pinned to its own font so the options can be compared.
              sampleClass: `hebrew-font-sample-${o.value}`,
            }))}
            selected={hebrewFont}
            onPick={(v) => {
              setHebrewFont(v as typeof hebrewFont);
              setFlyout(null);
            }}
          />
          <ChoiceRow
            label="Vocalization"
            valueLabel={vocalizationShort[currentVocalization.value]}
            open={flyout === "vocalization"}
            onToggle={() => toggleFlyout("vocalization")}
            options={VOCALIZATION_OPTIONS}
            selected={vocalization}
            onPick={(v) => {
              setVocalization(v as typeof vocalization);
              setFlyout(null);
            }}
          />

          <div className={dividerClass} />
          {onExport ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                onExport();
              }}
              className={rowClass}
            >
              Export study…
            </button>
          ) : (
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
          )}
          <div className="relative">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                openHelpManual();
              }}
              className={`${rowClass} ${announcing ? "bg-primary/10 font-semibold text-primary ring-2 ring-inset ring-primary" : ""}`}
            >
              <LuBookOpen size={16} aria-hidden="true" className={announcing ? "" : "text-[#64748B]"} />
              <span className="flex-1">Sela Manual</span>
              {/* Shown until MANUAL_NEW_BADGE_UNTIL, then it goes away by itself. */}
              {(announcing || isManualBadgeNew()) && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-white">New</span>
              )}
            </button>

            {announcing && (
              <div
                role="dialog"
                aria-labelledby="manual-announcement-title"
                className="absolute right-[calc(100%+18px)] top-1/2 w-[300px] -translate-y-1/2 rounded-xl bg-white p-4 text-left shadow-2xl"
              >
                {/* Arrow pointing at Sela Manual */}
                <span className="absolute -right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 bg-white" aria-hidden="true" />
                <div className="flex items-center gap-2 text-primary">
                  <LuBookOpen size={20} aria-hidden="true" />
                  <h3 id="manual-announcement-title" className="text-base font-semibold">
                    New: the Sela Manual
                  </h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-body">
                  Step-by-step help for every tool, with search. Open it here any time from this menu. The
                  ⓘ buttons in the toolbar and Smart Tools open the matching page.
                </p>
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={close}
                    className="rounded-lg px-3 py-1.5 text-sm font-medium text-body hover:bg-[#F1F5F9]"
                  >
                    Got it
                  </button>
                  <button
                    type="button"
                    autoFocus
                    onClick={() => {
                      close();
                      openHelpManual();
                    }}
                    className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    Open the manual
                  </button>
                </div>
              </div>
            )}
          </div>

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
