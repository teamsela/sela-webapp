import { Metadata } from "next";

import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { SecretTap } from "@/components/Tutorials/SecretTap";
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
      {/* Click the heading 7 times to preview a new account's welcome. */}
      <SecretTap>
        <Breadcrumb pageName="Tutorials" />
      </SecretTap>
      <TutorialsLibrary tutorials={tutorials} openId={sp.t} />
    </>
  );
};

export default TutorialsPage;
