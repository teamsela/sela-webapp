'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";

import {
  DEFAULT_HEBREW_FONT,
  HEBREW_FONT_METADATA_KEY,
  HEBREW_FONT_STORAGE_KEY,
  HebrewFont,
  applyHebrewFont,
  isHebrewFont,
} from "@/lib/hebrewFont";
import { DEFAULT_VOCALIZATION, Vocalization, isVocalization } from "@/lib/vocalization";

// Per-user display preferences. Saved to the signed-in user's Clerk
// unsafeMetadata so they follow the user across all studies and devices, and
// cached in localStorage (also the only store for signed-out viewers).

const VOCALIZATION_STORAGE_KEY = "sela.vocalization";
const VOCALIZATION_METADATA_KEY = "vocalization";

type UserPreferences = {
  hebrewFont: HebrewFont;
  setHebrewFont: (font: HebrewFont) => void;
  vocalization: Vocalization;
  setVocalization: (mode: Vocalization) => void;
};

const UserPreferencesContext = createContext<UserPreferences>({
  hebrewFont: DEFAULT_HEBREW_FONT,
  setHebrewFont: () => {},
  vocalization: DEFAULT_VOCALIZATION,
  setVocalization: () => {},
});

export const useUserPreferences = () => useContext(UserPreferencesContext);

const readLocal = <T,>(key: string, guard: (v: unknown) => v is T): T | null => {
  try {
    const v = window.localStorage.getItem(key);
    return guard(v) ? v : null;
  } catch {
    return null;
  }
};

const writeLocal = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // storage unavailable — the in-memory choice still applies
  }
};

export function UserPreferencesProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, user } = useUser();
  const [hebrewFont, setFontState] = useState<HebrewFont>(DEFAULT_HEBREW_FONT);
  const [vocalization, setVocalizationState] = useState<Vocalization>(DEFAULT_VOCALIZATION);

  // Latest metadata we know of, so two quick changes don't overwrite each other.
  const metadataRef = useRef<Record<string, unknown>>({});

  // Local cache first (instant), then the account values once Clerk loads.
  useEffect(() => {
    const font = readLocal(HEBREW_FONT_STORAGE_KEY, isHebrewFont);
    if (font) setFontState(font);
    const voc = readLocal(VOCALIZATION_STORAGE_KEY, isVocalization);
    if (voc) setVocalizationState(voc);
  }, []);

  // Read the account's saved values once per signed-in user. Clerk hands out a
  // new `user` object on every refresh; re-reading on each one could put back
  // an older value over a choice the user has just made.
  const syncedUserIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user) return;
    if (syncedUserIdRef.current === user.id) return;
    syncedUserIdRef.current = user.id;
    const meta = (user.unsafeMetadata ?? {}) as Record<string, unknown>;
    metadataRef.current = meta;
    const font = meta[HEBREW_FONT_METADATA_KEY];
    if (isHebrewFont(font)) {
      setFontState(font);
      writeLocal(HEBREW_FONT_STORAGE_KEY, font);
    }
    const voc = meta[VOCALIZATION_METADATA_KEY];
    if (isVocalization(voc)) {
      setVocalizationState(voc);
      writeLocal(VOCALIZATION_STORAGE_KEY, voc);
    }
  }, [isLoaded, isSignedIn, user]);

  useEffect(() => {
    applyHebrewFont(hebrewFont);
  }, [hebrewFont]);

  const saveToAccount = useCallback(
    (key: string, value: string) => {
      if (!isSignedIn || !user) return;
      // Keep keys others saved on the account since (e.g. the dashboard's welcome).
      const next = { ...((user.unsafeMetadata ?? {}) as Record<string, unknown>), ...metadataRef.current, [key]: value };
      metadataRef.current = next;
      user
        .update({ unsafeMetadata: next })
        .catch((err) => console.error(`Failed to save preference "${key}"`, err));
    },
    [isSignedIn, user],
  );

  const setHebrewFont = useCallback(
    (font: HebrewFont) => {
      setFontState(font);
      writeLocal(HEBREW_FONT_STORAGE_KEY, font);
      saveToAccount(HEBREW_FONT_METADATA_KEY, font);
    },
    [saveToAccount],
  );

  const setVocalization = useCallback(
    (mode: Vocalization) => {
      setVocalizationState(mode);
      writeLocal(VOCALIZATION_STORAGE_KEY, mode);
      saveToAccount(VOCALIZATION_METADATA_KEY, mode);
    },
    [saveToAccount],
  );

  return (
    <UserPreferencesContext.Provider value={{ hebrewFont, setHebrewFont, vocalization, setVocalization }}>
      {children}
    </UserPreferencesContext.Provider>
  );
}
