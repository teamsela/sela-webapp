import { useContext, useState, useRef, useEffect } from 'react';
import { FormatContext } from '../index';
import { ToolTip } from '../Toolbar/ToolbarButton';
import LanguageLetters from './LanguageLetters';
import { LanguageMode, NonEnglishDisplayMode } from "@/lib/types";
import { updateMetadataInDb } from "@/lib/studyPersistence";

/*
  Which text the page shows, in the order the page shows them: the left side
  (Hebrew), both side by side, or the right side (English). One is always lit.

  While a side is showing, an arrow on its button lists the texts it can show.
  English has only the gloss for now, so no arrow. The middle button never has
  one: it only shows both sides.
*/
const VIEWS = [
  { mode: LanguageMode.Hebrew, letters: "א", name: "Hebrew" },
  { mode: LanguageMode.Parallel, letters: "אA", name: "Hebrew and English" },
  { mode: LanguageMode.English, letters: "A", name: "English" },
];

const HEBREW_TEXTS = [
  { value: NonEnglishDisplayMode.Hebrew, label: "Hebrew OHB" },
  { value: NonEnglishDisplayMode.HebrewTransliteration, label: "Transliteration" },
];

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

  const showView = (mode: LanguageMode) => {
    setMenuOpen(false);
    if (mode === ctxLanguageMode) return;
    ctxStudyMetadata.lang = mode;
    ctxSetLanguageMode(mode);
    save();
  };

  const chooseHebrewText = (value: NonEnglishDisplayMode) => {
    setMenuOpen(false);
    ctxStudyMetadata.nonEnglishDisplayMode = value;
    ctxSetNonEnglishDisplayMode(value);
    save();
  };

  return (
    <div className="relative" ref={ref} data-tour="language-switcher">
      <div role="group" aria-label="Language" className="flex items-center gap-1 max-[1420px]:gap-0">
        {VIEWS.map(({ mode, letters, name }) => {
          const isOn = ctxLanguageMode === mode;
          const hasMenu = mode === LanguageMode.Hebrew && ctxLanguageMode !== LanguageMode.English;
          return (
            // The same square as every toolbar button, arrow included.
            <div key={mode} className={`flex h-9 w-9 items-stretch rounded-md ${isOn ? "bg-primary/10 text-primary" : ""}`}>
              <div className="group relative flex flex-1">
                <button
                  type="button"
                  data-tour={`lang-${LanguageMode[mode]}`}
                  aria-label={name}
                  aria-pressed={isOn}
                  onClick={() => showView(mode)}
                  className={`flex flex-1 items-center justify-center rounded-md text-xl leading-none hover:text-primary ${hasMenu ? "pl-1" : ""}`}
                >
                  <LanguageLetters letters={letters} />
                </button>
                {!menuOpen && <ToolTip wrap text={name} />}
              </div>
              {hasMenu && (
                <button
                  type="button"
                  data-tour={`lang-chevron-${LanguageMode[mode]}`}
                  title="Show the Hebrew text or a transliteration"
                  aria-label={`${name} text options`}
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex w-3.5 shrink-0 items-center rounded-md pl-0.5 hover:text-primary"
                >
                  <Chevron />
                </button>
              )}
            </div>
          );
        })}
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
