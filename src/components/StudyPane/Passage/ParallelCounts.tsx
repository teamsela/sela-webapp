import React from "react";

import { DEFAULT_BORDER_COLOR, DEFAULT_COLOR_FILL } from "../index";
import type { StropheProps } from "@/lib/data";
import { STROPHE_FRAME, stropheFrame } from "./frame";
import { CounterLabel, LineCount } from "./CounterStropheBlock";

/*
  The in-text counts in parallel: a column of plain boxes to the left of the
  strophes, as in a single language. The stanza leaves room for it with
  COUNT_ROOM. A strophe hangs its box of counts in that room, and each verse its
  number, so a count is always level with its verse however the text wraps.
*/

const WIDTH = 60;
const GAP = 6;
/** A stanza's side padding (px-2) and a strophe's (px-5) with its border. */
const STANZA_PADDING = 8;
const STROPHE_BORDER = 2;
const STROPHE_PADDING = 20;

/** The left padding of a stanza that shows counts. */
export const COUNT_ROOM = STANZA_PADDING + WIDTH + GAP;

/** The WORDS/UNITS label, level with the stanza's heading. */
export const ParallelCountLabel = () => (
  <div className="absolute top-[5px] flex justify-center" style={{ left: STANZA_PADDING, width: WIDTH }} aria-hidden="true">
    <CounterLabel />
  </div>
);

/** The box beside a strophe, which must be its positioned parent. */
export const ParallelCountBox = () => (
  <div
    data-count-box="true"
    aria-hidden="true"
    className={`absolute rounded border-2 ${STROPHE_FRAME}`}
    style={{
      top: -STROPHE_BORDER,
      bottom: -STROPHE_BORDER,
      right: `calc(100% + ${STROPHE_BORDER + GAP}px)`,
      width: WIDTH,
      background: DEFAULT_COLOR_FILL,
      ...stropheFrame(DEFAULT_BORDER_COLOR),
    }}
  />
);

/** The counts of one verse's row, which must be their positioned parent. */
export const ParallelCount = ({ lines }: { lines: StropheProps["lines"] }) => (
  <div
    data-count="true"
    className="absolute top-0"
    style={{ right: `calc(100% + ${STROPHE_PADDING + STROPHE_BORDER + GAP}px)`, width: WIDTH }}
  >
    {lines.map((line) => <LineCount key={line.words[0].wordId} line={line} />)}
  </div>
);
