import { FormEvent, useEffect, useRef, useState } from 'react'
import { useAuth } from '@clerk/nextjs';
import Link from 'next/link';
import { cloneStudy } from '@/lib/actions';
import { StudyData } from '@/lib/data';

interface CloneStudyModalProps {
    originalStudy: StudyData;
    open: boolean;
    setOpen: (arg: boolean) => void;
}

export default function CloneStudyModal({ originalStudy, open, setOpen }: CloneStudyModalProps) {

    const [clonedStudyName, setClonedStudyName] = useState("Copy of " + originalStudy.name.trimEnd());
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const [error, setError] = useState<string | null>(null)

    const modal = useRef<any>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    
    const onCancel = () => {
        setClonedStudyName("");
        setOpen(false);
        setError(null);
    }

    // close if the esc key is pressed
    useEffect(() => {
      const keyHandler = ({ key }: KeyboardEvent) => {
        if (!open || key !== "Escape") return;
        setOpen(false);
      };
      document.addEventListener("keydown", keyHandler);
      return () => document.removeEventListener("keydown", keyHandler);
    });

    const { isLoaded, isSignedIn } = useAuth();

    async function onSubmit(event: FormEvent<HTMLFormElement>) {

        event.preventDefault();
        setIsLoading(true);
        setError(null); // Clear previous errors when a new request starts

        try {
            // On success the server action redirects to the new study; a
            // returned value is always an error message.
            const result = await cloneStudy(originalStudy, clonedStudyName);
            if (result?.message) {
                setError(result.message);
                return;
            }
            setClonedStudyName('');
            setOpen(false);
        } catch (e) {
            // A redirect surfaces as a thrown NEXT_REDIRECT; let Next handle it.
            const digest = (e as { digest?: string })?.digest;
            if (typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT')) throw e;
            setError((e as Error).message || 'This study could not be copied.');
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    }

    const signInHref =
        '/sign-in?redirect_url=' +
        encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/');

    return (
        <div
            className={`fixed left-0 top-0 z-999999 flex h-full min-h-screen w-full items-center justify-center bg-black/90 px-4 py-5 ${open ? "block" : "hidden"
                }`}
        >
            <div
                ref={modal}
                onFocus={() => setOpen(true)}
                className="w-full max-w-142.5 rounded-lg bg-white px-8 py-12 text-center dark:bg-boxdark md:px-17.5 md:py-15"
            >
                <h3 className="pb-2 text-xl font-bold text-black dark:text-white sm:text-2xl">
                    {isLoaded && !isSignedIn ? 'Copy to My Studies' : 'Rename your study to...'}
                </h3>
                <span className="mx-auto mb-6 inline-block h-1 w-22.5 rounded bg-primary"></span>
                {isLoaded && !isSignedIn ? (
                    <div className="flex flex-col items-center gap-4">
                        <p className="text-body">Sign in to copy this study to My Studies. Practice work isn’t kept when you leave this page, so you’ll start the copy fresh.</p>
                        <div className="flex w-full flex-wrap gap-3">
                            <button type="button" onClick={onCancel} className="flex-1 rounded border border-stroke bg-gray p-3 font-medium text-black">
                                Cancel
                            </button>
                            <Link href={signInHref} className="flex-1 rounded border border-primary bg-primary p-3 text-center font-medium text-white hover:bg-opacity-90">
                                Sign in
                            </Link>
                        </div>
                    </div>
                ) : (
                <form onSubmit={onSubmit}>
                    <input
                        ref={inputRef}
                        type="text"
                        min={2}
                        max={50}
                        defaultValue={clonedStudyName}
                        onChange={e => { setClonedStudyName(e.target.value) }}
                        name="studyName"
                        id="studyName"
                        className="w-full rounded-lg border-[2px] border-primary bg-transparent px-5 py-3 text-black outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:bg-form-input dark:text-white"
                    />

                    <div className="-mx-3 my-10 flex flex-wrap gap-y-4">
                        <div className="w-full px-3 2xsm:w-1/2">
                            <button type="reset"
                                onClick={() => {
                                    onCancel();
                                }}
                                className="block w-full rounded border border-stroke bg-gray p-3 text-center font-medium text-black transition hover:border-meta-1 hover:bg-meta-1 hover:text-white dark:border-strokedark dark:bg-meta-4 dark:text-white dark:hover:border-meta-1 dark:hover:bg-meta-1"
                            >
                                Cancel
                            </button>
                        </div>
                        <div className="w-full px-3 2xsm:w-1/2">
                            <button type="submit"
                                disabled={isLoading}
                                className="block w-full rounded border border-primary bg-primary p-3 text-center font-medium text-white transition hover:bg-opacity-90"
                            >
                                {isLoading ? 'Loading...' : 'OK'}
                            </button>
                        </div>
                    </div>
                </form>
                )}
                {error ?
                    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg relative">
                        <span className="block sm:inline">{error}</span>
                        <span className="absolute top-0 bottom-0 right-0 px-4 py-3">
                            <button onClick={()=>{setError(null)}}>
                                <svg className="fill-current h-6 w-6 text-red-500" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><title>Close</title><path d="M14.348 14.849a1.2 1.2 0 0 1-1.697 0L10 11.819l-2.651 3.029a1.2 1.2 0 1 1-1.697-1.697l2.758-3.15-2.759-3.152a1.2 1.2 0 1 1 1.697-1.697L10 8.183l2.651-3.031a1.2 1.2 0 1 1 1.697 1.697l-2.758 3.152 2.758 3.15a1.2 1.2 0 0 1 0 1.698z" /></svg>
                            </button>
                        </span>
                    </div> : <div></div>
                }
            </div>
     </div>

    )
}

