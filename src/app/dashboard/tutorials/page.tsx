import { Metadata } from "next";

import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { TutorialsLibrary } from "@/components/Tutorials/TutorialsLibrary";
import { fetchTutorialStudies } from "@/lib/actions";

export const metadata: Metadata = {
  title: "Tutorials | Sela Bible Poetry",
};

/* The dashboard's Tutorials: every tutorial, the first open (or the one in ?t=<id>). */
const TutorialsPage = async ({ searchParams }: { searchParams?: Promise<{ t?: string }> }) => {
  const sp = (await searchParams) ?? {};
  const tutorials = await fetchTutorialStudies();
  return (
    <>
      <Breadcrumb pageName="Tutorials" />
      <TutorialsLibrary tutorials={tutorials} openId={sp.t} />
    </>
  );
};

export default TutorialsPage;
