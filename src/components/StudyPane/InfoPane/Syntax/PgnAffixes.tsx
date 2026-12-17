import { useCallback, useContext, useEffect, useId, useMemo, useRef } from "react";
import { ManualInfoButton } from "@/components/Help/ManualInfoDialog";

import { WordProps } from "@/lib/data";
import { countPgnAffixWords, PGN_AFFIX_CHIPS, PgnAffixCode } from "@/lib/pgnAffixes";
import { LanguageMode } from "@/lib/types";

import { FormatContext } from "../..";
import AccordionToggleIcon from "../common/AccordionToggleIcon";
import SyntaxLabel from "./SyntaxLabel";
import { PRESET_HIGHLIGHT_HINT } from "../common/presetHighlightCopy";

export const PGN_AFFIXES_TITLE = "PGN Hebrew Affixes";
export const PGN_AFFIXES_VISIBILITY_NOTE =
  "Highlights from this tool are only visible in the Hebrew text and transliteration, not in the default English display.";

const PgnAffixesInfo = () => (
  <ManualInfoButton sectionId="pgn-affixes" label="About PGN Hebrew Affixes" title={PGN_AFFIXES_TITLE} />
);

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
            className={`mx-auto max-w-[25rem] rounded px-3 text-xs leading-5 ${
              englishOnly
                ? "border border-[#FFC300] bg-[#FFFCDF] py-2 text-black"
                : "text-body dark:text-bodydark"
            }`}
            role={englishOnly ? "status" : undefined}
          >
            {englishOnly
              ? "You are viewing English only. Switch to Hebrew or Parallel to see these highlights."
              : `Hebrew and transliteration only. ${PRESET_HIGHLIGHT_HINT}`}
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
