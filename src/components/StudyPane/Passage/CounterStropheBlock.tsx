import { useContext } from "react";
import { FormatContext, DEFAULT_COLOR_FILL, DEFAULT_BORDER_COLOR } from "../index";
import { StropheProps } from "@/lib/data";
import { BoxDisplayStyle } from "@/lib/types";
import { countLineUnits, readStropheHeading } from "@/lib/counter";
import { VerseRow } from "./VerseRow";
import { StropheAlignContext, useHeadingDraftHeight } from "./stropheAlign";

// Vertical geometry of a single word cell, mirrored from WordBlock + StropheBlock
// so a count sits at exactly the same height as the word row beside it. The count
// isn't a real word box, so we reproduce the box's margins / padding / border /
// line-height (all transparent) and only show the number. This keeps the counter
// column in lockstep with the passage as the box-display mode changes (boxless
// removes padding + shrinks line-height; uniform pins every box to h-10).
const buildCellGeometry = (style: BoxDisplayStyle) => {
  const isNoBox = style === BoxDisplayStyle.noBox;
  const isUniform = style === BoxDisplayStyle.uniformBoxes;
  return {
    // renderWords() wrapper spacing
    wordWrapperClass: isNoBox ? "mt-0.5 mb-0.5" : "mt-1 mb-1",
    // WordBlock outer box (transparent, so only geometry shows through)
    boxStyle: {
      boxSizing: "border-box" as const,
      border: "2px solid transparent",
      padding: isNoBox ? "0px" : "2px",
      lineHeight: isNoBox ? "0.8" : "inherit",
    },
    // WordBlock inner text span
    innerClass: [
      "flex select-none items-center justify-center text-center leading-none text-base text-body",
      isNoBox ? "px-0 py-0.5" : "px-2 py-1",
      isUniform ? "h-10" : "",
    ].join(" "),
  };
};

/** The WORDS/UNITS label above the counts. Both words share one cell, so it keeps its width when the mode changes. */
export const CounterLabel = () => {
  const { ctxCounterMode } = useContext(FormatContext);
  const showsUnits = ctxCounterMode === "units";
  return (
    <span className="select-none rounded-sm bg-primary px-2.5 h-8 grid place-items-center text-[10px] font-semibold uppercase tracking-wide text-white">
      <span className={`col-start-1 row-start-1 whitespace-nowrap ${showsUnits ? "" : "invisible"}`}>Units</span>
      <span className={`col-start-1 row-start-1 whitespace-nowrap ${showsUnits ? "invisible" : ""}`}>Words</span>
    </span>
  );
};

/** A line's count, at the height of its words: same spacing and box as renderWordRow and WordBlock. */
export const LineCount = ({ line, color }: { line: StropheProps["lines"][number]; color?: string }) => {
  const { ctxBoxDisplayConfig, ctxCounterMode } = useContext(FormatContext);
  const cell = buildCellGeometry(ctxBoxDisplayConfig.style);
  return (
    <div className="flex my-1 justify-center">
      <div className={cell.wordWrapperClass}>
        <div className="rounded border" style={cell.boxStyle}>
          <span className={cell.innerClass} style={color ? { color } : undefined}>
            {countLineUnits(line.words, ctxCounterMode)}
          </span>
        </div>
      </div>
    </div>
  );
};

// A blank line the color of the strophe fill, sized like a real strophe
// heading, used to reserve the extra vertical space a strophe with a heading takes so its
// counts stay row-aligned with its words.
const HEADING_PLACEHOLDER = "\u00A0";

/** The counts beside a strophe in a single language (in parallel they are part of each verse's row). */
export const CounterStropheBlock = ({
  stropheProps,
  stanzaExpanded,
}: {
  stropheProps: StropheProps;
  stanzaExpanded: boolean;
}) => {
  const { ctxStudyNotes, ctxActiveLayerId, ctxWrapText } =
    useContext(FormatContext);
  const stropheAlign = useContext(StropheAlignContext);

  const expanded = stropheProps.metadata?.expanded ?? true;
  const shouldRender = expanded && stanzaExpanded;

  // Reserve the same vertical space the passage gives a strophe heading so a
  // headed strophe's counts don't drift up relative to its words. Same bold/size
  // styling as the real heading (see StropheBlock), painted in the fill color.
  // A heading still being typed counts too.
  const draftHeight = useHeadingDraftHeight(stropheProps.stropheId);
  const hasStropheHeading = draftHeight !== null || Boolean(
    readStropheHeading(ctxStudyNotes, ctxActiveLayerId, stropheProps.stropheId)
  );
  // The real, measured heading height reported by the language StropheBlock. When
  // available we reserve exactly that (a long heading can wrap to several lines);
  // until it arrives, fall back to a single placeholder line.
  const measuredHeadingHeight = draftHeight ?? stropheAlign?.headingHeights[stropheProps.stropheId];

  const headingSpacer = measuredHeadingHeight ? (
    <div className="mb-2 w-full" style={{ height: measuredHeadingHeight }} aria-hidden="true" />
  ) : (
    <div className="mb-2 flex w-full items-center justify-center">
      <span className="block text-base font-semibold" style={{ color: DEFAULT_COLOR_FILL }} aria-hidden="true">
        {HEADING_PLACEHOLDER}
      </span>
    </div>
  );

  return (
    <div
      // w-full + min-w-0 make the box stretch to (and never exceed) the counter
      // column's width, which is set solely by the WORDS/UNITS pill above. Horizontal padding only insets the number; it stays
      // inside the box (border-box) so it can't widen the column. Vertical spacing
      // (py-2 my-1 min-h) is what keeps counts row-aligned with the words.
      className="relative flex flex-col px-2 py-2 my-1 min-h-[45px] w-full min-w-0 rounded border"
      style={{
        background: DEFAULT_COLOR_FILL,
        // A light neutral border, so the box reads like an uncolored strophe.
        border: `2px solid ${DEFAULT_BORDER_COLOR}`,
      }}
    >
      {shouldRender && (
        // Mirror StropheBlock's content nesting exactly. The innermost div is a
        // plain BLOCK: the passage renders its line rows in a block container
        // where adjacent `my-1` margins COLLAPSE (4px between rows). If the rows
        // were direct children of the flex-col strophe box instead, flex-item
        // margins would not collapse (8px between rows) and every count would
        // drift ~4px lower than its word, worsening down the column. Keeping the
        // same block wrapper makes the collapse — and thus the row rhythm —
        // identical to the words.
        <div className="w-full min-w-0 flex flex-col gap-5">
          <div className="relative">
            <div className="min-w-0 overflow-x-auto">
              <div>
                {hasStropheHeading && (ctxWrapText
                  ? <VerseRow rowKey={-stropheProps.lines[0].words[0].wordId}>{headingSpacer}</VerseRow>
                  : headingSpacer)}
                {stropheProps.lines.map((line) => {
                  const firstWordId = line.words[0].wordId;
                  const row = <LineCount key={firstWordId} line={line} />;
                  // Wrapped lines vary in height, so each count takes its line's height.
                  return ctxWrapText
                    ? <VerseRow key={firstWordId} rowKey={firstWordId}>{row}</VerseRow>
                    : row;
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
