'use client';

import { SignIn } from '@clerk/nextjs';
import React, {useState, useEffect} from "react";
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import NewStudyModal from '@/components/Modals/NewStudy'
import { guestStudyPath } from '@/lib/guestStudy'

// The guest study is the main action, so it alone gets the primary blue. The
// sample study sits beside it, narrower and in a neutral outline.
const studyButtonClass =
  "inline-flex items-center justify-center rounded-full border py-4 text-center font-medium transition"
const guestButtonClass =
  `${studyButtonClass} flex-1 border-primary bg-primary px-2 text-sm text-white hover:bg-opacity-90 sm:px-3 sm:text-base`
const sampleButtonClass =
  `${studyButtonClass} shrink-0 whitespace-nowrap border-bodydark bg-white px-3 text-sm text-black hover:bg-gray lg:px-5`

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
      handleResize()
      window.addEventListener("resize", handleResize)
      return () => window.removeEventListener("resize", handleResize)
    }, [])
    return (
      <main>
        <div className={`min-h-screen justify-center items-center ${isMobile? "flex-row" : "flex"} `}>
          <Image src="/images/digging-for-gems.png" width={0} height={0} sizes="100vw" alt="Bible Poetry Logo" style={{marginRight: 100}} className={`w-2/5 ${isMobile ? "ml-30 my-10" : ""}`} />
          <div className="flex w-full flex-1 flex-col items-center gap-2 px-8 sm:max-w-md sm:px-4 lg:px-8">
            <SignIn />
            <div className="mt-6 flex w-full max-w-[25rem] gap-2 pb-6 lg:gap-3">
              <button type="button" onClick={() => setGuestStudyOpen(true)} className={guestButtonClass}>
                Start a Study as a Guest
              </button>
              <Link href="/demo" className={sampleButtonClass}>
                Sample Study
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