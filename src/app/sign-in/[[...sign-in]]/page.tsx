'use client';

import { SignIn } from '@clerk/nextjs';
import React, {useState, useEffect} from "react";
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import NewStudyModal from '@/components/Modals/NewStudy'
import { guestStudyPath } from '@/lib/guestStudy'

// Same look as the Smart Highlight button in the study tools.
const studyButtonClass =
  "inline-flex w-full items-center justify-center rounded-full bg-primary px-8 py-4 text-center font-medium text-white transition hover:bg-opacity-90"

export default function SignInPage() {
  const router = useRouter()
  const [isMobile, setIsMobile] = useState(false)
  const [guestStudyOpen, setGuestStudyOpen] = useState(false)
   
  //choose the screen size 
  const handleResize = () => {
    if (window.innerWidth < 640) {
      setIsMobile(true);
    } else {
      setIsMobile(false);
    }
  }

    // create an event listener
    useEffect(() => {
      window.addEventListener("resize", handleResize)
    })
    return (
      <main>
        <div className={`min-h-screen justify-center items-center ${isMobile? "flex-row" : "flex"} `}>
          <Image src="/images/digging-for-gems.png" width={0} height={0} sizes="100vw" alt="Bible Poetry Logo" style={{marginRight: 100}} className={`w-2/5 ${isMobile ? "ml-30 my-10" : ""}`} />
          <div className="flex w-full flex-1 flex-col items-center gap-2 px-8 sm:max-w-md">
            <SignIn />
            <div className="mt-6 flex w-full max-w-[25rem] flex-col gap-3 pb-6">
              <button type="button" onClick={() => setGuestStudyOpen(true)} className={studyButtonClass}>
                Start a New Study as a Guest
              </button>
              <Link href="/demo" className={studyButtonClass}>
                Demo Study of Psalm 1
              </Link>
            </div>
          </div>
        </div>
        <NewStudyModal
          open={guestStudyOpen}
          setOpen={setGuestStudyOpen}
          onStart={(book, passage) => router.push(guestStudyPath(book, passage))}
          note="You’re not signed in, so nothing in this study will be saved."
        />
      </main>
    );
}