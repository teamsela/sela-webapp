import type { LayerDef, StudyData, StudyMetadata, WordMap, WordProps } from "./data";
import { chapterStanzas } from "./newStudy";
import { parsePassageInfo } from "./utils";

/*
  Guest studies: a visitor without an account marks up a passage of their
  choice. The study exists only in the open page. It has no database row, so
  the book and passage live in the address (/guest?book=psalms&passage=23)
  and StudyPane skips every save. Signing up or in from the study can carry it
  into the account (see keepGuestWork).
*/
export const GUEST_STUDY_ID = "guest";

export const guestStudyPath = (book: string, passage: string): string =>
  `/guest?${new URLSearchParams({ book, passage: passage.trim() })}`;

/** The passage named in the address, or null when it isn't a valid one. */
export const readGuestPassage = (params: {
  book?: string | string[];
  passage?: string | string[];
}): { book: string; passage: string } | null => {
  const { book, passage } = params;
  if (typeof book !== "string" || typeof passage !== "string") return null;
  try {
    // Throws on an unknown book, returns an Error for a bad passage.
    if (parsePassageInfo(passage, book) instanceof Error) return null;
  } catch {
    return null;
  }
  return { book, passage: passage.trim() };
};

export const createGuestStudy = (book: string, passage: string, bibleData: WordProps[] = []): StudyData => ({
  id: GUEST_STUDY_ID,
  name: "Guest Study",
  owner: undefined,
  book,
  passage,
  public: false,
  metadata: { words: chapterStanzas(bibleData) },
  notes: "",
});

/*
  Carrying a guest study into an account. Sign up / Sign in in the guest menu
  keep the work in this tab's sessionStorage and send the visitor to /guest/save
  once they are signed in, which stores it as a study of theirs. Coming back to
  the guest page instead (the Back button) puts the work back.
*/
export const GUEST_SAVE_PATH = "/guest/save";
const GUEST_WORK_KEY = "sela.guest.study";

export type GuestWork = {
  book: string;
  passage: string;
  metadata: StudyMetadata;
  notes: string;
};

/** The sign-in or sign-up page, returning to where the kept work is saved. */
export const guestAuthPath = (page: "/sign-in" | "/sign-up"): string =>
  `${page}?${new URLSearchParams({ redirect_url: GUEST_SAVE_PATH })}`;

/** Returns false when the browser would not keep it (storage full or blocked). */
export const keepGuestWork = (work: GuestWork): boolean => {
  try {
    window.sessionStorage.setItem(GUEST_WORK_KEY, JSON.stringify(work));
    return true;
  } catch {
    return false;
  }
};

export const readGuestWork = (): GuestWork | null => {
  try {
    const work = JSON.parse(window.sessionStorage.getItem(GUEST_WORK_KEY) ?? "null");
    if (!work?.metadata?.words || typeof work.notes !== "string") return null;
    const guestPassage = readGuestPassage(work);
    return guestPassage && { ...guestPassage, metadata: work.metadata, notes: work.notes };
  } catch {
    return null;
  }
};

export const clearGuestWork = (): void => {
  try {
    window.sessionStorage.removeItem(GUEST_WORK_KEY);
  } catch {
    // Storage is blocked, so nothing was kept.
  }
};

/**
  Whether the study holds anything a guest would mind losing (not just zoom or
  language). `newLayers` and `newWords` are what a new study starts with.
*/
export const hasGuestWork = (metadata: StudyMetadata, notes: string, newLayers: LayerDef[], newWords: WordMap = {}): boolean =>
  [metadata.words, ...Object.values(metadata.layerWordMaps ?? {})].some((words) =>
    Object.entries(words ?? {}).some(([id, word]) => !["{}", JSON.stringify(newWords[Number(id)])].includes(JSON.stringify(word))),
  ) ||
  JSON.stringify(metadata.layerDefs ?? newLayers) !== JSON.stringify(newLayers) ||
  notes !== "";
