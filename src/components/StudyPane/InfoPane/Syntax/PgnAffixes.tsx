import { useCallback, useContext, useEffect, useId, useMemo, useRef } from "react";
import { IconX } from "@tabler/icons-react";

import { WordProps } from "@/lib/data";
import { countPgnAffixWords, PGN_AFFIX_CHIPS, PgnAffixCode } from "@/lib/pgnAffixes";
import { LanguageMode } from "@/lib/types";

import { FormatContext } from "../..";
import AccordionToggleIcon from "../common/AccordionToggleIcon";
import InfoButton from "../common/InfoButton";
import { INFO_BODY, INFO_HEADING, INFO_NOTE, InfoTitle } from "../common/infoModalStyles";
import SyntaxLabel from "./SyntaxLabel";
import { PRESET_HIGHLIGHT_HINT, PRESET_HIGHLIGHT_HOW_TO } from "../common/presetHighlightCopy";

export const PGN_AFFIXES_TITLE = "PGN Hebrew Affixes";
export const PGN_AFFIXES_VISIBILITY_NOTE =
  "Highlights from this tool are only visible in the Hebrew text and transliteration, not in the default English display.";

const PgnAffixesInfo = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <InfoButton label="About PGN Hebrew Affixes" onClick={() => dialogRef.current?.showModal()} />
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
          <InfoTitle id={titleId}>{PGN_AFFIXES_TITLE}</InfoTitle>
          <h4 className={INFO_HEADING}>Overview</h4>
          <p className={`mt-2 ${INFO_BODY}`}>
            Hebrew marks person, gender and number with letters attached to the word: a verb&apos;s
            prefix and ending (<span lang="he">תִּשְׁמְרוּ</span>, &quot;you will keep&quot;), a
            pronominal suffix (<span lang="he">שְׁמוֹ</span>, &quot;his name&quot;), or an
            independent pronoun (<span lang="he">אֲנִי</span>). This tool colors just those letters,
            inside the word box. A verb can carry both its subject and its object, as in{" "}
            <span lang="he">יַרְבִּיצֵנִי</span>, &quot;he makes me lie down&quot;: the{" "}
            <span lang="he">י</span> is 3ms (he) and the <span lang="he">נִי</span> is 1cs (me).
            Highlight both chips to see both participants in one word.
          </p>
          <h4 className={INFO_HEADING}>How to use</h4>
          <p className={`mt-2 ${INFO_BODY}`}>{PRESET_HIGHLIGHT_HOW_TO}</p>
          <h4 className={INFO_HEADING}>Legend</h4>
          <div className={`mt-2 space-y-1 ${INFO_BODY}`}>
            <p>Each code is Person, Gender, Number.</p>
            <p>Person: 1st (speaker), 2nd (addressee), 3rd (other)</p>
            <p>Gender: m (masculine), f (feminine), c (common)</p>
            <p>Number: s (singular), p (plural)</p>
            <p>
              Solid color: the affix letters themselves. Framed: a form with no affix letter
              (3ms perfect <span lang="he">קָטַל</span>, imperative ms{" "}
              <span lang="he">שְׁמַע</span>): no ending, so the bare root is outlined as one unit,
              as many letters as the word keeps (<span lang="he">בָּא</span>, <span lang="he">לֵךְ</span>).
            </p>
          </div>
          <h4 className={INFO_HEADING}>Notes</h4>
          <ul className={`mt-2 list-disc space-y-1.5 pl-5 ${INFO_NOTE}`}>
            <li>{PGN_AFFIXES_VISIBILITY_NOTE}</li>
            <li>
              The Person, Gender, Number tool above colors whole word boxes, so it also works in
              English; use it to follow participants in the English display.
            </li>
            <li>
              Imperatives are counted as 2nd person. 3cp (the perfect&apos;s{" "}
              <span lang="he">־וּ</span>, &quot;they&quot;) has its own chip here.
            </li>
            <li>
              Letters are found from the word&apos;s morphology (Open Scriptures Hebrew Bible) and
              checked against its spelling; forms that cannot be matched are left unhighlighted.
              Counts are the number of words with highlighted letters.
            </li>
            <li>These highlights stay in the browser and are not saved with the study.</li>
          </ul>
        </div>
      </dialog>
    </>
  );
};

type Props = {
  words: WordProps[];
  isOpen: boolean;
  onToggle: () => void;
};

/**
 * Letter-level person/gender/number highlights, the Syntax counterpart of the
 * Sounds tab's distributions: chips select, Smart Highlight adds the selected
 * chips (or all chips when none are selected), Clear Highlight removes them.
 */
