import { useContext, useState, useRef, useEffect } from 'react';
import { FormatContext } from '../index';
import { ToolTip } from '../Toolbar/ToolbarButton';
import { LanguageMode, NonEnglishDisplayMode } from "@/lib/types";
import { updateMetadataInDb } from "@/lib/studyPersistence";

const LANGUAGE_TOOLTIP: Record<LanguageMode, string> = {
  [LanguageMode.English]: "English gloss",
  [LanguageMode.Parallel]: "English and Hebrew side by side",
  [LanguageMode.Hebrew]: "Hebrew",
};

type DropdownOption = { label: string; value?: NonEnglishDisplayMode };

const getDropdownOptions = (mode: LanguageMode): DropdownOption[] => {
  switch (mode) {
    case LanguageMode.English:
      return [{ label: "English Gloss" }];
    case LanguageMode.Parallel:
      return [
        { value: NonEnglishDisplayMode.Hebrew, label: "English Gloss / Hebrew OHB" },
        { value: NonEnglishDisplayMode.HebrewTransliteration, label: "English Gloss / Hebrew Transliteration" },
      ];
    case LanguageMode.Hebrew:
      return [
        { value: NonEnglishDisplayMode.Hebrew, label: "Hebrew OHB" },
        { value: NonEnglishDisplayMode.HebrewTransliteration, label: "Transliteration" },
      ];
  }
};

const Chevron = () => (
  <svg width="8" height="5" viewBox="0 0 10 6" className="opacity-60">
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

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSwitcherClick = (mode: LanguageMode) => {
    if (mode !== ctxLanguageMode) {
      ctxStudyMetadata.lang = mode;
      if (!ctxInViewMode) {
        updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
      }
      ctxSetLanguageMode(mode);
    }
  };

  const handleOptionClick = (opt: DropdownOption) => {
    if (opt.value !== undefined && opt.value !== ctxNonEnglishDisplayMode) {
      ctxStudyMetadata.nonEnglishDisplayMode = opt.value;
      if (!ctxInViewMode) {
        updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
      }
      ctxSetNonEnglishDisplayMode(opt.value);
    }
    setDropdownOpen(false);
  };

  // Clicking the label area: switch mode, close any open dropdown
  const handleMainClick = (mode: LanguageMode) => {
    handleSwitcherClick(mode);
    setDropdownOpen(false);
  };

  // Clicking the chevron area: switch mode if needed, then toggle dropdown
  const handleChevronClick = (mode: LanguageMode) => {
    handleSwitcherClick(mode);
    const opts = getDropdownOptions(mode);
    if (opts.length > 0) {
      setDropdownOpen((prev) => !prev);
    } else {
      setDropdownOpen(false);
    }
  };

  const options = getDropdownOptions(ctxLanguageMode);

  // Styled like the toolbar's buttons (see ToolbarButton): the one in use is lit.
  const renderLangButton = (mode: LanguageMode, label: string) => {
    const isActive = ctxLanguageMode === mode;
    return (
      <div className={`flex h-9 items-stretch rounded-md ${isActive ? "bg-primary/10 text-primary" : ""}`}>
        <div className="group relative flex">
          <button
            type="button"
            data-tour={`lang-${LanguageMode[mode]}`}
            aria-label={LANGUAGE_TOOLTIP[mode]}
            aria-pressed={isActive}
            onClick={() => handleMainClick(mode)}
            className="flex items-center rounded-md pl-1.5 pr-0.5 text-lg font-medium leading-none hover:text-primary"
          >
            {label}
          </button>
          {!dropdownOpen && <ToolTip wrap text={LANGUAGE_TOOLTIP[mode]} />}
        </div>
        <button
          type="button"
          data-tour={`lang-chevron-${LanguageMode[mode]}`}
          title={mode === LanguageMode.English ? undefined : "Show the Hebrew text or a transliteration"}
          aria-label={`${LANGUAGE_TOOLTIP[mode]}: text options`}
          aria-expanded={isActive && dropdownOpen}
          onClick={() => handleChevronClick(mode)}
          className="flex items-center rounded-md pl-0.5 pr-1 hover:text-primary"
        >
          <Chevron />
        </button>
      </div>
    );
  };

  return (
    <div className="relative" ref={ref} data-tour="language-switcher">
      <div role="group" aria-label="Language" className="flex items-center gap-0.5 max-[1420px]:gap-0">
        {renderLangButton(LanguageMode.English, "A")}
        {renderLangButton(LanguageMode.Parallel, "Aא")}
        {renderLangButton(LanguageMode.Hebrew, "א")}
      </div>

      {dropdownOpen && (
        <div data-tour="language-dropdown" className="absolute right-0 top-full z-50 mt-1 min-w-[280px] rounded-md border border-stroke bg-white py-1 shadow-card">
          {options.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => handleOptionClick(opt)}
              className={`block w-full px-4 py-2 text-left text-sm transition-colors ${
                (opt.value === ctxNonEnglishDisplayMode) || (ctxLanguageMode === LanguageMode.English)
                  ? "bg-primary/10 font-medium text-primary"
                  : "hover:bg-whiter hover:text-primary"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;
