import { BoxDisplayStyle, LanguageMode } from "@/lib/types";
import { StanzaProps } from "@/lib/data";
import React, { useContext, useEffect, useState, useRef, useMemo } from "react";
import { FormatContext, DEFAULT_COLOR_FILL, DEFAULT_BORDER_COLOR } from "..";
import { COLLAPSED_STANZA, STANZA_MIN_WIDTH, STANZA_WIDTH } from "./readingWidth";
import { WidthHandle } from "./WidthHandle";
import { COUNT_ROOM, ParallelCountLabel } from "./ParallelCounts";
import { HeadingWidth } from "./HeadingWidth";
import { ParallelHeading } from "./ParallelHeading";
import { StropheBlock } from "./StropheBlock";
import { CounterLabel, CounterStropheBlock } from "./CounterStropheBlock";
import { LuArrowLeftToLine, LuArrowRightToLine } from "react-icons/lu";
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { LanguageContext } from "./PassageBlock";
import { getReadableTextColor } from "@/lib/color";
import { STANZA_FRAME } from "./frame";
import { readStropheHeading } from "@/lib/counter";
import { CollapsedColumnLabel, CollapsedLabel } from "./CollapsedLabel";
import type { StanzaVerses } from "@/lib/passageVerses";
import { PassageTip } from './PassageTip';

