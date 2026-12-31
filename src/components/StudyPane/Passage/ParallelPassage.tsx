import React, { useContext } from "react";

import { FormatContext } from "..";
import { LanguageContext } from "./PassageBlock";
import { COUNT_COLUMN, languageGap } from "./ParallelHeading";
import { PARALLEL_READING_WIDTH } from "./readingWidth";
import { StanzaBlock } from "./StanzaBlock";

/*
  Hebrew and English side by side. Each stanza and strophe is one box across
  both languages, with one heading and one set of buttons.

  The passage is a grid with a column for each language (and one between them
  for the in-text counts). Every box and verse inside it is a subgrid, so the
  columns run straight down the page through all of them, and a verse starts at
  the same height in both languages because it is one row.
*/

// The boxes themselves are laid out as in the English view, so the buttons stay
// where they are on switching to parallel. Each verse sets its own languages.
const BOX_LANGUAGE = { ctxIsHebrew: false, ctxDisplayMode: "gloss" as const };

/** How the two languages share the width: any two numbers in the right ratio. */
export type ColumnSplit = { hebrew: number; english: number };

export const ParallelPassage = ({ gridRef, split }: {
  gridRef: (node: HTMLDivElement | null) => void;
  /** Used when text wraps; otherwise each column is as wide as its longest line. */
  split: ColumnSplit;
}) => {
  const { ctxPassageProps, ctxWrapText, ctxInTextCounterOn } = useContext(FormatContext);

  const columns = [
    ctxWrapText ? `minmax(0, ${split.hebrew}fr)` : "auto",
    ...(ctxInTextCounterOn ? [COUNT_COLUMN] : []),
    ctxWrapText ? `minmax(0, ${split.english}fr)` : "auto",
  ].join(" ");

  // One WORDS/UNITS label, on the first stanza that is open.
  const labelledStanza = ctxPassageProps.stanzaProps.find((stanza) => stanza.metadata?.expanded ?? true);

  return (
    <LanguageContext.Provider value={BOX_LANGUAGE}>
      <div className={`relative px-2 py-4 ${ctxWrapText ? "w-full min-w-0 mx-auto" : "w-fit max-w-none shrink-0"}`} style={ctxWrapText ? { maxWidth: PARALLEL_READING_WIDTH } : undefined}>
        <div
          ref={gridRef}
          id="selaPassage_parallel"
          className={`grid gap-y-2 ${ctxInTextCounterOn ? "gap-x-3" : "gap-x-8"} ${ctxWrapText ? "w-full" : "w-max min-w-[600px]"}`}
          style={{ gridTemplateColumns: columns, "--language-gap": languageGap(ctxInTextCounterOn) } as React.CSSProperties}
        >
          {ctxPassageProps.stanzaProps.map((stanza) => (
            <StanzaBlock
              key={stanza.stanzaId}
              stanzaProps={stanza}
              showCounterLabel={ctxInTextCounterOn && stanza === labelledStanza}
            />
          ))}
        </div>
      </div>
    </LanguageContext.Provider>
  );
};
