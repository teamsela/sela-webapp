import { fetchPassageData } from '@/lib/actions';
import { DEMO_STUDY_ID } from '@/lib/data';
import { openOnFirstLayer } from '@/lib/sampleStudy';
import StudyPane from "@/components/StudyPane";

import { Metadata } from "next";
export const metadata: Metadata = {
  title: "Demo - Sela Bible Poetry"
};

export default async function DemoPage() {
  const result = await fetchPassageData(DEMO_STUDY_ID);
  const study = { ...result.study, metadata: openOnFirstLayer(result.study.metadata) };

  return (
    <StudyPane passageData={{ ...result, study }} inViewMode={false} isDemo={true}/>
  );
}
