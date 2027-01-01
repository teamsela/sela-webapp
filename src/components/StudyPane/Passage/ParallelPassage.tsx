import React, { useContext } from "react";

import { FormatContext } from "..";
import { LanguageContext } from "./PassageBlock";
import { LANGUAGE_GAP } from "./ParallelHeading";
import { PARALLEL_MIN_WIDTH, PARALLEL_WIDTH, parallelProseWidth } from "./readingWidth";
import { passageVerses } from "@/lib/passageVerses";
import { StanzaBlock } from "./StanzaBlock";

/*
  Hebrew and English side by side. Each stanza and strophe is one box across
  both languages, with one heading and one set of buttons.

  The passage is a grid with a column for each language. Every box and verse
  inside it is a subgrid, so the columns run straight down the page through all
  of them, and a verse starts at the same height in both languages because it is
  one row. The in-text counts sit to the left of the strophes (ParallelCounts).
*/

// The boxes themselves are laid out as in the English view, so the buttons stay
// where they are on switching to parallel. Each verse sets its own languages.
const BOX_LANGUAGE = { ctxIsHebrew: false, ctxDisplayMode: "gloss" as const };

/** How the two languages share the width: any two numbers in the right ratio. */
export type ColumnSplit = { hebrew: number; english: number };
/** Hebrew's share of the room for prose where poetry sets the columns' widths, what of the width is not room, and how wide the poetry makes each column. */
export type ProseSplit = { share: number; frame: number; poetry: { hebrew: number; english: number } };

export const ParallelPassage = ({ gridRef, split, prose }: {
  gridRef: (node: HTMLDivElement | null) => void;
  /** The columns' shares when the passage fits the screen. */
  split: ColumnSplit;
  /** Where there is poetry, each column is as wide as its longest line, prose no wider than this. */
  prose: ProseSplit;
}) => {
  const { ctxPassageProps, ctxWrapText } = useContext(FormatContext);

  const columns = [
    ctxWrapText ? `minmax(0, ${split.hebrew}fr)` : "auto",
    ctxWrapText ? `minmax(0, ${split.english}fr)` : "auto",
  ].join(" ");

  const verses = passageVerses(ctxPassageProps.stanzaProps);

  return (
    <LanguageContext.Provider value={BOX_LANGUAGE}>
      <div className={`relative px-2 py-4 ${ctxWrapText ? "w-full min-w-0 mx-auto" : "w-fit max-w-none shrink-0"}`} style={ctxWrapText ? { maxWidth: PARALLEL_WIDTH } : undefined}>
        <div
          ref={gridRef}
          id="selaPassage_parallel"
          className={`grid gap-y-2 ${ctxWrapText ? "w-full" : "w-max"}`}
          style={{
            gridTemplateColumns: columns,
            columnGap: LANGUAGE_GAP,
            minWidth: ctxWrapText ? undefined : PARALLEL_MIN_WIDTH,
            "--prose-hebrew": parallelProseWidth(prose.share, prose.frame, prose.poetry.hebrew, prose.poetry.english),
            "--prose-english": parallelProseWidth(1 - prose.share, prose.frame, prose.poetry.english, prose.poetry.hebrew),
          } as React.CSSProperties}
        >
          {ctxPassageProps.stanzaProps.map((stanza, index) => (
            <StanzaBlock key={stanza.stanzaId} stanzaProps={stanza} index={index} passageVerses={verses} />
          ))}
        </div>
      </div>
    </LanguageContext.Provider>
  );
};