const PgnAffixes = ({ words, isOpen, onToggle }: Props) => {
  const {
    ctxLanguageMode,
    ctxSelectedPgnAffixCodes: selectedCodes,
    ctxSetSelectedPgnAffixCodes: setSelectedCodes,
    ctxHighlightedPgnAffixCodes: highlightedCodes,
    ctxSetHighlightedPgnAffixCodes: setHighlightedCodes,
    ctxPgnAffixHighlightEnabled: enabled,
    ctxSetPgnAffixHighlightEnabled: setEnabled,
    ctxSetSelectedSoundChipIds,
    ctxSetHighlightedSoundChipIds,
    ctxSetSoundHighlightEnabled,
    ctxSetSelectedLetterChipIds,
    ctxSetHighlightedLetterChipIds,
    ctxSetLetterHighlightEnabled,
  } = useContext(FormatContext);
  const panelId = useId();
  const sectionRef = useRef<HTMLDivElement>(null);

  const counts = useMemo(() => countPgnAffixWords(words), [words]);
  const availableCodes = useMemo(
    () => PGN_AFFIX_CHIPS.map(({ code }) => code).filter((code) => (counts.get(code) ?? 0) > 0),
    [counts],
  );

  const clearSelection = useCallback(() => setSelectedCodes([]), [setSelectedCodes]);

  // Like the Sounds distributions, clicking outside the section deselects.
  useEffect(() => {
    if (!selectedCodes.length) return;
    const handleClick = (event: MouseEvent) => {
      const target = event.target as Node;
      // Clicks inside an open dialog (the info popup) are not "outside".
      if ((target as Element).closest?.("dialog")) return;
      if (sectionRef.current && !sectionRef.current.contains(target)) clearSelection();
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [clearSelection, selectedCodes.length]);

  const toggleChip = (code: PgnAffixCode) => {
    setSelectedCodes(
      selectedCodes.includes(code)
        ? selectedCodes.filter((selected) => selected !== code)
        : [...selectedCodes, code],
    );
  };

  // Letter highlights share the Hebrew text with Sounds/Letters, so turning
  // this one on clears those (they do the same for each other).
  const clearOtherLetterTools = () => {
    ctxSetSelectedSoundChipIds([]);
    ctxSetHighlightedSoundChipIds([]);
    ctxSetSoundHighlightEnabled(false);
    ctxSetSelectedLetterChipIds([]);
    ctxSetHighlightedLetterChipIds([]);
    ctxSetLetterHighlightEnabled(false);
  };

  const highlightActive = enabled && selectedCodes.length === 0;

  const handleSmartHighlight = () => {
    if (selectedCodes.length > 0) {
      const current = enabled ? highlightedCodes : [];
      setHighlightedCodes([...new Set([...current, ...selectedCodes])]);
      setEnabled(true);
      setSelectedCodes([]);
      clearOtherLetterTools();
    } else if (enabled) {
      setHighlightedCodes([]);
      setEnabled(false);
    } else {
      setHighlightedCodes(availableCodes);
      setEnabled(true);
      clearOtherLetterTools();
    }
  };

  const englishOnly = ctxLanguageMode === LanguageMode.English;

  return (
    <div ref={sectionRef} className="ClickBlock mx-4 border-b border-stroke dark:border-strokedark">
      <div className="flex items-center gap-2 px-2 py-4">
        <button
          type="button"
          className="ClickBlock flex min-w-0 items-center gap-2 text-left text-sm font-medium md:text-base"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
        >
          <AccordionToggleIcon isOpen={isOpen} />
          <span className={isOpen ? "text-primary" : "text-black dark:text-white"}>
            {PGN_AFFIXES_TITLE}
          </span>
        </button>
        <PgnAffixesInfo />
      </div>
      {isOpen && (
        <div
          id={panelId}
          className="space-y-4 px-1 pb-4"
          onClick={(event) => {
            // Deselect chips when clicking blank space (not on a button).
            if (!(event.target as HTMLElement).closest("button")) clearSelection();
          }}
        >
          <p
            className={`mx-auto max-w-[25rem] rounded px-3 py-2 text-xs leading-5 ${
              englishOnly
                ? "border border-[#FFC300] bg-[#FFFCDF] text-black"
                : "text-body dark:text-bodydark"
            }`}
            role={englishOnly ? "status" : undefined}
          >
            {englishOnly
              ? "You are viewing English only. Switch to Hebrew or Parallel to see these highlights."
              : "Colors individual Hebrew letters. Visible in Hebrew and transliteration only, not in English."}
          </p>
          <p className="mx-auto max-w-[25rem] px-3 text-xs leading-5 text-body dark:text-bodydark">
            {PRESET_HIGHLIGHT_HINT}
          </p>
          <div
            className="mx-auto grid max-w-[25rem] gap-2"
            style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 8.25rem), 1fr))" }}
          >
            {PGN_AFFIX_CHIPS.map((chip) => {
              const count = counts.get(chip.code) ?? 0;
              const isHighlighted = enabled && highlightedCodes.includes(chip.code) && count > 0;
              return (
                <SyntaxLabel
                  key={chip.code}
                  label={chip.code}
                  gloss={chip.gloss}
                  wordCount={count}
                  palette={isHighlighted ? chip.palette : undefined}
                  isActive={false}
                  isSelected={selectedCodes.includes(chip.code)}
                  onToggleSelection={() => toggleChip(chip.code)}
                />
              );
            })}
          </div>
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={handleSmartHighlight}
              disabled={!highlightActive && availableCodes.length === 0}
              className={`ClickBlock inline-flex items-center justify-center gap-2.5 rounded-full px-8 py-4 text-center font-medium transition lg:px-8 xl:px-10 ${
                !highlightActive && availableCodes.length === 0
                  ? "cursor-not-allowed bg-slate-200 text-slate-500"
                  : highlightActive
                    ? "bg-slate-300 text-slate-800 hover:bg-slate-200"
                    : "bg-primary text-white hover:bg-opacity-90"
              }`}
              aria-pressed={highlightActive}
            >
              {highlightActive ? "Clear Highlight" : "Smart Highlight"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PgnAffixes;
