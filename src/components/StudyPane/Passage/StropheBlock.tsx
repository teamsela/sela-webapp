import React, { useState, useEffect, useContext, useRef, useMemo, useCallback, useLayoutEffect } from 'react';
import { LuTextSelect, LuNotebookPen, LuChevronDown, LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { DEFAULT_COLOR_FILL, DEFAULT_BORDER_COLOR, FormatContext } from '../index';
import { CLEAR_SWATCH, hasBorderColor } from '@/lib/colors';
import { WordBlock } from './WordBlock';
import { ColorActionType, BoxDisplayStyle, LanguageMode } from "@/lib/types";
import { ColorData, StropheProps } from '@/lib/data';
import { readStropheNoteTitle } from "@/lib/counter";
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { LanguageContext } from './PassageBlock';
import { StropheAlignContext } from './stropheAlign';
import { StropheNotes } from './StropheNotes';
import { PassageTip } from './PassageTip';
import { getReadableTextColor } from '@/lib/color';
import { useLayout } from '../Responsive/layout';

const getLineRenderKey = (stropheId: number, line: StropheProps["lines"][number]) => {
  const firstWordId = line.words[0]?.wordId ?? "empty";
  const lastWordId = line.words.at(-1)?.wordId ?? "empty";
  return `strophe-${stropheId}-line-${firstWordId}-${lastWordId}-${line.paragraphBreakBefore ? "paragraph" : "plain"}`;
};

const getWordRenderKey = (wordId: number, stanzaId: number, stropheId: number, lineId: number) =>
  `word-${wordId}-stanza-${stanzaId}-strophe-${stropheId}-line-${lineId}`;

export const StropheBlock = ({
    stropheProps,
    stanzaExpanded,
  }: {
    stropheProps: StropheProps,
    stanzaExpanded: boolean,
  }) => {

  const ACTION_ICON_SIZE = 22;
  const NOTE_PANEL_WIDTH = 360;
  
  const { ctxStudyId, ctxStudyMetadata, ctxSelectedStrophes, ctxSetSelectedStrophes, ctxSetNumSelectedStrophes,
    ctxSetSelectedWords, ctxSetNumSelectedWords, ctxColorAction, ctxSelectedColor, ctxSetColorFill, ctxSetBorderColor,
    ctxInViewMode, ctxSetNoteBox, ctxStudyNotes, ctxBoxDisplayConfig, ctxStropheNoteBtnOn, ctxLanguageMode, ctxScaleValue,
    ctxActiveLayerId, ctxReadmeBtnOn, ctxInTextCounterOn, ctxCloseNotesKey,
  } = useContext(FormatContext);
  const { mode: layoutMode } = useLayout();
  const isPhone = layoutMode === 'phone';
  // Phones and narrow tablets (and an opened foldable's half): wrap long lines.
  const wrapLines = isPhone || layoutMode === 'tablet';
  const { ctxIsHebrew } = useContext(LanguageContext)
  const stropheAlign = useContext(StropheAlignContext);

  const [selected, setSelected] = useState(false);
  const [expanded, setExpanded] = useState(stropheProps.metadata?.expanded ?? true);
  const [showNote, setShowNote] = useState(false);
  // Closed from outside (the tutorial, between steps and on Back): an open
  // note hides the strophe's words, which a step may need.
  useEffect(() => {
    if (ctxCloseNotesKey) setShowNote(false);
  }, [ctxCloseNotesKey]);
  const wordAreaRef = useRef<HTMLDivElement | null>(null);
  const [wordAreaHeight, setWordAreaHeight] = useState<number | null>(null);
  const firstWordId = stropheProps.lines[0].words[0].wordId;
  const lastWordId = stropheProps.lines.at(-1)?.words.at(-1)?.wordId ?? 0;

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

  const stropheNoteTitle = useMemo(
    () => readStropheNoteTitle(ctxStudyNotes, ctxActiveLayerId, stropheProps.stropheId),
    [ctxStudyNotes, stropheProps.stropheId, ctxActiveLayerId]
  );

  const noteTitleWrapperClass = useMemo(
    () => (ctxIsHebrew ? 'pl-16 justify-end' : 'pr-16 justify-start'),
    [ctxIsHebrew]
  );
  const noteTitleTextClass = useMemo(
    () => (ctxIsHebrew ? 'text-right' : 'text-left'),
    [ctxIsHebrew]
  );
  const phoneActionRow = isPhone && stanzaExpanded && expanded;
  const actionButtonWrapperClass = useMemo(
    () => {
      if (phoneActionRow) {
        return `relative flex h-10 items-center gap-1 -mx-2 -mt-1 mb-1 ${ctxIsHebrew ? 'justify-start' : 'justify-end'}`;
      }
      // Raised while hovered or focused, so a tooltip draws over the next strophe's buttons.
      const base = 'z-1 hover:z-30 focus-within:z-30 absolute p-[0.5] m-[0.5] bg-transparent';
      if (!stanzaExpanded) {
        const shouldPinToLanguageSide = ctxStropheNoteBtnOn || ctxLanguageMode === LanguageMode.Parallel;
        if (shouldPinToLanguageSide) {
          return `${base} top-[2.5] ${ctxIsHebrew ? 'left-2' : 'right-2'}`;
        }
        return `${base} inset-0 flex items-center justify-center`;
      }
      // Select, note and collapse sit in one evenly spaced row.
      return `${base} top-1 ${ctxIsHebrew ? 'left-0' : 'right-0'} flex items-center`;
    },
    [ctxIsHebrew, stanzaExpanded, ctxStropheNoteBtnOn, ctxLanguageMode, phoneActionRow]
  );
  // Touch-size buttons on phones.
  // Elsewhere each button is the same square, so icons of different sizes
  // still line up on their centres.
  const actionButtonClass = phoneActionRow
    ? 'flex h-10 w-10 items-center justify-center rounded-lg'
    : stanzaExpanded ? 'flex h-7 w-[22px] items-center justify-center rounded' : '';

  const handleNoteAreaMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // Stop bubbling so drag-select handler does not steal the first click
    e.stopPropagation();
    ctxSetNoteBox(e.currentTarget.getBoundingClientRect());
  }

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
        // The Clear color / Clear all color buttons remove the stored colour;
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

  const shouldShowNote = (ctxStropheNoteBtnOn || showNote) && expanded && stanzaExpanded;
  const shouldShowWords = expanded && stanzaExpanded && (!showNote || ctxStropheNoteBtnOn);
  const showOverlayNote = shouldShowNote && !ctxStropheNoteBtnOn;
  const shouldRenderWordArea = expanded && stanzaExpanded;
  const renderSideBySide = ctxStropheNoteBtnOn && shouldShowNote && shouldShowWords;
  const shouldShowCollapsedTitle = !expanded && stanzaExpanded && Boolean(stropheNoteTitle);
  const notePanelStyle = useMemo(() => {
    if (!ctxStropheNoteBtnOn) {
      return undefined;
    }
    const sizeStyles: React.CSSProperties = {
      width: NOTE_PANEL_WIDTH,
      minWidth: NOTE_PANEL_WIDTH,
      maxWidth: NOTE_PANEL_WIDTH,
      flexShrink: 0,
    };
    if (wordAreaHeight) {
      sizeStyles.height = wordAreaHeight;
      sizeStyles.minHeight = wordAreaHeight;
    }
    return sizeStyles;
  }, [ctxStropheNoteBtnOn, wordAreaHeight]);
  // Signature of the strophe's rendered content. Changes when lines/words are
  // added or removed (e.g. merging or splitting strophes), which is what should
  // trigger a re-measure of the note panel height.
  const wordAreaSignature = useMemo(() => {
    let words = 0;
    stropheProps.lines.forEach((line) => { words += line.words.length; });
    return `${stropheProps.lines.length}:${words}:${firstWordId}:${lastWordId}`;
  }, [stropheProps, firstWordId, lastWordId]);

  const syncWordAreaHeight = useCallback(() => {
    const el = wordAreaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.height > 0) {
      const scale = ctxScaleValue > 0 ? ctxScaleValue : 1;
      const nextHeight = Math.ceil(rect.height / scale);
      setWordAreaHeight((prev) => (prev === nextHeight ? prev : nextHeight));
    }
  }, [ctxScaleValue]);

  // Callback ref so the ResizeObserver always tracks the *current* word-area node.
  // A plain effect keyed on syncWordAreaHeight would keep observing a stale node
  // when the layout swaps it (e.g. toggling between side-by-side and overlay
  // note modes), so the panel height would stop updating.
  const wordAreaObserverRef = useRef<ResizeObserver | null>(null);
  const attachWordArea = useCallback((node: HTMLDivElement | null) => {
    wordAreaRef.current = node;
    if (wordAreaObserverRef.current) {
      wordAreaObserverRef.current.disconnect();
      wordAreaObserverRef.current = null;
    }
    if (node && typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => syncWordAreaHeight());
      observer.observe(node);
      wordAreaObserverRef.current = observer;
      syncWordAreaHeight();
    }
  }, [syncWordAreaHeight]);

  useEffect(() => () => {
    wordAreaObserverRef.current?.disconnect();
    wordAreaObserverRef.current = null;
  }, []);

  // Re-measure after layout whenever anything that affects the word-area height
  // changes — crucially including strophe content changes from merge/split, via
  // wordAreaSignature (the ResizeObserver alone does not catch these reliably).
  useLayoutEffect(() => {
    if (!shouldRenderWordArea) return;
    const frame = requestAnimationFrame(() => {
      syncWordAreaHeight();
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [ctxBoxDisplayConfig.style, ctxLanguageMode, ctxStropheNoteBtnOn, shouldRenderWordArea, stropheNoteTitle, wordAreaSignature, syncWordAreaHeight]);

  // Report the rendered title height to the counter column (via context) so it
  // reserves matching vertical space instead of a single placeholder line. Height
  // is divided by the zoom scale (like syncWordAreaHeight) since the counter
  // applies it in the same scaled subtree. Both parallel language columns report
  // for the same stropheId; because they share a width their heights match.
  const reportTitleHeight = stropheAlign?.reportTitleHeight;
  const stropheId = stropheProps.stropheId;
  const measureTitleHeight = useCallback((node: HTMLElement) => {
    if (!reportTitleHeight) return;
    const rect = node.getBoundingClientRect();
    if (rect.height <= 0) return;
    const scale = ctxScaleValue > 0 ? ctxScaleValue : 1;
    reportTitleHeight(stropheId, Math.ceil(rect.height / scale));
  }, [reportTitleHeight, stropheId, ctxScaleValue]);
  const titleAreaObserverRef = useRef<ResizeObserver | null>(null);
  const attachTitleArea = useCallback((node: HTMLDivElement | null) => {
    titleAreaObserverRef.current?.disconnect();
    titleAreaObserverRef.current = null;
    if (node && typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => measureTitleHeight(node));
      observer.observe(node);
      titleAreaObserverRef.current = observer;
      measureTitleHeight(node);
    }
  }, [measureTitleHeight]);
  useEffect(() => () => {
    titleAreaObserverRef.current?.disconnect();
    titleAreaObserverRef.current = null;
  }, []);

  const contentWidthClass = "w-full min-w-0";

  const renderWords = (line: StropheProps["lines"][number], lineId: number) =>
    line.words.map((word) => {
      const wordRenderKey = getWordRenderKey(word.wordId, word.stanzaId, word.stropheId, word.lineId);
      return (
        <div
          className={`${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 'mt-0.5 mb-0.5' : 'mt-1 mb-1'}`}
          key={wordRenderKey}
        >
          <WordBlock key={wordRenderKey} wordProps={word} isFirstLineInStrophe={lineId === 0} />
        </div>
      );
    });

  // Reader mode normally lets a line wrap to fill the reading width. When the
  // in-text counter is on (single or parallel) each line must stay on a single
  // row so its count box stays aligned, breaking only where the data (or the
  // user) put a line break. With the counter off, keep wrapping.
  // Phones: lines wrap onto more rows instead of running off the screen.
  const wrapReaderLines = (ctxReadmeBtnOn && !ctxInTextCounterOn) || wrapLines;
  const renderWordRow = (line: StropheProps["lines"][number], lineId: number) => (
    // On phones and narrow tablets a long line wraps with a hanging indent, so
    // the rows it continues onto can't be mistaken for lines of their own.
    <div
      data-strophe-line="true"
      data-line-id={line.lineId}
      data-line-start={line.words[0]?.wordId}
      className={`flex my-1 ${wrapReaderLines ? 'flex-wrap' : ''} ${wrapLines && !ctxReadmeBtnOn ? (ctxIsHebrew ? 'gap-y-1 pr-6 [&>*:first-child]:-mr-6' : 'gap-y-1 pl-6 [&>*:first-child]:-ml-6') : ''}`}
    >
      {renderWords(line, lineId)}
    </div>
  );

  // Strophe-note title above the word rows. The single-language counter stack
  // (CounterStropheBlock) reserves matching vertical space for it so the two
  // stacks stay row-aligned.
  const renderStropheTitle = () => {
    if (!stropheNoteTitle || !shouldRenderWordArea) {
      return null;
    }
    return (
      <div ref={attachTitleArea} className={`mb-2 flex w-0 min-w-full items-center ${noteTitleWrapperClass}`}>
        <span
          className={`block w-full whitespace-normal break-words text-base font-semibold ${noteTitleTextClass}`}
          dir="auto"
          style={{ color: contrastingForegroundColor }}
        >
          {stropheNoteTitle}
        </span>
      </div>
    );
  };

  // The strophe's line list. The in-text counter is rendered as a separate
  // side-by-side stack (single language: StanzaBlock + CounterStropheBlock;
  // parallel: the dedicated counter column), so here we only lay out the words.
  const renderLines = () =>
    stropheProps.lines.map((line, lineId) => {
      const lineRenderKey = getLineRenderKey(stropheProps.stropheId, line);
      return (
        <React.Fragment key={lineRenderKey}>
          {line.paragraphBreakBefore && <div className="h-6" aria-hidden="true" />}
          {renderWordRow(line, lineId)}
        </React.Fragment>
      );
    });

  return (
    <div 
      key={"strophe_" + stropheProps.stropheId}
      data-strophe-block={stropheProps.stropheId}
      className={`w-full relative flex flex-col px-5 py-2 mx-1 my-1 min-h-[45px] ${stanzaExpanded ? (isPhone ? 'px-3' : (ctxIsHebrew ? 'pl-20' : 'pr-20')) : 'pr-5'} ${selected ? 'rounded border outline outline-offset-1 outline-2 outline-[#FFC300] drop-shadow-md' : 'rounded border'}`}
      style={
        {
          background: `${colorFillLocal}`,
          border: `2px solid ${borderColorLocal}`,
          // A chosen border colour draws twice as thick (like word boxes) so it
          // reads from a distance. Drawn as an inner shadow so the strophe's
          // size and text position don't change.
          boxShadow: hasBorderColor(borderColorLocal) ? `inset 0 0 0 2px ${borderColorLocal}` : undefined,
        }
      }
    >
      <div
        className={actionButtonWrapperClass}
        >
      {
      /* The select icon only enables color editing, so hide it for read-only users. */
      !ctxInViewMode &&
      <PassageTip key={"strophe" + stropheProps.stropheId + "SelectorTip"} text="Select strophe">
      <button
        key={"strophe" + stropheProps.stropheId + "Selector"}
        data-tour="strophe-select"
        data-strophe-id={stropheProps.stropheId}
        className={`${stanzaExpanded ? '' : 'mx-1'} hover:bg-theme active:bg-transparent ${actionButtonClass}`}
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
      expanded && stanzaExpanded && !ctxStropheNoteBtnOn && !ctxInViewMode ?
      <PassageTip wrap text={showNote ? "Close strophe notes and heading" : "Open strophe notes and heading"}>
      <button
        key={"strophe" + stropheProps.stropheId + "notepad"}
        data-tour="strophe-note-open"
        data-strophe-id={stropheProps.stropheId}
        className={`hover:bg-theme active:bg-transparent ${actionButtonClass}`}
        onClick={() => setShowNote(!showNote)}
        aria-label="Strophe note"
        aria-pressed={showNote}
      >
        <LuNotebookPen size={ACTION_ICON_SIZE - 2} color={contrastingForegroundColor} style={{pointerEvents:'none'}} />
      </button>
      </PassageTip>
      :
      <></>
      }
      {
        stanzaExpanded?
        <PassageTip text={expanded ? "Collapse strophe" : "Expand strophe"}>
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
      {shouldShowCollapsedTitle && (
        <div className={`flex w-0 min-w-full items-center ${noteTitleWrapperClass}`}>
          <span
            className={`block w-full truncate text-base font-semibold ${noteTitleTextClass}`}
            dir="auto"
            style={{ color: contrastingForegroundColor }}
          >
            {stropheNoteTitle}
          </span>
        </div>
      )}
      <div className={`${contentWidthClass} ${renderSideBySide ? 'flex flex-row gap-5' : 'flex flex-col gap-5'} ${ctxIsHebrew && renderSideBySide ? 'flex-row-reverse' : ''}`}>
        {
          ctxStropheNoteBtnOn ? (
            <>
            {
              !ctxIsHebrew && 
              <div
                className={`flex flex-col gap-5.5 z-10 rounded-md shadow-sm ${shouldShowNote ? '' : 'hidden'} w-full max-w-[360px] overflow-auto`}
                style={notePanelStyle}
                onMouseDown={handleNoteAreaMouseDown}
              >
                <StropheNotes firstWordId={firstWordId} lastWordId={lastWordId} stropheId={stropheProps.stropheId}/>
              </div>
            }
              <div
                className={`${shouldShowWords ? '' : 'hidden'} flex-1 min-w-0 overflow-x-auto`}
              >
                <div ref={attachWordArea}>
                  {renderStropheTitle()}
                  {renderLines()}
                </div>
              </div>
            {
              ctxIsHebrew && 
              <div
                className={`flex flex-col gap-5.5 z-10 rounded-md shadow-sm ${shouldShowNote ? '' : 'hidden'} w-full max-w-[360px] overflow-auto`}
                style={notePanelStyle}
                onMouseDown={handleNoteAreaMouseDown}
              >
                <StropheNotes firstWordId={firstWordId} lastWordId={lastWordId} stropheId={stropheProps.stropheId}/>
              </div>
            }
            </>
          ) : (
            <div className="relative">
              <div
                className={`${shouldRenderWordArea ? '' : 'hidden'} ${showOverlayNote ? 'invisible pointer-events-none' : ''} min-w-0 overflow-x-auto`}
              >
                <div ref={attachWordArea}>
                  {renderStropheTitle()}
                  
                  {renderLines()}
                </div>
              </div>
              {
                showOverlayNote &&
                <div
                  className="absolute inset-0"
                  onMouseDown={handleNoteAreaMouseDown}
                >
                  <div className="z-10 flex h-full w-full flex-col gap-5.5 rounded-md shadow-sm overflow-auto">
                    <StropheNotes firstWordId={firstWordId} lastWordId={lastWordId} stropheId={stropheProps.stropheId}/>
                  </div>
                </div>
              }
            </div>
          )
        }
      </div>
    </div>
  )
}
