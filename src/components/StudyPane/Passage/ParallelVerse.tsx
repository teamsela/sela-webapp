import React from "react";

import type { StropheProps } from "@/lib/data";
import { LanguageContext, type PassageDisplayMode } from "./PassageBlock";
import { ParallelCount } from "./ParallelCounts";

type Line = StropheProps["lines"][number];

const ENGLISH = { ctxIsHebrew: false, ctxDisplayMode: "gloss" as const };
const HEBREW = {
  hebrew: { ctxIsHebrew: true, ctxDisplayMode: "hebrew" as const },
  transliteration: { ctxIsHebrew: true, ctxDisplayMode: "transliteration" as const },
};

/** One verse (or one line, with the counts on) in both languages: a row of the passage's grid. */
export const ParallelVerse = ({ lines, hebrewMode, showCount, wraps, renderLine }: {
  lines: Line[];
  hebrewMode: Extract<PassageDisplayMode, "hebrew" | "transliteration">;
  showCount: boolean;
  wraps: boolean;
  renderLine: (line: Line, language: "hebrew" | "english") => React.ReactNode;
}) => {
  // flow-root keeps the lines' margins inside the row. On a phone, a word wider than
  // its column scrolls inside it; the padding, cancelled by the margin, keeps the
  // scrolling area from cutting off the ring around a selected word at the column's edge.
  const cell = wraps ? "flow-root min-w-0 max-[639px]:-mx-3 max-[639px]:overflow-x-auto max-[639px]:px-3" : "flow-root";
  return (
    <div data-verse-row={lines[0].words[0].wordId} className="relative col-span-full grid grid-cols-[subgrid]">
      {showCount && <ParallelCount lines={lines} />}
      <div data-language="hebrew" className={`hbFont ${cell}`}>
        <LanguageContext.Provider value={HEBREW[hebrewMode]}>{lines.map((line) => renderLine(line, "hebrew"))}</LanguageContext.Provider>
      </div>
      <div data-language="english" className={cell}>
        <LanguageContext.Provider value={ENGLISH}>{lines.map((line) => renderLine(line, "english"))}</LanguageContext.Provider>
      </div>
    </div>
  );
};
