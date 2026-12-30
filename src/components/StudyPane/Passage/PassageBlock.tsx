import { useContext, createContext } from "react"
import { FormatContext } from ".."
import { useState, useEffect } from "react";
import { StanzaBlock } from './StanzaBlock';
import { CounterStanzaBlock } from './CounterStanzaBlock';
import { LanguageMode } from '@/lib/types';

export type PassageDisplayMode = "gloss" | "hebrew" | "transliteration" | "counter";

export const LanguageContext = createContext({
  ctxIsHebrew: false,
  ctxDisplayMode: "gloss" as PassageDisplayMode,
})

export const PassageBlock = ({
  displayMode,
  columnRef,
  sharedMinWidth,
  widthShare,
}: {
  displayMode: PassageDisplayMode;
  // Set by Passage on the two parallel language columns: a callback ref to the
  // stanza container (for measuring its natural width) and the shared min-width
  // to apply so both language columns are the same width and a strophe
  // heading wraps identically in each. Undefined for single-language columns.
  columnRef?: (node: HTMLDivElement | null) => void;
  sharedMinWidth?: number | null;
  /** Wrapped parallel text: this column's share of the screen's width. */
  widthShare?: number;
}) => {

  const { ctxPassageProps, ctxLanguageMode, ctxWrapText, ctxStackStanzas, ctxInTextCounterOn } = useContext(FormatContext);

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

  const isParallel = ctxLanguageMode == LanguageMode.Parallel;
  // Parallel stacks the stanzas. A single language sets them side by side as
  // columns in one row (read a stanza top to bottom, then go to the next),
  // unless the user stacks them; a lone stanza is laid out the same either way.
  // Wrapped, parallel shares the screen between the two languages (widthShare),
  // and each side-by-side stanza limits its own width (see StanzaBlock).
  const isStacked = !isParallel && ctxStackStanzas && ctxPassageProps.stanzaProps.length > 1;
  const stanzaLayoutClass = isParallel
    ? `flex-col gap-2 ${ctxWrapText ? 'w-full min-w-0' : 'w-fit max-w-none'}`
    : isStacked
    ? `flex-col gap-2 ${ctxWrapText ? 'w-full min-w-0' : 'w-max min-w-full shrink-0'}`
    : `flex-row ${ctxWrapText ? 'w-full min-w-0' : 'max-w-[600px]'}`;
  const sharesScreen = isParallel && ctxWrapText && displayMode !== "counter";
  const passageWidthClass = sharesScreen
    ? `basis-0 min-w-0 ${isNonEnglish ? 'hbFont' : ''}`
    : ctxWrapText && !isParallel
    ? `w-full min-w-0 ${isNonEnglish ? 'hbFont' : ''}`
    : isNonEnglish
    ? `hbFont ${isParallel ? 'w-fit max-w-none shrink-0' : isStacked ? 'w-[100%]' : 'w-[70%]'}`
    : isParallel ? 'w-fit max-w-none shrink-0' : 'w-[100%]';

  // The counter column auto-sizes (w-fit via passageWidthClass) to its widest
  // content — the one-line "Words" / "Units" label — so there is no dead space
  // and the count boxes fill to that width. shrink-0 keeps it from collapsing.
  const counterWrapperClass = displayMode === "counter"
    ? (ctxInTextCounterOn ? "shrink-0" : "hidden")
    : "";

  // The parallel counter column shows one WORDS/UNITS pill, on the first
  // expanded stanza (a collapsed first stanza would hide it). Side by side,
  // each stanza keeps its own.
  const firstExpandedStanzaIdx = ctxPassageProps.stanzaProps.findIndex(
    (stanza) => (stanza.metadata?.expanded ?? true) !== false
  );

  return (
    <LanguageContext.Provider value={languageContextValue}>
    {/* In parallel mode each column uses half the horizontal padding (px-1) so
        the gap between two adjacent columns is 8px instead of a doubled 16px; the
        parallel wrapper adds a matching px-1 so the outer edges stay at 8px too. */}
    <div id={`selaPassage_${displayMode}`} className={`${passageWidthClass} max-w-full flex relative ${isParallel ? 'px-1' : 'px-2'} py-4 ${counterWrapperClass}`} style={sharesScreen ? { flexGrow: 100 * (widthShare ?? 0.5) } : undefined}>
        {/* min-width equalizes the two parallel language columns. Both the
            measuring ref and the min-width live on THIS shrink-to-content (w-fit)
            container so measure and constraint use the same box (converges instead
            of drifting); its StanzaBlock children stretch, so the strophe boxes
            widen and a strophe heading wraps at the same width in both. */}
        <div ref={columnRef} className={`flex ${stanzaLayoutClass}`} style={sharedMinWidth ? { minWidth: sharedMinWidth } : undefined}>
        {
            displayMode === 'counter'
              ? ctxPassageProps.stanzaProps.map((stanza, stanzaIdx) => (
                  <CounterStanzaBlock
                    key={stanza.stanzaId}
                    stanzaProps={stanza}
                    showLabel={stanzaIdx === firstExpandedStanzaIdx}
                  />
                ))
              : ctxPassageProps.stanzaProps.map((stanza) => {
                  return (
                      <StanzaBlock
                        stanzaProps={stanza}
                        key={stanza.stanzaId}
                      />
                  )
                })
        }
        </div>
    </div>
    </LanguageContext.Provider>
  )

}
