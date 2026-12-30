import { FormEvent, useEffect, useRef, useState } from 'react'
import { createStudy } from '@/lib/actions';
import { parsePassageInfo } from '@/lib/utils';

interface NewStudyModalProps {
    open: boolean;
    setOpen: (arg: boolean) => void;
    /** Opens the chosen passage instead of creating a saved study (guests). */
    onStart?: (book: string, passage: string) => void;
    /** A line under the heading. */
    note?: string;
}

export default function NewStudyModal({ open, setOpen, onStart, note }: NewStudyModalProps) {

    const [passage, setPassage] = useState('');
    const [book, setBook] = useState('');
    const modal = useRef<any>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const [error, setError] = useState<string | null>(null)

    const onCancel = () => {
        setPassage("");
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

    async function onSubmit(event: FormEvent<HTMLFormElement>) {

        event.preventDefault();
        setIsLoading(true);
        setError(null); // Clear previous errors when a new request starts
        if (!book) {
            // parsePassageInfo throws without a book, which left the form stuck on "Loading..."
            setError("Choose a book");
            setIsLoading(false);
            return;
        }
        const passageInfo = parsePassageInfo(passage, book);
        if (passageInfo instanceof Error) {
            setError(passageInfo.message);
            setIsLoading(false);
            return;
        } else if (onStart) {
            // Stays open, showing "Loading...", until the study page replaces this one.
            onStart(book, passage);
            return;
        } else {
            setOpen(false);
            setPassage('');
        }
        try {
            createStudy(passage, book);
        } catch (e) {
            // Capture the error message to display to the user
            setError((e as Error).message);
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    }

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
                    Start a study...
                </h3>
                <span className="mx-auto mb-6 inline-block h-1 w-22.5 rounded bg-primary"></span>
                {note && <p className="text-body">{note}</p>}
                <form onSubmit={onSubmit}>
                    <div className='w-full py-4'>
                    {/* <label htmlFor='bookName'>Book</label> */}
                    <select 
                        id='bookName'
                        value={book}
                        onChange={e => { setBook(e.target.value)} }
                        name="book"
                        className="w-full rounded-lg border-[2px] border-primary bg-transparent px-5 py-3 text-black outline-none transition focus:border-primary active:border-primary disabled:cursor-default disabled:bg-whiter dark:bg-form-input dark:text-white"
                    >
                        <option value={""}>--Book--</option>
                        <option value="genesis">Genesis</option>
                        <option value="exodus">Exodus</option>
                        <option value="leviticus">Leviticus</option>
                        <option value="numbers">Numbers</option>
                        <option value="deuteronomy">Deuteronomy</option>
                        <option value="joshua">Joshua</option>
                        <option value="judges">Judges</option>
                        <option value="ruth">Ruth</option>
                        <option value="1 samuel">1 Samuel</option>
                        <option value="2 samuel">2 Samuel</option>
                        <option value="1 kings">1 Kings</option>
                        <option value="2 kings">2 Kings</option>
                        <option value="1 chronicles">1 Chronicles</option>
                        <option value="2 chronicles">2 Chronicles</option>
                        <option value="ezra">Ezra</option>
                        <option value="nehemiah">Nehemiah</option>
                        <option value="esther">Esther</option>
                        <option value="job">Job</option>
                        <option value="psalms">Psalms</option>
                        <option value="proverbs">Proverbs</option>
                        <option value="ecclesiastes">Ecclesiastes</option>
                        <option value="songs">Song of Solomon</option>
                        <option value="isaiah">Isaiah</option>
                        <option value="jeremiah">Jeremiah</option>
                        <option value="lamentations">Lamentations</option>
                        <option value="ezekiel">Ezekiel</option>
                        <option value="daniel">Daniel</option>
                        <option value="hosea">Hosea</option>
                        <option value="joel">Joel</option>
                        <option value="amos">Amos</option>
                        <option value="obadiah">Obadiah</option>
                        <option value="jonah">Jonah</option>
                        <option value="micah">Micah</option>
                        <option value="nahum">Nahum</option>
                        <option value="habakkuk">Habakkuk</option>
                        <option value="zephaniah">Zephaniah</option>
                        <option value="haggai">Haggai</option>
                        <option value="zechariah">Zechariah</option>
                        <option value="malachi">Malachi</option>
                    </select>
                    </div>

                    <input
                        type="text"
                        min={2}
                        max={50}
                        value={passage}
                        onChange={e => { setPassage(e.target.value) }}
                        name="passage"
                        id="passage"
                        placeholder="23:1-5"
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
                                className="block w-full rounded border border-primary bg-primary p-3 text-center font-medium text-white transition hover:bg-opacity-90"
                            >
                                {isLoading ? 'Loading...' : 'OK'}
                            </button>
                        </div>
                    </div>
                </form>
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

