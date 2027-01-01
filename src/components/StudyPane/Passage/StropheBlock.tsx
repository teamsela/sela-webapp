import React, { useState, useEffect, useContext, useRef, useMemo, useCallback } from 'react';
import { LuTextSelect, LuChevronDown, LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { DEFAULT_COLOR_FILL, DEFAULT_BORDER_COLOR, FormatContext } from '../index';
import { CLEAR_SWATCH } from '@/lib/colors';
import { WordBlock } from './WordBlock';
import { ColorActionType, BoxDisplayStyle, LanguageMode, nonEnglishTextMode } from "@/lib/types";
import { ColorData, StropheProps } from '@/lib/data';
import { readStropheHeading } from "@/lib/counter";
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { LanguageContext } from './PassageBlock';
import { ParallelHeading } from "./ParallelHeading";
import { WordRow } from "./WordRow";
import { StropheAlignContext } from './stropheAlign';
import { STROPHE_HEADING_PLACEHOLDER, StropheHeadingEditor, useSaveStropheHeading } from './StropheHeading';
import { StropheHeadingIcon } from '../Toolbar/ToolbarIcons';
import { STROPHE_FRAME, stropheFrame } from './frame';
import { PassageTip } from './PassageTip';
import { getReadableTextColor } from '@/lib/color';
import { groupVerseRows, indentsOverflow } from '@/lib/verseLayout';
import { ParallelCountBox } from './ParallelCounts';
import { CollapsedLabel } from "./CollapsedLabel";
import { longest } from "@/lib/passageVerses";
import { HeadingWidth } from './HeadingWidth';
import { ParallelVerse } from './ParallelVerse';
import { proseWidth } from './readingWidth';
import { VerseRow } from './VerseRow';

const getLineRenderKey = (stropheId: number, line: StropheProps["lines"][number]) => {
  const firstWordId = line.words[0]?.wordId ?? "empty";
  const lastWordId = line.words.at(-1)?.wordId ?? "empty";
  return `strophe-${stropheId}-line-${firstWordId}-${lastWordId}`;
};

const getWordRenderKey = (wordId: number, stanzaId: number, stropheId: number, lineId: number) =>
  `word-${wordId}-stanza-${stanzaId}-strophe-${stropheId}-line-${lineId}`;

// A strophe's heading row reaches past the words, to just inside the strophe's border.
const HEADING_ROW = "-mx-4";

/** The row a strophe's heading sits in: takes its width from the strophe, so it never stretches it. */
const HeadingRow = React.forwardRef<HTMLDivElement, {
  parallel: boolean;
  className: string;
  /** In parallel, see ParallelHeading. */
  editing?: boolean;
  onEdit?: () => void;
  buttonProps?: React.ComponentProps<typeof ParallelHeading>["buttonProps"];
  children: React.ReactNode;
}>(
  function HeadingRow({ parallel, className, children, ...parallelProps }, ref) {
    if (parallel) return <ParallelHeading ref={ref} rowClassName={`${HEADING_ROW} !mr-[54px] px-[15px]`} className={className} {...parallelProps}>{children}</ParallelHeading>;
    return <div ref={ref} className={`flex w-0 min-w-[calc(100%+2rem)] items-center ${HEADING_ROW} ${className}`}>{children}</div>;
  }
);

export const StropheBlock = ({
    stropheProps,
    stanzaExpanded,
    verses = "",
    stanzaVerses,
  }: {
    stropheProps: StropheProps,
    stanzaExpanded: boolean,
    /** The verse numbers it shows when collapsed. */
    verses?: string,
    /** The verse numbers of every strophe in the stanza, to line their collapsed headings up. */
    stanzaVerses?: string[],
  }) => {

  const ACTION_ICON_SIZE = 22;
  
  const { ctxStudyId, ctxStackStanzas, ctxPassageProps, ctxStudyMetadata, ctxSelectedStrophes, ctxSetSelectedStrophes, ctxSetNumSelectedStrophes,
    ctxSetSelectedWords, ctxSetNumSelectedWords, ctxColorAction, ctxSelectedColor, ctxSetColorFill, ctxSetBorderColor,
    ctxInViewMode, ctxStudyNotes, ctxBoxDisplayConfig, ctxLanguageMode, ctxNonEnglishDisplayMode, ctxScaleValue,
    ctxActiveLayerId, ctxWrapText, ctxInTextCounterOn, ctxCloseHeadingBoxesKey, ctxSelectedWords
  } = useContext(FormatContext);
  const { ctxIsHebrew } = useContext(LanguageContext)
  const stropheAlign = useContext(StropheAlignContext);
  // One box across both languages (see ParallelPassage).
  const isParallel = ctxLanguageMode === LanguageMode.Parallel;
  const isStacked = !isParallel && ctxStackStanzas && ctxPassageProps?.stanzaProps.length > 1;

  const [selected, setSelected] = useState(false);
  const [expanded, setExpanded] = useState(stropheProps.metadata?.expanded ?? true);
  // The heading text box: open while a heading is being added or edited.
  const [editingHeading, setEditingHeading] = useState(false);
  const [headingDraft, setHeadingDraft] = useState("");
  // Closed from outside (the tutorial, between steps and on Back), dropping
  // any unsaved edit.
  useEffect(() => {
    if (ctxCloseHeadingBoxesKey) setEditingHeading(false);
  }, [ctxCloseHeadingBoxesKey]);
  const firstWordId = stropheProps.lines[0].words[0].wordId;
  const lastWordId = stropheProps.lines.at(-1)?.words.at(-1)?.wordId ?? 0;
  const saveHeading = useSaveStropheHeading(stropheProps.stropheId, firstWordId, lastWordId);

  const [colorFillLocal, setColorFillLocal] = useState(() => (
    stropheProps.metadata?.color?.fill ?? DEFAULT_COLOR_FILL
  ));
  const [borderColorLocal, setBorderColorLocal] = useState(() => (
    stropheProps.metadata?.color?.border ?? DEFAULT_BORDER_COLOR
  ));
  const contrastingForegroundColor = useMemo(
    () => getReadableTextColor(colorFillLocal || DEFAULT_COLOR_FILL),
    [colorFillLocal]
  );

  const stropheHeading = useMemo(
    () => readStropheHeading(ctxStudyNotes, ctxActiveLayerId, stropheProps.stropheId),
    [ctxStudyNotes, stropheProps.stropheId, ctxActiveLayerId]
  );

  const headingWrapperClass = useMemo(
    // The buttons share this row: the heading, its hover color and the frame of its
    // text box end before them. In parallel the row itself does (see HeadingRow), and
    // the text keeps clear on both sides, which keeps it centred between the languages.
    () => (isParallel ? 'px-16' : ctxIsHebrew ? 'pl-[70px] pr-[9px]' : 'pl-[9px] pr-[70px]'),
    [ctxIsHebrew, isParallel]
  );
  const headingAlignClass = useMemo(
    // In a single language the text goes by its own language (dir="auto"), not the view's:
    // an English heading on the left and a Hebrew one on the right, 8px inside its text box.
    () => (isParallel ? 'max-w-2xl text-center' : 'rounded border px-2 text-start'),
    [isParallel]
  );
  const actionButtonWrapperClass = useMemo(
    () => {
      // Raised while hovered or focused, so a tooltip draws over the next strophe's buttons.
      const base = 'z-1 hover:z-30 focus-within:z-30 absolute p-[0.5] m-[0.5] bg-transparent [scale:var(--zoom-cap,1)]';
      // Select, heading and collapse sit in one evenly spaced row, at the end of the heading's.
      if (!expanded) {
        // A single row: they stay halfway down it, level with the heading, at any zoom.
        return `${base} inset-y-0 my-auto h-fit ${ctxIsHebrew ? 'left-1 origin-[-4px_50%]' : 'right-1 origin-[calc(100%+4px)_50%]'} flex items-center`;
      }
      // Scaled from the strophe's own corner, so zoomed in they stay as close to it.
      return `${base} top-2 ${ctxIsHebrew ? 'left-1 origin-[-4px_-8px]' : 'right-1 origin-[calc(100%+4px)_-8px]'} flex items-center`;
    },
    [ctxIsHebrew, expanded]
  );
  // Each button is the same square, so icons of different sizes still line
  // up on their centres.
  const actionButtonClass = 'flex h-7 w-[22px] items-center justify-center rounded';

  const startEditingHeading = () => {
    if (ctxInViewMode) return;
    setHeadingDraft(stropheHeading);
    setEditingHeading(true);
  };

  // Enter (or clicking away) keeps the heading. An empty heading removes it,
  // and the space it took closes up again.
  const commitHeading = () => {
    const next = headingDraft.trim();
    if (next !== stropheHeading.trim()) saveHeading(next);
    setEditingHeading(false);
  };

  const persistStropheColor = useCallback(
    (colorUpdate: Partial<ColorData>) => {
      const wordMetadata = ctxStudyMetadata.words[firstWordId] ?? (ctxStudyMetadata.words[firstWordId] = {});
      const stropheMd = wordMetadata.stropheMd ?? (wordMetadata.stropheMd = {});
      const color = stropheMd.color ?? (stropheMd.color = {});
      stropheProps.metadata.color = color;
      Object.assign(color, colorUpdate);
    },
    [ctxStudyMetadata, firstWordId, stropheProps]
  );

  const metadataFill = stropheProps.metadata?.color?.fill ?? DEFAULT_COLOR_FILL;
  const metadataBorder = stropheProps.metadata?.color?.border ?? DEFAULT_BORDER_COLOR;



  useEffect(() => {
    setColorFillLocal((prev) => (prev === metadataFill ? prev : metadataFill));
    setBorderColorLocal((prev) => (prev === metadataBorder ? prev : metadataBorder));
  }, [metadataFill, metadataBorder]);

  useEffect(() => {
    if (ctxColorAction != ColorActionType.none ) {
      if (ctxSelectedColor === CLEAR_SWATCH) {
        // "No color" swatch: drop the stored colour so the strophe shows its default.
        // (The toolbar's colour handler removes it from metadata.)
        if (selected && ctxColorAction === ColorActionType.colorFill && colorFillLocal != DEFAULT_COLOR_FILL) {
          setColorFillLocal(DEFAULT_COLOR_FILL);
        }
        else if (selected && ctxColorAction === ColorActionType.borderColor && borderColorLocal != DEFAULT_BORDER_COLOR) {
          setBorderColorLocal(DEFAULT_BORDER_COLOR);
        }
      }
      else if (ctxColorAction === ColorActionType.colorFill && colorFillLocal != ctxSelectedColor && ctxSelectedColor != "" && selected) {
        setColorFillLocal(ctxSelectedColor);
        persistStropheColor({ fill: ctxSelectedColor });
      }
      else if (ctxColorAction === ColorActionType.borderColor && borderColorLocal != ctxSelectedColor && ctxSelectedColor != "" && selected) {
        setBorderColorLocal(ctxSelectedColor);
        persistStropheColor({ border: ctxSelectedColor });
      }
      else if ((ctxColorAction === ColorActionType.resetColor && selected) || ctxColorAction == ColorActionType.resetAllColor) {
        // The Clear color / Clear workspace color buttons remove the stored colour;
        // here we only redraw. (Writing the default values back would store
        // white/grey as if they had been chosen.)
        if (colorFillLocal != DEFAULT_COLOR_FILL) {
          setColorFillLocal(DEFAULT_COLOR_FILL);
        }
        if (borderColorLocal != DEFAULT_BORDER_COLOR) {
          setBorderColorLocal(DEFAULT_BORDER_COLOR);
        }
      }
    }
  }, [ctxColorAction, selected, stropheProps, colorFillLocal, borderColorLocal, ctxSelectedColor, persistStropheColor]);
  
  useEffect(() => {
    setSelected(ctxSelectedStrophes.some(stropie => stropie.stropheId === stropheProps.stropheId));
    ctxSetNumSelectedStrophes(ctxSelectedStrophes.length);
  }, [ctxSelectedStrophes, stropheProps, ctxSetNumSelectedStrophes, ctxSetSelectedStrophes]);

  const handleStropheBlockClick = () => {
    setSelected(prevState => !prevState);
    const newSelectedStrophes = [...ctxSelectedStrophes]; // Clone the array
    (!selected) ? newSelectedStrophes.push(stropheProps) : newSelectedStrophes.splice(newSelectedStrophes.indexOf(stropheProps), 1);
    ctxSetSelectedStrophes(newSelectedStrophes);
    ctxSetNumSelectedStrophes(newSelectedStrophes.length);
    // remove any selected word blocks if strophe block is selected
    ctxSetSelectedWords([]);
    ctxSetNumSelectedWords(0);

    // The toolbar colour indicators are worked out from the selection in
    // StudyPane (index.tsx).
  }

  const handleCollapseBlockClick = () => {
    setExpanded(prevState => !prevState);

    stropheProps.metadata.expanded = !expanded;
    const firstWordIdinStrophe = stropheProps.lines[0].words[0].wordId;
    ctxStudyMetadata.words[firstWordIdinStrophe] ??= {};
    const firstWordMetadata = ctxStudyMetadata.words[firstWordIdinStrophe];
    firstWordMetadata.stropheMd ??= {};
    firstWordMetadata.stropheMd.expanded = stropheProps.metadata.expanded;

    if (!ctxInViewMode) {
      updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
    }

    // remove any selected word blocks if strophe block is collapsed or expanded
    ctxSetSelectedWords([]);
    ctxSetNumSelectedWords(0);
  }
  
  useEffect(() => {
    stropheProps.metadata?.expanded ? setExpanded(true) : setExpanded(false)
    if(stropheProps.metadata?.expanded === undefined) {
      setExpanded(true)
    }    
  }, [stropheProps.metadata.expanded])

  const shouldRenderWordArea = expanded && stanzaExpanded;
  // In a passage that fits the screen, collapsed words still hold the width (unseen, with no height), so
  // collapsing a strophe never moves its buttons. Only a stanza collapsed beside
  // others gives its width up.
  // Where there is poetry they don't count: the passage is as wide as the longest
  // line on show. In a single language they ask for a little room for the buttons; ParallelPassage has a minimum of its own.
  const collapsedKeepsWidth = ctxWrapText ? stanzaExpanded || isParallel || isStacked : !isParallel && (stanzaExpanded || isStacked);
  const wordAreaClass = `${isParallel ? 'col-span-full grid grid-cols-[subgrid] [&>[data-verse-row]+[data-verse-row]]:-mt-1' : '-mx-4 min-w-0 px-4'} ${
    shouldRenderWordArea ? (isParallel ? '' : 'max-[639px]:overflow-x-auto')
      : collapsedKeepsWidth ? `invisible h-0 overflow-hidden ${ctxWrapText ? '' : 'max-w-[240px]'}` : '!hidden'}`;
  // A collapsed stanza shows none of its strophes, which at most hold its width.
  const boxClass = stanzaExpanded ? 'my-1 min-h-[45px] border-2 py-2'
    : collapsedKeepsWidth ? 'invisible h-0 overflow-hidden border-x-2' : '!hidden';
  const showsCollapsedLabel = !expanded && stanzaExpanded;
  // Leaving the expanded view (collapsing the strophe or its stanza) keeps
  // whatever was typed.
  useEffect(() => {
    if (!shouldRenderWordArea && editingHeading) commitHeading();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldRenderWordArea]);

  // Report the rendered heading height to the counter column (via context) so it
  // reserves matching vertical space instead of a single placeholder line. Height
  // is divided by the zoom scale (like syncWordAreaHeight) since the counter
  // applies it in the same scaled subtree.
  const reportHeadingHeight = stropheAlign?.reportHeadingHeight;
  const stropheId = stropheProps.stropheId;
  const measureHeadingHeight = useCallback((node: HTMLElement) => {
    if (!reportHeadingHeight) return;
    const rect = node.getBoundingClientRect();
    if (rect.height <= 0) return;
    const scale = ctxScaleValue > 0 ? ctxScaleValue : 1;
    reportHeadingHeight(stropheId, Math.ceil(rect.height / scale));
  }, [reportHeadingHeight, stropheId, ctxScaleValue]);
  const headingAreaObserverRef = useRef<ResizeObserver | null>(null);
  const attachHeadingArea = useCallback((node: HTMLDivElement | null) => {
    headingAreaObserverRef.current?.disconnect();
    headingAreaObserverRef.current = null;
    if (node && typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => measureHeadingHeight(node));
      observer.observe(node);
      headingAreaObserverRef.current = observer;
      measureHeadingHeight(node);
    }
  }, [measureHeadingHeight]);
  useEffect(() => () => {
    headingAreaObserverRef.current?.disconnect();
    headingAreaObserverRef.current = null;
  }, []);

  // With no heading, the buttons sit in the corner beside the first row of words,
  // which stops short of them. Every other row gets the full width.
  const hasHeadingRow = Boolean(stropheHeading) || editingHeading;
  const shownHeading = editingHeading ? headingDraft || STROPHE_HEADING_PLACEHOLDER : stropheHeading;
  const buttonGap = hasHeadingRow ? 0 : ctxInViewMode ? 12 : 56;

  const selectedWordIds = new Set(ctxSelectedWords.map((word) => word.wordId));

  const renderWords = (line: StropheProps["lines"][number], lineId: number, hangs: boolean) =>
    line.words.map((word, wordIdx) => {
      const wordRenderKey = getWordRenderKey(word.wordId, word.stanzaId, word.stropheId, word.lineId);
      return (
        <div
          data-word-slot="true"
          className={`${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 'my-0.5' : 'my-[3px]'} ${hangs && wordIdx === 0 ? '-ms-8' : ''}`}
          key={wordRenderKey}
        >
          <WordBlock key={wordRenderKey} wordProps={word} isFirstLineInStrophe={lineId === 0} />
        </div>
      );
    });

  // Prose wraps at the reading width and a line of poetry stays on one row, setting
  // the width of its boxes. On a phone it wraps too, its overflow indented. VerseRow keeps the columns beside it (the other
  // language, the counts) in step.
  const renderWordRow = (line: StropheProps["lines"][number], lineId: number, besideButtons: boolean, language?: "hebrew" | "english") => {
    const wraps = ctxWrapText || !line.oneRow;
    const hangs = wraps && indentsOverflow(stropheProps.lines, lineId);
    const gap = besideButtons && lineId === 0 ? buttonGap : 0;
    return (
      <WordRow
        selected={line.words.map((word) => selectedWordIds.has(word.wordId))}
        buttonGap={gap}
        data-strophe-line="true"
        data-line-id={line.lineId}
        data-line-start={line.words[0]?.wordId}
        // Only text that flows can shorten its first row alone, so a wrapped line
        // beside the buttons lays its words out as text, round a floated gap.
        // Either way its rows are as far apart as two lines are (4px more than the
        // words' own margins). As text the last row has those 4px below it too, so
        // they take the place of the line's margin and the next line's.
        className={`relative ${!wraps ? 'my-1 flex' : gap ? `mt-1 [&+*]:!mt-0 [&>*]:inline-block [&>*]:align-top ${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? '[&>*]:!mb-1.5' : '[&>*]:!mb-[7px]'}` : 'my-1 flex flex-wrap gap-y-1'} ${hangs ? 'ps-8' : ''}`}
        data-wraps={wraps ? "true" : undefined}
        // Among poetry the boxes are sized by their lines, so prose brings its own limit.
        style={!wraps ? (gap ? { paddingInlineEnd: gap } : undefined) : ctxWrapText ? undefined
          : language ? { maxWidth: `var(--prose-${language})` } : proseWidth(ctxInTextCounterOn)}
      >
        {gap > 0 && wraps && (
          <span data-button-gap="true" aria-hidden="true" className={`h-5 ${ctxIsHebrew ? 'float-left' : 'float-right'}`} style={{ width: gap }} />
        )}
        {renderWords(line, lineId, hangs)}
      </WordRow>
    );
  };

  // The strophe heading above the word rows: the text box while it is being
  // added or edited, else the heading itself (click it to edit). The
  // buttons sit in the same row (with no heading, see buttonGap).
  // The single-language counter stack (CounterStropheBlock) reserves matching
  // vertical space so the two stacks stay row-aligned.
  const renderStropheHeading = () => {
    if (!shouldRenderWordArea) return null;
    if (editingHeading) {
      return (
        <HeadingRow ref={attachHeadingArea} parallel={isParallel} editing className={`min-h-7 ${headingWrapperClass}`}>
          <StropheHeadingEditor
            value={headingDraft}
            onChange={setHeadingDraft}
            onCommit={commitHeading}
            onCancel={() => setEditingHeading(false)}
            stropheId={stropheProps.stropheId}
            color={contrastingForegroundColor}
            textClassName={`${headingAlignClass} ${isParallel ? '' : 'border-primary'}`}
          />
        </HeadingRow>
      );
    }
    if (!stropheHeading) return null;
    const headingTextClass = `block w-full whitespace-normal break-words text-base font-semibold border-transparent ${headingAlignClass}`;
    const plainHeading = (
      <span className={headingTextClass} dir="auto" style={{ color: contrastingForegroundColor }}>
        {stropheHeading}
      </span>
    );
    const buttonProps = {
      onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
      "data-tour": "strophe-heading-text",
      "data-strophe-id": stropheProps.stropheId,
      title: "Edit heading",
    };
    return (
      <HeadingRow
        ref={attachHeadingArea}
        parallel={isParallel}
        className={`min-h-7 ${headingWrapperClass}`}
        onEdit={ctxInViewMode ? undefined : startEditingHeading}
        buttonProps={{ ...buttonProps, "aria-label": stropheHeading }}
      >
        {ctxInViewMode || isParallel ? plainHeading : (
          <button
            type="button"
            onClick={startEditingHeading}
            {...buttonProps}
            className={`${headingTextClass} min-h-7 py-px hover:bg-theme active:bg-transparent`}
            dir="auto"
            style={{ color: contrastingForegroundColor }}
          >
            {stropheHeading}
          </button>
        )}
      </HeadingRow>
    );
  };

  // The one row of a collapsed strophe: its verse numbers and heading. Clicking it
  // edits the heading, as when open.
  const renderCollapsedLabel = () => {
    const label = (
      <CollapsedLabel
        verses={verses}
        alignWith={isParallel ? undefined : stanzaVerses}
        heading={stropheHeading}
        color={contrastingForegroundColor}
        rtl={ctxIsHebrew && !isParallel}
        centered={isParallel}
        className={isParallel ? "max-w-2xl" : "rounded border border-transparent px-2"}
        editor={editingHeading ? { text: shownHeading, box: (
          <StropheHeadingEditor
            oneRow
            value={headingDraft}
            onChange={setHeadingDraft}
            onCommit={commitHeading}
            onCancel={() => setEditingHeading(false)}
            stropheId={stropheProps.stropheId}
            color={contrastingForegroundColor}
            textClassName={isParallel ? "px-1 text-center" : "-my-0.5 rounded border border-primary px-1 text-start"}
          />
        ) } : undefined}
      />
    );
    const canEdit = !ctxInViewMode && !editingHeading;
    const buttonProps = {
      onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
      "data-tour": "strophe-heading-text",
      "data-strophe-id": stropheProps.stropheId,
      title: stropheHeading ? "Edit heading" : "Add heading",
      "aria-label": stropheHeading || "Add strophe heading",
    };
    return (
      <HeadingRow
        parallel={isParallel}
        className={headingWrapperClass}
        editing={editingHeading}
        onEdit={canEdit ? startEditingHeading : undefined}
        buttonProps={buttonProps}
      >
        {canEdit && !isParallel
          ? <button type="button" onClick={startEditingHeading} {...buttonProps} className="block w-full rounded hover:bg-theme active:bg-transparent">{label}</button>
          : label}
      </HeadingRow>
    );
  };

  // The strophe's line list. The in-text counter is rendered as a separate
  // side-by-side stack in a single language (StanzaBlock + CounterStropheBlock),
  // and as part of each verse's row in parallel (ParallelVerse, ParallelCounts).
  const renderLines = () => {
    const renderLine = (line: StropheProps["lines"][number], lineId: number, language?: "hebrew" | "english") => {
      const lineRenderKey = getLineRenderKey(stropheProps.stropheId, line);
      return (
        <React.Fragment key={lineRenderKey}>{renderWordRow(line, lineId, language !== "hebrew", language)}</React.Fragment>
      );
    };
    if (isParallel) {
      return groupVerseRows(stropheProps.lines, ctxInTextCounterOn).map((lines) => (
        <ParallelVerse
          key={lines[0].words[0].wordId}
          lines={lines}
          hebrewMode={nonEnglishTextMode(ctxNonEnglishDisplayMode)}
          showCount={ctxInTextCounterOn}
          wraps={ctxWrapText}
          renderLine={(line, language) => renderLine(line, line.lineId, language)}
        />
      ));
    }
    return groupVerseRows(stropheProps.lines, ctxInTextCounterOn).map((row) => (
      <VerseRow key={row[0].words[0].wordId} rowKey={row[0].words[0].wordId}>
        {row.map((line) => renderLine(line, line.lineId))}
      </VerseRow>
    ));
  };

  return (
    <div 
      key={"strophe_" + stropheProps.stropheId}
      data-strophe-block={stropheProps.stropheId}
      className={`relative ${isParallel ? 'col-span-full grid grid-cols-[subgrid] content-start' : 'w-full flex flex-col mx-1'} px-5 rounded ${boxClass} ${STROPHE_FRAME} ${selected ? 'outline outline-offset-1 outline-2 outline-[#FFC300] shadow-md' : ''}`}
      style={
        {
          background: `${colorFillLocal}`,
          ...stropheFrame(borderColorLocal),
        }
      }
    >
      {isParallel && ctxInTextCounterOn && stanzaExpanded && <ParallelCountBox />}
      <div
        className={`${actionButtonWrapperClass} rounded data-[pinned]:bg-[var(--strophe-fill)] data-[pinned]:ring-4 data-[pinned]:ring-[var(--strophe-fill)]`}
        data-pinned-buttons
        style={{ "--strophe-fill": colorFillLocal || DEFAULT_COLOR_FILL } as React.CSSProperties}
        >
      {
      /* The select icon only enables color editing, so hide it for read-only users. */
      !ctxInViewMode &&
      <PassageTip key={"strophe" + stropheProps.stropheId + "SelectorTip"} text="Select strophe" edge={expanded ? undefined : ctxIsHebrew ? "left" : "right"}>
      <button
        key={"strophe" + stropheProps.stropheId + "Selector"}
        data-tour="strophe-select"
        data-strophe-id={stropheProps.stropheId}
        className={`hover:bg-theme active:bg-transparent ${actionButtonClass}`}
        aria-label="Select strophe"
        onClick={() => handleStropheBlockClick()}
        data-clicktype={'clickable'}
      >
        <LuTextSelect
          size={ACTION_ICON_SIZE}
          color={contrastingForegroundColor}
          style={{pointerEvents:'none'}}
        />
      </button>
      </PassageTip>
      }
      {
      expanded && !ctxInViewMode ?
      <PassageTip wrap edge={ctxIsHebrew ? "left" : "right"} text={editingHeading ? "Done (Enter)" : stropheHeading ? "Edit strophe heading" : "Add strophe heading"}>
      <button
        key={"strophe" + stropheProps.stropheId + "heading"}
        data-tour="strophe-heading-btn"
        data-strophe-id={stropheProps.stropheId}
        className={`hover:bg-theme active:bg-transparent ${actionButtonClass}`}
        // Keep focus in the text box, so this click (not its blur) decides.
        onMouseDown={(e) => { if (editingHeading) e.preventDefault(); }}
        onClick={() => (editingHeading ? commitHeading() : startEditingHeading())}
        aria-label="Strophe heading"
        aria-pressed={editingHeading}
      >
        <StropheHeadingIcon size={ACTION_ICON_SIZE - 2} style={{ color: contrastingForegroundColor, pointerEvents: 'none' }} />
      </button>
      </PassageTip>
      :
      <></>
      }
      {
        stanzaExpanded?
        <PassageTip text={expanded ? "Collapse strophe" : "Expand strophe"} edge={ctxIsHebrew ? "left" : "right"}>
        <button
          key={"strophe" + stropheProps.stropheId + "CollapseButton"}
          data-tour="strophe-collapse"
          data-strophe-id={stropheProps.stropheId}
          className={`hover:bg-theme active:bg-transparent ${actionButtonClass}`}
          onClick={() => handleCollapseBlockClick()}
          aria-label={expanded ? "Collapse strophe" : "Expand strophe"}
          aria-expanded={expanded}
          data-clicktype={'clickable'}
        >
          { (!expanded && ctxIsHebrew) && <LuChevronRight size={ACTION_ICON_SIZE} color={contrastingForegroundColor} style={{pointerEvents:'none'}} /> }
          { (!expanded && !ctxIsHebrew)  && <LuChevronLeft size={ACTION_ICON_SIZE} color={contrastingForegroundColor} style={{pointerEvents:'none'}} /> }
          { expanded && <LuChevronDown size={ACTION_ICON_SIZE} color={contrastingForegroundColor} style={{pointerEvents:'none'}} /> }
        </button>
        </PassageTip>
        :
        <></>
      }
      </div>
      {/* The heading's padding and buttons (98px) and its frame, less the 32px it reaches past the words. */}
      {!isParallel && stanzaExpanded && (hasHeadingRow || !expanded) && (
        <HeadingWidth text={`${showsCollapsedLabel ? `${longest(stanzaVerses ?? [verses])}  ` : ""}${shownHeading}`} reserve={70} />
      )}
      {showsCollapsedLabel && renderCollapsedLabel()}
      <div className={wordAreaClass} data-collapsed-words={shouldRenderWordArea ? undefined : "true"}>
        {/* The counts beside a single language keep in step with it. */}
        {!isParallel && (stropheHeading || editingHeading)
          ? <VerseRow rowKey={-firstWordId}>{renderStropheHeading()}</VerseRow>
          : renderStropheHeading()}
        {renderLines()}
      </div>
    </div>
  )
}
