import { currentUser } from '@clerk/nextjs/server';

import { fetchStudyById } from '@/lib/actions';
import { canViewStudyViaClassroom } from '@/lib/classroomActions';
import { tutorialInfo } from '@/lib/tutorials/catalog';

/*
  The browser-tab title for a study page. The title is sent before the page
  checks access, so a study's name is only shown to someone who may open it
  (its owner, anyone for a shared study, a member of a classroom it is shared
  into); everyone else, and any lookup
  that fails, gets "Not Found".
*/
export async function studyPageTitle(id: string): Promise<{ title: string }> {
  let studyName = "Not Found";
  try {
    const [study, user] = await Promise.all([fetchStudyById("rec_" + id), currentUser()]);
    const shared = study.public || study.model || study.scriptura || study.tutorial;
    const mayView =
      shared || user?.id === study.owner || (!!user && (await canViewStudyViaClassroom("rec_" + id)));
    if (study.name && study.owner && mayView) {
      // A tutorial goes by its catalog name (e.g. "Orientation").
      studyName = study.tutorial ? tutorialInfo({ ...study, name: study.name }).title : study.name;
    }
  } catch {
    // keep "Not Found"
  }
  return { title: studyName + " - Sela Bible Poetry" };
}
