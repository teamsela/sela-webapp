import { currentUser } from '@clerk/nextjs/server';

import { fetchStudyById } from '@/lib/actions';

/*
  The browser-tab title for a study page. The title is sent before the page
  checks access, so a study's name is only shown to someone who may open it
  (its owner, or anyone for a shared study); everyone else, and any lookup
  that fails, gets "Not Found".
*/
export async function studyPageTitle(id: string): Promise<{ title: string }> {
  let studyName = "Not Found";
  try {
    const [study, user] = await Promise.all([fetchStudyById("rec_" + id), currentUser()]);
    const shared = study.public || study.model || study.scriptura || study.tutorial;
    if (study.name && study.owner && (shared || user?.id === study.owner)) studyName = study.name;
  } catch {
    // keep "Not Found"
  }
  return { title: studyName + " - Sela Bible Poetry" };
}
