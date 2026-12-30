import { redirect } from 'next/navigation';
import { currentUser } from '@clerk/nextjs/server';

import { fetchBibleData } from '@/lib/actions';
import { createGuestStudy, readGuestPassage } from '@/lib/guestStudy';
import StudyPane from "@/components/StudyPane";

import { Metadata } from "next";
export const metadata: Metadata = {
  title: "Guest Study - Sela Bible Poetry"
};

export default async function GuestStudyPage({
  searchParams,
}: {
  searchParams: Promise<{ book?: string | string[]; passage?: string | string[] }>;
}) {
  const [params, user] = await Promise.all([searchParams, currentUser()]);

  // Signed-in users have real studies that save.
  if (user) redirect('/dashboard/home');

  const guestPassage = readGuestPassage(params);
  if (!guestPassage) redirect('/sign-in');

  const { book, passage } = guestPassage;
  const bibleData = await fetchBibleData(book, passage);

  return (
    <StudyPane
      // A different passage is a different study: start it clean.
      key={`${book} ${passage}`}
      passageData={{ study: createGuestStudy(book, passage), bibleData }}
      inViewMode={false}
      isGuest
    />
  );
}
