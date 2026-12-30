import { useContext, useState, useRef, useEffect } from 'react';
import { FormatContext } from '../index';
import { ToolTip } from '../Toolbar/ToolbarButton';
import { LanguageMode, NonEnglishDisplayMode } from "@/lib/types";
import { updateMetadataInDb } from "@/lib/studyPersistence";

/*
  Two buttons, one for each side of the page: Hebrew on the left, English on
  the right, as in the parallel view. Both lit is parallel. Turning off the
  only one that is lit switches to the other, so there is always a text to
  read, and every view is one click away.

  A side with more than one text to choose from has an arrow that lists them.
  English has only the gloss for now.
*/
type Side = "hebrew" | "english";
const NAME: Record<Side, string> = { hebrew: "Hebrew", english: "English" };

const HEBREW_TEXTS = [
  { value: NonEnglishDisplayMode.Hebrew, label: "Hebrew OHB" },
  { value: NonEnglishDisplayMode.HebrewTransliteration, label: "Transliteration" },
];

const ONLY: Record<Side, LanguageMode> = { hebrew: LanguageMode.Hebrew, english: LanguageMode.English };

const Chevron = () => (
  <svg width="8" height="5" viewBox="0 0 10 6" className="opacity-60" aria-hidden="true">
    <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const LanguageSwitcher = () => {
  const {
    ctxStudyId,
    ctxLanguageMode,
    ctxSetLanguageMode,
    ctxStudyMetadata,
    ctxNonEnglishDisplayMode,
    ctxSetNonEnglishDisplayMode,
    ctxInViewMode,
  } = useContext(FormatContext);

  const [menuOpen, setMenuOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const save = () => {
    if (!ctxInViewMode) {
      updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
    }
  };

  const setMode = (mode: LanguageMode) => {
    if (mode === ctxLanguageMode) return;
    ctxStudyMetadata.lang = mode;
    ctxSetLanguageMode(mode);
  };

  const isOn = (side: Side) => ctxLanguageMode === LanguageMode.Parallel || ctxLanguageMode === ONLY[side];
  const other = (side: Side): Side => (side === "hebrew" ? "english" : "hebrew");

  const toggle = (side: Side) => {
    setMode(isOn(side) ? ONLY[other(side)] : LanguageMode.Parallel);
    save();
    setMenuOpen(false);
  };

  const chooseHebrewText = (value: NonEnglishDisplayMode) => {
    ctxStudyMetadata.nonEnglishDisplayMode = value;
    ctxSetNonEnglishDisplayMode(value);
    // Choosing a text also shows it.
    if (!isOn("hebrew")) setMode(LanguageMode.Parallel);
    save();
    setMenuOpen(false);
  };

  const whatClickDoes = (side: Side) => {
    if (!isOn(side)) return `Add ${NAME[side]}`;
    return ctxLanguageMode === LanguageMode.Parallel ? `Hide ${NAME[side]}` : `Switch to ${NAME[other(side)]}`;
  };

  // The same square as every toolbar button, arrow included.
  const renderSide = (side: Side, letter: string, hasMenu: boolean) => (
    <div className={`flex h-9 w-9 items-stretch rounded-md ${isOn(side) ? "bg-primary/10 text-primary" : ""}`}>
      <div className="group relative flex flex-1">
        <button
          type="button"
          data-tour={`lang-${NAME[side]}`}
          aria-label={NAME[side]}
          aria-pressed={isOn(side)}
          onClick={() => toggle(side)}
          className={`flex flex-1 items-center justify-center rounded-md text-lg font-medium leading-none hover:text-primary ${hasMenu ? "pl-1" : ""}`}
        >
          {letter}
        </button>
        {!menuOpen && <ToolTip wrap text={whatClickDoes(side)} />}
      </div>
      {hasMenu && (
        <button
          type="button"
          data-tour={`lang-chevron-${NAME[side]}`}
          title="Show the Hebrew text or a transliteration"
          aria-label={`${NAME[side]} text options`}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className="flex w-3.5 shrink-0 items-center rounded-md pl-0.5 hover:text-primary"
        >
          <Chevron />
        </button>
      )}
    </div>
  );

  return (
    <div className="relative" ref={ref} data-tour="language-switcher">
      <div role="group" aria-label="Language" className="flex items-center gap-1 max-[1420px]:gap-0.5">
        {renderSide("hebrew", "א", true)}
        {renderSide("english", "A", false)}
      </div>

      {menuOpen && (
        <div data-tour="language-dropdown" className="absolute right-0 top-full z-50 mt-1 min-w-[170px] rounded-md border border-stroke bg-white py-1 shadow-card">
          {HEBREW_TEXTS.map(({ value, label }) => (
            <button
              key={label}
              type="button"
              onClick={() => chooseHebrewText(value)}
              className={`block w-full px-4 py-2 text-left text-sm transition-colors ${
                value === ctxNonEnglishDisplayMode ? "bg-primary/10 font-medium text-primary" : "hover:bg-whiter hover:text-primary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;
