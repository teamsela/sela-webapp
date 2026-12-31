import { useContext, createContext } from "react"
import { FormatContext } from ".."
import { useState, useEffect } from "react";
import { StanzaBlock } from './StanzaBlock';
import { READING_WIDTH } from './readingWidth';

export type PassageDisplayMode = "gloss" | "hebrew" | "transliteration";

export const LanguageContext = createContext({
  ctxIsHebrew: false,
  ctxDisplayMode: "gloss" as PassageDisplayMode,
})

/** The passage in one language. For both, see ParallelPassage. */
export const PassageBlock = ({ displayMode }: { displayMode: PassageDisplayMode }) => {

  const { ctxPassageProps, ctxWrapText, ctxStackStanzas } = useContext(FormatContext);

  const [isNarrow, setIsNarrow] = useState(false);
  const isHebrew = displayMode === "hebrew";
  const isNonEnglish = displayMode === "hebrew" || displayMode === "transliteration";

  //check window size of passage
  useEffect(() => {
    const primaryWindow = document.querySelector('#selaPassage')?.parentElement;
    if (!primaryWindow) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setIsNarrow(entry.contentRect.width < 1350);
      }
    });

    resizeObserver.observe(primaryWindow);

    return () => resizeObserver.disconnect();
  }, []);

  const languageContextValue = {
    ctxIsHebrew: isNonEnglish,
    ctxDisplayMode: displayMode,
  }

  // Stanzas sit side by side as columns in one row (read a stanza top to bottom,
  // then go to the next), unless the user stacks them; a lone stanza is laid
  // out the same either way. Wrapped, each side-by-side stanza limits its own
  // width (see StanzaBlock), and the row is centred when it all fits (the auto
  // margins are nothing when it doesn't).
  const isStacked = ctxStackStanzas && ctxPassageProps.stanzaProps.length > 1;
  const stanzaLayoutClass = isStacked
    ? `flex-col gap-2 ${ctxWrapText ? 'w-full min-w-0 mx-auto' : 'w-max min-w-full shrink-0'}`
    : `flex-row ${ctxWrapText ? 'w-full min-w-0 [&>:first-child]:ms-auto [&>:last-child]:me-auto' : 'max-w-[600px]'}`;
  const passageWidthClass = ctxWrapText
    ? `w-full min-w-0 ${isNonEnglish ? 'hbFont' : ''}`
    : isNonEnglish
    ? `hbFont ${isStacked ? 'w-[100%]' : 'w-[70%]'}`
    : 'w-[100%]';

  return (
    <LanguageContext.Provider value={languageContextValue}>
    <div id={`selaPassage_${displayMode}`} className={`${passageWidthClass} max-w-full flex relative px-2 py-4`}>
        <div className={`flex ${stanzaLayoutClass}`} style={isStacked && ctxWrapText ? { maxWidth: READING_WIDTH } : undefined}>
          {ctxPassageProps.stanzaProps.map((stanza) => (
            <StanzaBlock stanzaProps={stanza} key={stanza.stanzaId} />
          ))}
        </div>
    </div>
    </LanguageContext.Provider>
  )

}
