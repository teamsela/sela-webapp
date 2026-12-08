import { useId, useRef } from "react";
import { IconX } from "@tabler/icons-react";
import InfoButton from "../common/InfoButton";

const VerbConjugationsInfo = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <InfoButton
        label="About Verb Conjugations"
        onClick={() => dialogRef.current?.showModal()}
      />
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="ClickBlock max-h-[85vh] w-[calc(100%_-_2rem)] max-w-xl rounded-2xl bg-white p-0 text-gray-700 shadow-2xl backdrop:bg-black/60 dark:bg-gray-900 dark:text-gray-300"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
      >
        <div className="relative p-6">
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            className="absolute right-4 top-4 rounded-full p-2 hover:bg-gray-100 focus-visible:outline-primary dark:hover:bg-gray-800"
            aria-label="Close"
          >
            <IconX size={18} />
          </button>
          <h2 id={titleId} className="pr-10 text-lg font-bold">
            Verb Conjugations
          </h2>
          <h3 className="mt-4 font-semibold">Overview</h3>
          <p className="mt-2 text-sm leading-relaxed">
            This tool colors each verb by its conjugation to surface the poem&apos;s movement in
            time and mood. Look for chains of one form (a run of imperfects describing what God
            continually does) and for shifts between forms, such as description turning into a
            call to praise (imperfect to imperative), which often mark strophe and stanza
            boundaries.
          </p>
          <h3 className="mt-4 font-semibold">Legend</h3>
          <div className="mt-2 space-y-1 text-sm leading-relaxed">
            <p>Perfect: completed action (&quot;he made&quot;)</p>
            <p>Imperfect: ongoing, habitual, or future action (&quot;he gathers&quot;)</p>
            <p>
              Consecutive Imperfect and Consecutive Perfect: forms joined by ו that carry a
              sequence; they share the Perfect and Imperfect colors respectively
            </p>
            <p>Participle and Infinitive: verbal adjectives and nouns (&quot;the one who builds&quot;)</p>
            <p>
              Imperative, Cohortative, Jussive: commands and wishes (&quot;praise!&quot;,
              &quot;let me sing&quot;, &quot;let him reign&quot;), all in yellow
            </p>
          </div>
          <h3 className="mt-4 font-semibold">Disclaimer</h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed">
            <li>
              Jussive is left out of Smart Highlight by default. The jussive tag marks a shortened
              form that only some verbs have, not the meaning, so many tagged words are statements
              within an imperfect chain (e.g., &quot;he causes his wind to blow,&quot; Psalm 147:18)
              and stay with the imperfects. To color jussives with the commands and wishes, select
              Imperative, Cohortative, and Jussive, then press Smart Highlight.
            </li>
            <li>Cohortatives are counted under Cohortative only, not under Imperfect.</li>
          </ul>
        </div>
      </dialog>
    </>
  );
};

export default VerbConjugationsInfo;
