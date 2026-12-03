import { notFound, redirect } from 'next/navigation';
import { currentUser } from '@clerk/nextjs/server';

import { fetchPassageData } from '@/lib/actions';
import { studyPageTitle } from '@/lib/studyPageTitle';
import StudyPane from "@/components/StudyPane";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return studyPageTitle(id);
}

export default async function StudyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const studyId = "rec_" + id;

  const [thisUser, result] = await Promise.all([
    currentUser(),
    fetchPassageData(studyId)
  ]);

  if (!result.study) {
    notFound();
  }

  /*
    Authorization check
    Only the owner has write access to this study. Any other user — including
    those opening a public / pre-marked / scriptura / tutorial study — is redirected to the
    read-only view page, which runs its own access check.
  */
  if (thisUser?.id != result.study.owner) {
    return redirect(`/study/${id}/view`);
  }

  return (
      <StudyPane passageData={result} inViewMode={false}/>
  );

}