export const StanzaBlock = ({
  stanzaProps,
  index,
  passageVerses,
}: {
  stanzaProps: StanzaProps,
  /** Its place in the passage. */
  index: number,
  /** The verse numbers of every stanza in the passage. */
  passageVerses: StanzaVerses[],
}) => {

  const { ctxStudyMetadata, ctxSetStudyMetadata, ctxAddToHistory, ctxSetNumSelectedWords, ctxSetSelectedWords, ctxStudyId, ctxInViewMode, ctxLanguageMode, ctxWrapText, ctxStackStanzas, ctxPassageProps, ctxInTextCounterOn, ctxBoxDisplayConfig, ctxStudyNotes, ctxActiveLayerId, ctxSelectedStrophes, ctxSetSelectedStrophes } = useContext(FormatContext);
  const { ctxIsHebrew } = useContext(LanguageContext);
  const [expanded, setExpanded] = useState(stanzaProps.metadata?.expanded ?? true);
  const [isEditingHeading, setIsEditingHeading] = useState(false);
  const [editHeadingValue, setEditHeadingValue] = useState(stanzaProps.metadata?.title ?? "");
  const headingInputRef = useRef<HTMLTextAreaElement | null>(null);
  const headingEditorAreaRef = useRef<HTMLDivElement | null>(null);
  const saveHeadingRef = useRef<() => void>(() => {});

  // Contrasting text color for the heading (stanzas don't have per-stanza colors, so use default)
  const contrastingForegroundColor = useMemo(
    () => getReadableTextColor(DEFAULT_COLOR_FILL),
    []
  );

  const isStackedSingle = ctxLanguageMode != LanguageMode.Parallel && ctxStackStanzas && ctxPassageProps.stanzaProps.length > 1;
  const shouldStackStanzas = ctxLanguageMode == LanguageMode.Parallel || isStackedSingle;
  const wrapsSideBySide = ctxWrapText && !shouldStackStanzas;
  const isParallelMode = ctxLanguageMode == LanguageMode.Parallel;
  // In parallel the text gets the side margin: the collapse button only needs the heading row.
  const stanzaHorizontalPaddingClass = !expanded && !shouldStackStanzas ? '' : isParallelMode
    ? 'px-2'
    : (ctxIsHebrew ? 'pl-2' : 'pr-2');
  // Beside other stanzas, the edge reading ends at can be dragged, which is also where the
  // next one starts, and the first stanza's outer edge.
  const sharesScreen = !shouldStackStanzas && ctxPassageProps.stanzaProps?.length > 1;
  const isFirst = ctxPassageProps.stanzaProps?.[0]?.stanzaId === stanzaProps.stanzaId;
  const widthHandleSides: ("left" | "right")[] = !expanded ? [] : !sharesScreen ? ["left", "right"]
    : [ctxIsHebrew ? "left" : "right", ...(isFirst ? [ctxIsHebrew ? "right" as const : "left" as const] : [])];
  const showsParallelCounts = isParallelMode && ctxInTextCounterOn && expanded && stanzaProps.strophes.length > 0;
  // Scaled from the top, and from the side the strophe buttons are (15px from the arrow's centre), so the arrows stay in line.
  // Collapsed beside others, the stanza is only as wide as this button. Stacked it is a
  // single row, and the button stays halfway down it at any zoom.
  const isBar = !expanded && shouldStackStanzas;
  const stanzaCollapseButtonSideClass = !expanded && !shouldStackStanzas ? 'inset-x-0 top-0 flex justify-center origin-top'
    : isBar ? `inset-y-0 flex items-center ${ctxIsHebrew ? 'left-0 origin-[calc(50%-15px)_50%]' : 'right-0 origin-[calc(50%+15px)_50%]'}`
    : ctxIsHebrew ? 'left-0 top-0 origin-[calc(50%-15px)_0]' : 'right-0 top-0 origin-[calc(50%+15px)_0]';
  // In parallel the heading is centred between the languages, so it keeps clear
  // of the collapse button on both sides.
  const headingReservedSidePaddingClass = isParallelMode
    ? 'px-12'
    : 'px-2';
  // In a single language the whole heading ends before that button.
  const headingEndClass = ctxIsHebrew ? 'pl-10' : 'pr-10';
  // On the right in the Hebrew view; in the English view by the heading's own language (dir="auto").
  const headingAlignClass = isParallelMode ? 'text-center' : ctxIsHebrew ? 'text-right' : 'text-start';

  // Single-language in-text counter: instead of an inline gutter, the stanza
  // renders a second stack of (neutral) count boxes side by side with the
  // language strophes, each strophe box mirrored so rows stay aligned. The
  // WORDS/UNITS pill sits in the counter stack's own heading-row slot.
  const sideBySideCounter = ctxInTextCounterOn && !isParallelMode;
  // Only lay out the two side-by-side columns when the stanza is expanded and
  // has strophes; a collapsed stanza falls back to the normal single-column
  // rendering (strophe bars), keeping its pt-10 heading reserve.
  const useCounterColumns =
    sideBySideCounter && expanded && stanzaProps.strophes.length > 0;

  // Sync edit heading when external changes occur
  useEffect(() => {
    if (isEditingHeading) return;
    const currentHeading = stanzaProps.metadata?.title ?? "";
    if (editHeadingValue !== currentHeading) {
      setEditHeadingValue(currentHeading);
    }
  }, [stanzaProps.metadata?.title, isEditingHeading]);

  const startEditing = () => {
    setIsEditingHeading(true);
    // Focus the input after it mounts, ready to type after the text.
    setTimeout(() => {
      const input = headingInputRef.current;
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
    }, 0);
  };

  const cancelEditing = () => {
    setIsEditingHeading(false);
    setEditHeadingValue(stanzaProps.metadata?.title ?? "");
  };

  const saveHeading = () => {
    const newHeading = editHeadingValue.trim();
    const currentHeading = stanzaProps.metadata?.title ?? "";
    if (newHeading !== currentHeading && ctxStudyId && !ctxInViewMode) {
      const updatedMetadata = { ...ctxStudyMetadata };
      const firstStrophe = stanzaProps.strophes[0];
      if (firstStrophe && firstStrophe.lines[0] && firstStrophe.lines[0].words[0]) {
        const firstWordId = firstStrophe.lines[0].words[0].wordId;
        // Ensure the word metadata entry exists
        if (!updatedMetadata.words[firstWordId]) {
          updatedMetadata.words[firstWordId] = {};
        }
        updatedMetadata.words[firstWordId].stanzaMd = {
          ...updatedMetadata.words[firstWordId].stanzaMd,
          title: newHeading || undefined
        };
        ctxSetStudyMetadata(updatedMetadata);
        ctxAddToHistory(updatedMetadata);
        updateMetadataInDb(ctxStudyId, updatedMetadata);
      }
    }
    setIsEditingHeading(false);
  };

  saveHeadingRef.current = saveHeading;

  useEffect(() => {
    if (!isEditingHeading) return;

    const handleOutsidePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (headingEditorAreaRef.current?.contains(target)) return;
      saveHeadingRef.current();
    };

    document.addEventListener("mousedown", handleOutsidePointerDown);
    document.addEventListener("touchstart", handleOutsidePointerDown);

    return () => {
      document.removeEventListener("mousedown", handleOutsidePointerDown);
      document.removeEventListener("touchstart", handleOutsidePointerDown);
    };
  }, [isEditingHeading]);

  const handleCollapseBlockClick = () => {
    setExpanded(prevState => !prevState);

    stanzaProps.metadata.expanded = !expanded;
    const firstWordIdinStanza = stanzaProps.strophes[0].lines[0].words[0].wordId;
    ctxStudyMetadata.words[firstWordIdinStanza] ??= {};
    const firstWordMetadata = ctxStudyMetadata.words[firstWordIdinStanza];
    firstWordMetadata.stanzaMd ??= {};
    firstWordMetadata.stanzaMd.expanded = stanzaProps.metadata.expanded;

    if (!ctxInViewMode) {
      updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
    }

    // remove any selected word blocks if stanza block is collapsed or expanded
    ctxSetSelectedWords([]);
    ctxSetNumSelectedWords(0);
    // Nor can its strophes stay selected out of sight.
    const visible = ctxSelectedStrophes.filter(({ stropheId }) => !stanzaProps.strophes.some((strophe) => strophe.stropheId === stropheId));
    if (expanded && visible.length < ctxSelectedStrophes.length) ctxSetSelectedStrophes(visible);
  }
  
  useEffect(() => {
    stanzaProps.metadata?.expanded ? setExpanded(true) : setExpanded(false)
    if(stanzaProps.metadata?.expanded === undefined) {
      setExpanded(true)
    }
  }, [stanzaProps.metadata?.expanded])

  // Heading display helpers
  const hasHeading = Boolean(stanzaProps.metadata?.title);
  const placeholderText = "Add stanza heading...";
  const { stanza: verses, strophes: stropheVerses } = passageVerses[index];
  // What the numbers of a stanza collapsed beside others line up with: the first strophe
  // of the nearest open stanza.
  const columnLevel = () => {
    const stanzas = ctxPassageProps.stanzaProps;
    const isOpen = (block?: { metadata?: { expanded?: boolean } }) => block?.metadata?.expanded ?? true;
    const nearest = stanzas
      .map((stanza, at) => ({ stanza, distance: Math.abs(at - index) }))
      .filter(({ stanza, distance }) => distance > 0 && isOpen(stanza))
      .sort((a, b) => a.distance - b.distance)[0];
    const first = nearest?.stanza.strophes[0];
    if (!first || !isOpen(first) || readStropheHeading(ctxStudyNotes, ctxActiveLayerId, first.stropheId)) return "row";
    return ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? "verse" : "boxedVerse";
  };
  const collapsedLabel = (editor?: React.ComponentProps<typeof CollapsedLabel>["editor"]) => (
    <CollapsedLabel
      editor={editor}
      verses={verses}
      heading={stanzaProps.metadata?.title}
      color={contrastingForegroundColor}
      rtl={ctxIsHebrew && !isParallelMode}
      centered={isParallelMode}
      edit={ctxInViewMode ? undefined : {
        onClick: startEditing,
        placeholder: placeholderText,
        buttonProps: { "data-tour": "stanza-heading", "data-stanza-id": stanzaProps.stanzaId },
      }}
    />
  );

  // Room for the heading in a single language: its padding, its frame while typed in
  // and the collapse button.
  const headingWidth = (expanded || isBar) && !isParallelMode && (isBar || isEditingHeading || hasHeading)
    ? <HeadingWidth text={`${isBar ? `${verses}   ` : ""}${isEditingHeading ? editHeadingValue || placeholderText : stanzaProps.metadata?.title ?? ""}`} reserve={60} />
    : null;

  const renderArrow = () => {
    if (shouldStackStanzas) {
      if (expanded) {
        return (
            <LuArrowLeftToLine className="rotate-[-90deg]" fontSize="1.1em" style={{pointerEvents:'none'}} />
        )
      }
      else {
        return (
          <>
          { 
            ctxIsHebrew ? <LuArrowRightToLine fontSize="1.1em" style={{pointerEvents:'none'}} /> : <LuArrowLeftToLine fontSize="1.1em" style={{pointerEvents:'none'}} />
          } 
          </>
        )  
      }
   
    }
    else {
      return (
        <>
          { ((!expanded && ctxIsHebrew) || (expanded && !ctxIsHebrew)) && <LuArrowLeftToLine fontSize="1.1em" style={{pointerEvents:'none'}} /> }
          { ((!expanded && !ctxIsHebrew) || (expanded && ctxIsHebrew)) && <LuArrowRightToLine fontSize="1.1em" style={{pointerEvents:'none'}} /> }        
        </>
      )        
    }
  }

  // Shared heading content (used in both expanded and collapsed modes)
  const renderHeadingContent = (isEditing: boolean) => {
    if (isEditing) {
      const box = (
        <textarea
          ref={headingInputRef}
          rows={1}
          value={editHeadingValue}
          onChange={(e) => setEditHeadingValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              saveHeading();
            }
            if (e.key === 'Escape') {
              e.preventDefault();
              cancelEditing();
            }
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onBlur={saveHeading}
          // The tutorial points at the heading; it stays the target while typed in.
          data-tour="stanza-heading"
          data-stanza-id={stanzaProps.stanzaId}
          dir="auto"
          className={`block w-full resize-none rounded bg-transparent text-base font-semibold outline-none placeholder-shown:whitespace-nowrap ${headingAlignClass} ${isBar ? `overflow-hidden whitespace-nowrap ${isParallelMode ? '' : 'px-1'} -my-px border border-primary` : `${isParallelMode ? 'py-1' : 'border border-primary py-0.5'} ${headingReservedSidePaddingClass}`}`}
          style={{ color: contrastingForegroundColor }}
          placeholder={placeholderText}
        />
      );
      if (!isBar) return box;
      return (
        <div className={`w-full ${isParallelMode ? 'py-1' : 'border border-transparent py-0.5'} ${headingReservedSidePaddingClass}`}>
          {collapsedLabel({ text: editHeadingValue || placeholderText, box })}
        </div>
      );
    }

    // Read-only users can't edit the heading, so never show the "Add stanza
    // heading..." affordance. Render an existing heading as plain text; render
    // nothing when there's no heading.
    if (isBar) return <div className={`w-full ${isParallelMode ? 'py-1' : 'border border-transparent py-0.5'} ${headingReservedSidePaddingClass}`}>{collapsedLabel()}</div>;
    if (ctxInViewMode) {
      if (!hasHeading) {
        return null;
      }
      return (
        <span
          className={`block w-full truncate ${isParallelMode ? 'py-1' : 'border border-transparent py-0.5'} text-base font-semibold ${headingAlignClass} ${headingReservedSidePaddingClass}`}
          dir="auto"
          style={{ color: contrastingForegroundColor }}
        >
          {stanzaProps.metadata?.title}
        </span>
      );
    }

    const headingText = (
      <span
        className={`block w-full truncate text-base font-semibold ${!hasHeading ? 'italic opacity-0 transition-opacity group-hover:opacity-50' : ''} ${headingAlignClass}`}
        dir="auto"
        style={{ color: contrastingForegroundColor }}
      >
        {hasHeading ? stanzaProps.metadata?.title : placeholderText}
      </span>
    );
    // In parallel the whole row is the button (see ParallelHeading).
    if (isParallelMode) return <div className={`py-1 ${headingReservedSidePaddingClass}`}>{headingText}</div>;

    return (
      <button
        type="button"
        onClick={startEditing}
        data-tour="stanza-heading"
        data-stanza-id={stanzaProps.stanzaId}
        className={`group flex w-full items-center rounded border border-transparent py-0.5 hover:bg-theme active:bg-transparent ${headingReservedSidePaddingClass}`}
        title={hasHeading ? "Edit heading" : "Add heading"}
      >
        {headingText}
      </button>
    );
  };

  return(
      <div
      key={"stanza_" + stanzaProps.stanzaId}
      data-stanza-block={stanzaProps.stanzaId}
      style={!shouldStackStanzas ? {
        maxWidth: wrapsSideBySide ? STANZA_WIDTH : undefined,
        ...(!expanded && { width: COLLAPSED_STANZA }),
        ...(expanded && { minWidth: wrapsSideBySide ? STANZA_MIN_WIDTH : "var(--stanza-least)", flexGrow: "var(--stanza-grow)", ...(!wrapsSideBySide && { flexBasis: "var(--stanza-basis)" }) }),
      } : showsParallelCounts ? { paddingLeft: COUNT_ROOM } : undefined}
      className={`relative ${isParallelMode ? 'col-span-full grid grid-cols-[subgrid]' : `flex flex-col ${useCounterColumns ? '' : 'pt-10'}`} ${isParallelMode ? '' : isStackedSingle ? 'w-full min-w-0' : 'flex-none'} ${stanzaHorizontalPaddingClass} rounded border ${STANZA_FRAME}`}
      >
      {widthHandleSides.map((side) => <WidthHandle key={side} side={side} sharesScreen={sharesScreen} />)}
      <div
        // Raised while hovered or focused, so its tooltip draws over the
        // strophe buttons below it (they come later, at the same z-index).
        className={`z-1 hover:z-30 focus-within:z-30 absolute p-[0.5] m-[0.5] bg-transparent [scale:var(--zoom-cap,1)] data-[pinned]:[background:linear-gradient(#F1F5F9,#F1F5F9)_center/100%_28px_no-repeat] ${stanzaCollapseButtonSideClass}`}
        data-pinned-buttons
        >
      <PassageTip text={expanded ? "Collapse stanza" : "Expand stanza"} edge={ctxIsHebrew !== (!expanded && sharesScreen && isFirst) ? "left" : "right"}>
      <button
        key={"strophe" + stanzaProps.stanzaId + "Selector"}
        className={`p-2 m-1 hover:bg-theme active:bg-transparent`}
        onClick={() => handleCollapseBlockClick()}
        aria-label={expanded ? "Collapse stanza" : "Expand stanza"}
        aria-expanded={expanded}
        data-clicktype={'clickable'}
      >
        { renderArrow() }
      </button>
      </PassageTip>
      </div>
      {/* Expanded heading display (parallel + single-no-counter). In the
          side-by-side counter layout the heading is rendered in-flow inside the
          language column instead (see below). */}
      {(expanded || isBar) && stanzaProps.strophes.length > 0 && !useCounterColumns && (
        ctxLanguageMode == LanguageMode.Parallel ? (
          // In parallel mode, one heading, as wide as the strophes below it and a
          // small gap clear of the stanza's border, its text centred between the languages.
          // One row tall even when empty (view mode, no heading), so the stanza's
          // collapse arrow never sits on the first strophe's.
          <ParallelHeading
            ref={headingEditorAreaRef}
            // Ends before the collapse button, as do its hover color and text box frame.
            rowClassName={`mr-9 ${isBar ? "my-1" : "mt-1"}`}
            className="min-h-8"
            editing={isEditingHeading && !isBar}
            onEdit={isBar || isEditingHeading || ctxInViewMode ? undefined : startEditing}
            buttonProps={{
              "data-tour": "stanza-heading",
              "data-stanza-id": stanzaProps.stanzaId,
              title: hasHeading ? "Edit heading" : "Add heading",
              "aria-label": stanzaProps.metadata?.title || "Add stanza heading",
            }}
          >
            <div className="w-full max-w-3xl">{renderHeadingContent(isEditingHeading)}</div>
          </ParallelHeading>
        ) : (
          // In single mode, heading uses absolute positioning within the reserved
          // pt-10 space at the top of the stanza, 2px down: with the first strophe's
          // margin, that is halfway between the stanza's border and the strophe.
          <div
            ref={headingEditorAreaRef}
            className={`absolute ${isBar ? "top-0" : "top-0.5"} flex h-10 items-center ${headingEndClass} ${ctxIsHebrew ? 'justify-end' : 'justify-start'}`}
            style={{ insetInlineStart: "0.25rem", insetInlineEnd: "0.25rem" }}
          >
            {renderHeadingContent(isEditingHeading)}
          </div>
        )
      )}

      {!expanded && !isBar && (
        <CollapsedColumnLabel verses={verses} level={columnLevel()} color={contrastingForegroundColor} />
      )}

      {showsParallelCounts && <ParallelCountLabel />}

      {isParallelMode ? (
        stanzaProps.strophes.map((strophe, stropheIndex) => (
          <StropheBlock stropheProps={strophe} key={strophe.stropheId} stanzaExpanded={expanded} verses={stropheVerses[stropheIndex]} />
        ))
      ) : useCounterColumns ? (
        // Single-language + counter: two stacks side by side, kept inside the
        // stanza border. The counter stack is the first child; a plain flex-row
        // then places it on the reading-start side automatically, because the
        // passage inherits `direction: rtl` in Hebrew — so the counter sits left
        // of English text and right of Hebrew text (matching the verse-number
        // side and the old inline gutter). Do NOT add flex-row-reverse: combined
        // with the inherited rtl it would cancel out and push the counter back
        // to the left in Hebrew.
        <div className="flex flex-row">
          {/* Counter stack — WORDS/UNITS pill occupies the heading-row slot (h-10,
              matching the language heading row) so both stacks' strophes start at
              the same y and stay row-aligned. */}
          <div className="flex flex-col shrink-0 ms-1">
            {/* h-10 slot always present (keeps the counter column's strophes
                row-aligned with the language column, whose stanza-heading row is
                also h-10). */}
            <div className="flex h-10 items-center justify-center" aria-hidden="true">
              <CounterLabel />
            </div>
            {stanzaProps.strophes.map((strophe) => (
              <CounterStropheBlock
                key={strophe.stropheId}
                stropheProps={strophe}
                stanzaExpanded={expanded}
              />
            ))}
          </div>
          {/* Language stack — in-flow stanza heading row (h-10) above the strophes. */}
          <div className="flex flex-col flex-1 min-w-0">
            <div
              ref={headingEditorAreaRef}
              // Takes the column's width without asking for any (HeadingWidth does that).
              className={`relative top-0.5 flex h-10 w-0 min-w-full items-center ${headingEndClass} ${ctxIsHebrew ? 'justify-end' : 'justify-start'}`}
            >
              {renderHeadingContent(isEditingHeading)}
            </div>
            {headingWidth}
            {stanzaProps.strophes.map((strophe, stropheIndex) => (
              <StropheBlock
                stropheProps={strophe}
                key={strophe.stropheId}
                stanzaExpanded={expanded}
                verses={stropheVerses[stropheIndex]}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className={`flex flex-col ${shouldStackStanzas ? 'w-full min-w-0' : ''}`}>
        {headingWidth}
        {
            stanzaProps.strophes.map((strophe, stropheIndex) => {
                return (
                    <StropheBlock
                    stropheProps={strophe}
                    key={strophe.stropheId}
                    stanzaExpanded={expanded}
                    verses={stropheVerses[stropheIndex]}
                    />
                )
            })
        }
        </div>
      )}
      </div>
  )
}
