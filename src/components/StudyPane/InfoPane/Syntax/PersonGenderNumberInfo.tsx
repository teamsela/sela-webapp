import { useId, useRef } from "react";
import { ManualHowTo } from "@/components/Help/ManualInfoDialog";
import { IconX } from "@tabler/icons-react";
import InfoButton from "../common/InfoButton";
import { INFO_BODY, INFO_HEADING, INFO_NOTE, InfoTitle } from "../common/infoModalStyles";

const PersonGenderNumberInfo = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <InfoButton
        label="About Person, Gender, Number"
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
          <InfoTitle id={titleId}>Person, Gender, Number</InfoTitle>
          <h4 className={INFO_HEADING}>Overview</h4>
          <p className={`mt-2 ${INFO_BODY}`}>
            This tool highlights every word carrying grammatical person (verb conjugation, imperative,
            pronominal suffix, or independent pronoun) to surface person and number shifts,
            a structural device in Hebrew poetry that often marks strophe and stanza boundaries.
            Common patterns include address shifting between speaker and community
            (&quot;I will praise&quot; to &quot;let us praise&quot;), and address to YHWH shifting
            from direct (&quot;you&quot;) to descriptive (&quot;he&quot;), a classic hymnic pivot.
          </p>
          <ManualHowTo sectionId="pgn" />
          <h4 className={INFO_HEADING}>Legend</h4>
          <div className={`mt-2 space-y-1 ${INFO_BODY}`}>
            <p>Each code is Person, Gender, Number.</p>
            <p>Person: 1st (speaker), 2nd (addressee), 3rd (other)</p>
            <p>Gender: m (masculine), f (feminine), c (common, unmarked for gender)</p>
            <p>Number: s (singular), p (plural)</p>
            <p>
              For example, 2ms means 2nd person, masculine, singular:
              &quot;you,&quot; addressing one person.
            </p>
          </div>
          <h4 className={INFO_HEADING}>Notes</h4>
          <ul className={`mt-2 list-disc space-y-1.5 pl-5 ${INFO_NOTE}`}>
            <li>
              Imperatives are included under 2nd person, since commands always address
              &quot;you&quot; (e.g., Imp-ms appears under 2ms).
            </li>
            <li>
              3cp (3rd person common plural, used in perfect verbs) is grouped with 3mp
              and may include feminine subjects.
            </li>
            <li>
              When a verb or imperative also carries a pronominal object suffix
              (e.g., &quot;he will bless us,&quot; &quot;praise him&quot;), the smart highlighter
              colors the word by subject only, to reflect who is acting rather than
              who is receiving the action.
            </li>
          </ul>
        </div>
      </dialog>
    </>
  );
};

export default PersonGenderNumberInfo;
