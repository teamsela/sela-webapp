import { fetchPassageData } from '@/lib/actions';
import { getSampleStudy } from '@/lib/sampleStudyChoice';
import { openOnFirstLayer } from '@/lib/sampleStudy';
import StudyPane from "@/components/StudyPane";

import { Metadata } from "next";
export const metadata: Metadata = {
  title: "Demo - Sela Bible Poetry"
};

// Read on every visit: otherwise the page is made once, when the site is deployed, and
// neither the owner's later edits nor another choice of study would show.
export const dynamic = "force-dynamic";

export default async function DemoPage() {
  const result = await fetchPassageData((await getSampleStudy()).id);
  const study = { ...result.study, metadata: openOnFirstLayer(result.study.metadata) };

  return (
    <StudyPane passageData={{ ...result, study }} inViewMode={false} isDemo={true}/>
  );
}
