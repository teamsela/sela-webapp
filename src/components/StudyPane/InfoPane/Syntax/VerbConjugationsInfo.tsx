import { useId, useRef } from "react";
import { ManualHowTo } from "@/components/Help/ManualInfoDialog";
import { IconX } from "@tabler/icons-react";
import InfoButton from "../common/InfoButton";
import { INFO_BODY, INFO_HEADING, INFO_NOTE, InfoTitle } from "../common/infoModalStyles";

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
        className="ClickBlock max-h-[85vh] w-[calc(100%_-_2rem)] max-w-xl rounded-2xl bg-white p-0 shadow-2xl backdrop:bg-black/60 dark:bg-gray-900"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
      >
        <div className="relative p-6">
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-gray-200 hover:text-gray-900 focus-visible:outline-primary dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
            aria-label="Close"
          >
            <IconX size={18} stroke={2} />
          </button>
          <InfoTitle id={titleId}>Verb Conjugations</InfoTitle>
          <h4 className={INFO_HEADING}>Overview</h4>
          <p className={`mt-2 ${INFO_BODY}`}>
            This tool colors each verb by its conjugation to surface the text&apos;s movement in
            time and mood. Look for chains of one form (a run of imperfects describing what God
            continually does) and for shifts between forms, such as description turning into a
            call to praise (imperfect to imperative), which often mark strophe and stanza
            boundaries.
          </p>
          <ManualHowTo sectionId="verb-conjugations" />
          <h4 className={INFO_HEADING}>Legend</h4>
          <div className={`mt-2 space-y-1 ${INFO_BODY}`}>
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
          <h4 className={INFO_HEADING}>Notes</h4>
          <ul className={`mt-2 list-disc space-y-1.5 pl-5 ${INFO_NOTE}`}>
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
