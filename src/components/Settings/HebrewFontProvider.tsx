'use client';

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";

import {
  DEFAULT_HEBREW_FONT,
  HEBREW_FONT_METADATA_KEY,
  HebrewFont,
  applyHebrewFont,
  cacheHebrewFont,
  isHebrewFont,
  readCachedHebrewFont,
} from "@/lib/hebrewFont";

type HebrewFontContextValue = {
  hebrewFont: HebrewFont;
  setHebrewFont: (font: HebrewFont) => void;
};

const HebrewFontContext = createContext<HebrewFontContextValue>({
  hebrewFont: DEFAULT_HEBREW_FONT,
  setHebrewFont: () => {},
});

export const useHebrewFont = () => useContext(HebrewFontContext);

export function HebrewFontProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, user } = useUser();
  const [hebrewFont, setFontState] = useState<HebrewFont>(DEFAULT_HEBREW_FONT);

  // Local cache first (instant), then the account value once Clerk loads.
  useEffect(() => {
    const cached = readCachedHebrewFont();
    if (cached) setFontState(cached);
  }, []);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user) return;
    const saved = (user.unsafeMetadata as Record<string, unknown> | undefined)?.[HEBREW_FONT_METADATA_KEY];
    if (isHebrewFont(saved)) {
      setFontState(saved);
      cacheHebrewFont(saved);
    }
  }, [isLoaded, isSignedIn, user]);

  useEffect(() => {
    applyHebrewFont(hebrewFont);
  }, [hebrewFont]);

  const setHebrewFont = useCallback(
    (font: HebrewFont) => {
      setFontState(font);
      cacheHebrewFont(font);
      if (isSignedIn && user) {
        user
          .update({ unsafeMetadata: { ...user.unsafeMetadata, [HEBREW_FONT_METADATA_KEY]: font } })
          .catch((err) => console.error("Failed to save Hebrew font preference", err));
      }
    },
    [isSignedIn, user],
  );

  return (
    <HebrewFontContext.Provider value={{ hebrewFont, setHebrewFont }}>
      {children}
    </HebrewFontContext.Provider>
  );
}
