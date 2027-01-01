"use client";

import { useEffect, useState } from "react";

import StudyPane from "@/components/StudyPane";
import type { WordProps } from "@/lib/data";
import { clearGuestWork, createGuestStudy, readGuestWork } from "@/lib/guestStudy";

/*
  A guest's study: new, unless they left this passage for the sign-in page
  and came back without signing in, which puts their work back.
*/
export default function GuestStudy({ book, passage, bibleData }: {
  book: string;
  passage: string;
  bibleData: WordProps[];
}) {
  // The guest layout shows its loader first, so this only runs in the browser.
  const [study] = useState(() => {
    const blank = createGuestStudy(book, passage, bibleData);
    const kept = readGuestWork();
    return kept?.book === book && kept.passage === passage
      ? { ...blank, metadata: kept.metadata, notes: kept.notes }
      : blank;
  });

  // Back in a guest study, so there is nothing waiting to be saved.
  useEffect(clearGuestWork, []);

  return <StudyPane passageData={{ study, bibleData }} inViewMode={false} isGuest />;
}
