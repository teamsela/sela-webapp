'use client';

import { SignIn } from '@clerk/nextjs';
import React, {useState, useEffect} from "react";
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import NewStudyModal from '@/components/Modals/NewStudy'
import { guestStudyPath } from '@/lib/guestStudy'

// Signing in comes first, so these stay quieter than the yellow button in the
// Clerk card: its small rounded corners, and the dark gray of the logo.
const studyButtonClass =
  "inline-flex items-center justify-center rounded-md border px-4 py-2.5 text-center text-sm font-medium transition"
const guestButtonClass =
  `${studyButtonClass} flex-1 border-[#3D3839] bg-[#3D3839] text-white hover:bg-opacity-90`
const sampleButtonClass =
  `${studyButtonClass} shrink-0 whitespace-nowrap border-bodydark bg-white text-[#3D3839] hover:bg-gray`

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
                Continue as Guest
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
          note="You’re not signed in. To save your study, sign up or sign in from its top right menu."
        />
      </main>
    );
}