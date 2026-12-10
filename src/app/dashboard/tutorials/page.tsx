import { Metadata } from "next";

import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { TutorialDetail, TutorialList } from "@/components/Tutorials/TutorialsLibrary";
import { fetchTutorialStudies } from "@/lib/actions";

export const metadata: Metadata = {
  title: "Tutorials | Sela Bible Poetry",
};

/* The dashboard's Tutorials: the list, or one tutorial's own view (?t=<id>). */
const TutorialsPage = async ({ searchParams }: { searchParams?: Promise<{ t?: string }> }) => {
  const sp = (await searchParams) ?? {};
  const tutorials = await fetchTutorialStudies();
  const chosen = sp.t ? tutorials.find((t) => t.id === sp.t) : undefined;
  return (
    <>
      <Breadcrumb pageName="Tutorials" />
      {chosen ? <TutorialDetail tutorial={chosen} /> : <TutorialList tutorials={tutorials} />}
    </>
  );
};

export default TutorialsPage;
