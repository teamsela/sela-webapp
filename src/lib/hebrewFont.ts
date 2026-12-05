// User-level Hebrew font preference.
//
// The choice is applied by setting `data-hebrew-font` on <html>; globals.css
// maps that attribute to a font stack whose Hebrew face is limited (via
// unicode-range) to Hebrew code points, so English/transliteration text keeps
// the regular UI font.
//
// It is saved per user (Clerk unsafeMetadata) so it follows them across all
// studies and devices, and cached in localStorage so the page can apply it
// before React hydrates.

export type HebrewFont = "sbl" | "system";

export const DEFAULT_HEBREW_FONT: HebrewFont = "sbl";

export const HEBREW_FONT_OPTIONS: { value: HebrewFont; label: string }[] = [
  { value: "sbl", label: "SBL Hebrew" },
  { value: "system", label: "Sans-serif" },
];

export const HEBREW_FONT_STORAGE_KEY = "sela.hebrewFont";
export const HEBREW_FONT_METADATA_KEY = "hebrewFont";
export const HEBREW_FONT_ATTRIBUTE = "data-hebrew-font";

export function isHebrewFont(value: unknown): value is HebrewFont {
  return value === "sbl" || value === "system";
}

export function applyHebrewFont(font: HebrewFont) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute(HEBREW_FONT_ATTRIBUTE, font);
}

export function readCachedHebrewFont(): HebrewFont | null {
  try {
    const v = window.localStorage.getItem(HEBREW_FONT_STORAGE_KEY);
    return isHebrewFont(v) ? v : null;
  } catch {
    return null;
  }
}

export function cacheHebrewFont(font: HebrewFont) {
  try {
    window.localStorage.setItem(HEBREW_FONT_STORAGE_KEY, font);
  } catch {
    // storage unavailable (private mode etc.) — the in-memory choice still applies
  }
}

// Runs inline in <head> before first paint so a saved choice doesn't flash.
export const HEBREW_FONT_BOOT_SCRIPT = `try{var f=localStorage.getItem(${JSON.stringify(
  HEBREW_FONT_STORAGE_KEY,
)});if(f==="sbl"||f==="system")document.documentElement.setAttribute(${JSON.stringify(
  HEBREW_FONT_ATTRIBUTE,
)},f);}catch(e){}`;
