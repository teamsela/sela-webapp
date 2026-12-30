import { StudyData } from "./data";
import { parsePassageInfo } from "./utils";

/*
  Guest studies: a visitor without an account marks up a passage of their
  choice. The study exists only in the open page. It has no database row, so
  the book and passage live in the address (/guest?book=psalms&passage=23)
  and StudyPane skips every save.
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

export const createGuestStudy = (book: string, passage: string): StudyData => ({
  id: GUEST_STUDY_ID,
  name: "Guest Study",
  owner: undefined,
  book,
  passage,
  public: false,
  metadata: { words: {} },
  notes: "",
});
