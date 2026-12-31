"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import Loader from "@/components/common/Loader";
import { saveGuestStudy } from "@/lib/actions";
import { clearGuestWork, readGuestWork } from "@/lib/guestStudy";

/*
  Where a guest lands after signing up or in from their study: stores the kept
  work as a study of theirs and opens it. Not a public route, so a signed-out
  visitor is sent to sign in and then returned here.
*/
export default function SaveGuestStudyPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const save = useCallback(async () => {
    if (savingRef.current) return;
    const work = readGuestWork();
    if (!work) {
      router.replace("/dashboard/home");
      return;
    }
    savingRef.current = true;
    setError(null);
    const result = await saveGuestStudy(work).catch(() => null);
    if (result && "id" in result) {
      clearGuestWork();
      router.replace(`/study/${result.id}/edit`);
      return;
    }
    // The work stays in the browser, so it can be tried again.
    savingRef.current = false;
    setError(result?.message ?? "Your study could not be saved.");
  }, [router]);

  useEffect(() => { void save(); }, [save]);

  if (!error) return <Loader />;
  return (
    <main className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
      <p role="alert" className="text-black">{error}</p>
      <p className="text-sm text-body">Your work is still in this tab. Keep it open and try again.</p>
      <button type="button" onClick={() => void save()} className="rounded-full bg-primary px-6 py-2 font-medium text-white hover:bg-opacity-90">
        Try again
      </button>
      <Link href="/dashboard/home" className="text-sm text-primary">Go to my studies</Link>
    </main>
  );
}
