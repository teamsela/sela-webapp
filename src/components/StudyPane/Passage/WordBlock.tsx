import { WordProps } from '@/lib/data';
import React, { useState, useEffect, useContext, useRef, useCallback, useLayoutEffect } from 'react';
import { DEFAULT_COLOR_FILL, DEFAULT_BORDER_COLOR, DEFAULT_TEXT_COLOR, FormatContext } from '../index';
import { hasBorderColor } from '@/lib/colors';
import { eventBus } from '@/lib/eventBus';
import { BoxDisplayConfig, BoxDisplayStyle, ColorActionType } from "@/lib/types";
import { wrapText, wordsHasSameColor } from "@/lib/utils";
import EsvPopover from './EsvPopover';
import { LanguageContext } from './PassageBlock';
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { applyVocalization } from '@/lib/vocalization';
import {
  buildHighlightedHebrewSegments,
  buildHighlightedTransliterationSegments,
  LETTER_CHIP_MAP,
  SOUND_CHIP_MAP,
} from '@/lib/hebrewHighlights';
import {
  analyzePgnAffixes,
  getWordLemma,
  buildPgnHebrewSegments,
  buildPgnTransliterationSegments,
  getPgnLetterHighlights,
  PGN_AFFIX_CHIP_MAP,
  pgnAffixFillOn,
  PgnAffixCode,
  PgnLetterHighlight,
  PgnTextSegment,
} from '@/lib/pgnAffixes';

type ZoomLevel = {
  [level: number]: { fontSize: string, fontInPx: string, maxWidthPx: number };
}
const zoomLevelMap: ZoomLevel = {
  0: { fontSize: "text-4xs", fontInPx: "6px", maxWidthPx: 38 },
  1: { fontSize: "text-3xs", fontInPx: "8px", maxWidthPx: 54 },
  2: { fontSize: "text-2xs", fontInPx: "10px", maxWidthPx: 63 },
  3: { fontSize: "text-xs", fontInPx: "12px", maxWidthPx: 72 },
  4: { fontSize: "text-sm", fontInPx: "14px", maxWidthPx: 84 },
  5: { fontSize: "text-base", fontInPx: "16px", maxWidthPx: 96 },
  6: { fontSize: "text-lg", fontInPx: "18px", maxWidthPx: 114 },
  7: { fontSize: "text-xl", fontInPx: "20px", maxWidthPx: 136 },
  8: { fontSize: "text-2xl", fontInPx: "24px", maxWidthPx: 148 },
}

const DEFAULT_ZOOM_LEVEL = 5;
const UNMARKED_FRAME = 2;
// Room between the frame and the letters; the frame sits beside, never over, neighbouring fills.
const UNMARKED_FRAME_GAP = 1;
// How far Hebrew text is lifted to centre its ink in the word box (px).
const HEBREW_TEXT_LIFT = 1.25;

export const WordBlock = ({
  wordProps,
  isFirstLineInStrophe = false
}: {
  wordProps: WordProps;
  isFirstLineInStrophe?: boolean;
}) => {

  const { ctxBoxDisplayConfig, ctxIndentNum,
    ctxSelectedWords, ctxSetSelectedWords, ctxSetNumSelectedWords,
    ctxSetSelectedStrophes, ctxColorAction, ctxSelectedColor,
    ctxSetColorFill, ctxSetBorderColor, ctxSetTextColor,
    ctxWordsColorMap, ctxSetWordsColorMap, ctxStudyMetadata, ctxStudyId,
    ctxAddToHistory, ctxInViewMode, ctxVocalization, ctxEditingWordId, ctxSetEditingWordId, ctxStudyBook,
    ctxCurrentSpokenWordIds,
    ctxSelectedSoundChipIds, ctxHighlightedSoundChipIds, ctxSoundHighlightEnabled,
    ctxSelectedLetterChipIds, ctxHighlightedLetterChipIds, ctxLetterHighlightEnabled,
    ctxHighlightedPgnAffixCodes, ctxPgnAffixHighlightEnabled,
    ctxLetterColorClearedWordIds,
  } = useContext(FormatContext)

  const { ctxIsHebrew, ctxDisplayMode } = useContext(LanguageContext)

  const [isEditingGloss, setIsEditingGloss] = useState(false);
  const [glossDraft, setGlossDraft] = useState(wordProps.metadata?.glossOverride ?? wordProps.gloss ?? "");
  const glossInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [glossEditWidth, setGlossEditWidth] = useState<number | null>(null);
  const skipBlurCommitRef = useRef(false);
  const canEditEnglish = ctxDisplayMode === "gloss" && !ctxInViewMode;
  const currentGlossValue = wordProps.metadata?.glossOverride ?? wordProps.gloss ?? "";
  const transliterationValue = wordProps.passageTransliteration || wordProps.wordInformation?.transliteration?.trim() || "";
  const hebrewValue = applyVocalization(
    wordProps.wlcWord || wordProps.wordInformation?.hebrew?.trim() || "",
    ctxVocalization,
  );
  const displayValue =
    ctxDisplayMode === "hebrew"
      ? hebrewValue
      : ctxDisplayMode === "transliteration"
        ? transliterationValue
        : currentGlossValue;

  const mapColor = ctxWordsColorMap.get(wordProps.wordId);
  const metaColor = ctxStudyMetadata.words[wordProps.wordId]?.color;

  const colorFillLocal = mapColor?.fill ?? metaColor?.fill ?? DEFAULT_COLOR_FILL;
  const borderColorLocal = mapColor?.border ?? metaColor?.border ?? DEFAULT_BORDER_COLOR;
  const textColorLocal = mapColor?.text ?? metaColor?.text ?? DEFAULT_TEXT_COLOR;
  // A stored colour is always a real colour (white fill and grey border
  // included); only an absent one falls back to the plain box.
  const hasFill = (mapColor?.fill ?? metaColor?.fill) !== undefined;
  const hasBorder = hasBorderColor(mapColor?.border ?? metaColor?.border);

  const [indentsLocal, setIndentsLocal] = useState(wordProps.metadata?.indent || 0);
  const selected = ctxSelectedWords.some(word => word.wordId === wordProps.wordId);
  const isCurrentSpokenWord = ctxCurrentSpokenWordIds.includes(wordProps.wordId);
  const [clickTimeout, setClickTimeout] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!isEditingGloss) {
      setGlossDraft(currentGlossValue);
    }
  }, [currentGlossValue, isEditingGloss]);

  useEffect(() => {
    if (isEditingGloss) {
      glossInputRef.current?.focus();
      glossInputRef.current?.select();
    }
  }, [isEditingGloss]);

  const ensureWordMetadataEntry = useCallback(() => {
    if (!ctxStudyMetadata.words[wordProps.wordId]) {
      ctxStudyMetadata.words[wordProps.wordId] = { ...(wordProps.metadata || {}) };
    }
    if (wordProps.metadata !== ctxStudyMetadata.words[wordProps.wordId]) {
      wordProps.metadata = ctxStudyMetadata.words[wordProps.wordId];
    }
    return ctxStudyMetadata.words[wordProps.wordId];
  }, [ctxStudyMetadata, wordProps]);

  const startEditingGloss = useCallback(() => {
    if (!canEditEnglish) return;
    skipBlurCommitRef.current = false;
    setGlossDraft(currentGlossValue);
    setIsEditingGloss(true);
    ctxSetEditingWordId(wordProps.wordId);
  }, [canEditEnglish, currentGlossValue, ctxSetEditingWordId, wordProps.wordId]);

  const cancelGlossEditing = useCallback((options?: { preserveEditingContext?: boolean }) => {
    skipBlurCommitRef.current = true;
    setIsEditingGloss(false);
    setGlossDraft(currentGlossValue);
    if (!options?.preserveEditingContext && ctxEditingWordId === wordProps.wordId) {
      ctxSetEditingWordId(null);
    }
  }, [currentGlossValue, ctxEditingWordId, ctxSetEditingWordId, wordProps.wordId]);

  const commitGlossChange = useCallback((value?: string, options?: { preserveEditingContext?: boolean }) => {
    if (!canEditEnglish) {
      setIsEditingGloss(false);
      if (!options?.preserveEditingContext && ctxEditingWordId === wordProps.wordId) {
        ctxSetEditingWordId(null);
      }
      return;
    }

    const nextValue = value !== undefined ? value : glossDraft;
    const sanitized = nextValue.replace(/\r?\n/g, ' ').trim();

    if (sanitized === currentGlossValue) {
      skipBlurCommitRef.current = true;
      setIsEditingGloss(false);
      setGlossDraft(currentGlossValue);
      if (!options?.preserveEditingContext && ctxEditingWordId === wordProps.wordId) {
        ctxSetEditingWordId(null);
      }
      return;
    }

    const metadataEntry = ensureWordMetadataEntry();
    metadataEntry.glossOverride = sanitized;
    wordProps.gloss = sanitized;

    skipBlurCommitRef.current = true;
    setIsEditingGloss(false);
    setGlossDraft(sanitized);
    ctxAddToHistory(ctxStudyMetadata);
    updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
    if (!options?.preserveEditingContext && ctxEditingWordId === wordProps.wordId) {
      ctxSetEditingWordId(null);
    }
  }, [canEditEnglish, currentGlossValue, ensureWordMetadataEntry, glossDraft, ctxAddToHistory, ctxStudyId, ctxStudyMetadata, wordProps, ctxEditingWordId, ctxSetEditingWordId]);

  const handleGlossKeyDown = useCallback((event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      commitGlossChange(event.currentTarget.value);
      event.currentTarget.blur();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancelGlossEditing();
      event.currentTarget.blur();
    }
  }, [cancelGlossEditing, commitGlossChange]);

  const handleGlossBlur = useCallback(() => {
    if (skipBlurCommitRef.current) {
      skipBlurCommitRef.current = false;
      return;
    }
    commitGlossChange();
  }, [commitGlossChange]);

  const handleGlossChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextValue = event.target.value;
    setGlossDraft(nextValue);
    const inputEl = event.currentTarget;
    inputEl.style.width = 'auto';
    setGlossEditWidth(Math.ceil(inputEl.scrollWidth) + 12);
  }, []);





  useEffect(() => {
    if (selected && ctxIndentNum != indentsLocal) {
      setIndentsLocal(ctxIndentNum);
      wordProps.metadata.indent = ctxIndentNum;
    }
  }, [ctxIndentNum])

  useEffect(() => {
    const indent = wordProps.metadata?.indent ?? 0;
    if (indentsLocal !== indent) {
      setIndentsLocal(indent);
    }
  }, [wordProps.metadata?.indent]);



  useEffect(() => {
    if (!selected && isEditingGloss) {
      commitGlossChange();
    }
  }, [selected, isEditingGloss, commitGlossChange]);

  useEffect(() => {
    if (!canEditEnglish) {
      if (isEditingGloss) {
        cancelGlossEditing();
      }
      if (ctxEditingWordId === wordProps.wordId) {
        ctxSetEditingWordId(null);
      }
      return;
    }

    if (ctxEditingWordId === wordProps.wordId && !isEditingGloss) {
      startEditingGloss();
    } else if (ctxEditingWordId !== wordProps.wordId && isEditingGloss) {
      commitGlossChange(undefined, { preserveEditingContext: true });
    }
  }, [canEditEnglish, ctxEditingWordId, ctxSetEditingWordId, wordProps.wordId, isEditingGloss, startEditingGloss, cancelGlossEditing, commitGlossChange]);



  const handleClick = (event: React.MouseEvent<HTMLSpanElement>) => {
    if (isEditingGloss) {
      return;
    }
    if (clickTimeout) {
      clearTimeout(clickTimeout);
      setClickTimeout(null);
      handleDoubleClick();
    } else {
      const timeout = setTimeout(() => {
        handleSingleClick();
        setClickTimeout(null);
      }, 200);
      setClickTimeout(timeout);
    }
  }

  // select or deselect word block
  const handleSingleClick = () => {
    let newSelectedWords = [...ctxSelectedWords]; // Clone the array
    
    if (!selected) {
      // Add if not already present (by ID)
      if (!newSelectedWords.some(w => w.wordId === wordProps.wordId)) {
        newSelectedWords.push(wordProps);
      }
    } else {
      // Remove by ID
      newSelectedWords = newSelectedWords.filter(w => w.wordId !== wordProps.wordId);
    }

    ctxSetSelectedWords(newSelectedWords);
    ctxSetNumSelectedWords(newSelectedWords.length);
    ctxSetSelectedStrophes([]);
  };

  const handleDoubleClick = () => {
    eventBus.emit("selectAllIdenticalWords", wordProps);
  }

  const verseNumStyles = {
    className: `${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 'text-xs' : 'text-base'} top-0 ${ctxIsHebrew ? 'right-0' : 'left-0'} sups w-1 position-absolute ${ctxIsHebrew ? 'ml-2' : ''}`,
    style: ctxIsHebrew ? {} : { marginRight: wordProps.verse.toString().length === 1 ? '0.25rem' : wordProps.verse.toString().length === 2 ? '0.25rem' : '0.125rem' }
  }

  const hebBlockSizeStyle = `w-[5.25rem] h-10`;
  const engBlockSizeStyle = `w-28 h-10 text-wrap`;

  let fontSize = zoomLevelMap[DEFAULT_ZOOM_LEVEL].fontSize;

  // Apply uniform width logic when uniformBoxes style is enabled
  if (ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes && !ctxIsHebrew) {
    const canvas = document.createElement('canvas');
    if (canvas) {
      // Get the 2D rendering context
      const context = canvas.getContext('2d');
      if (context) {
        context.font = zoomLevelMap[DEFAULT_ZOOM_LEVEL].fontInPx + " Satoshi";
        let currentLineCount = wrapText(displayValue.trim(), context, zoomLevelMap[DEFAULT_ZOOM_LEVEL].maxWidthPx /*(index === 0) ? 90 : 96*/);
        let currentZoomLevel = DEFAULT_ZOOM_LEVEL - 1;
        while (currentLineCount > 2 && currentZoomLevel >= 0) {
          context.font = zoomLevelMap[currentZoomLevel].fontInPx + " Satoshi";
          currentLineCount = wrapText(displayValue.trim(), context, zoomLevelMap[DEFAULT_ZOOM_LEVEL].maxWidthPx);
          fontSize = zoomLevelMap[currentZoomLevel].fontSize;
          currentZoomLevel--;
        }

        (currentLineCount > 2 && currentZoomLevel === -1) && (fontSize = "text-5xs");
      }
    }
  }

  useLayoutEffect(() => {
    if (!isEditingGloss) {
      setGlossEditWidth(null);
      return;
    }
    const inputEl = glossInputRef.current;
    if (!inputEl) {
      return;
    }
    inputEl.style.width = 'auto';
    setGlossEditWidth(Math.ceil(inputEl.scrollWidth) + 12);
  }, [isEditingGloss, glossDraft, fontSize]);

  // Use box-shadow instead of outline for the selection ring — avoids layout
  // shift on wrapping lines. contain: paint creates a paint
  // containment boundary so the shadow doesn't affect adjacent elements.
  // Selecting a word never changes its size or margins, which would push words to
  // the next row. The ring is drawn in the margin every word always has: outside
  // the letters' colors, and beside a neighbor's ring rather than over it.
  const ringWidth = ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 2 : 3;
  const selectedBoxShadow = selected ? `0 0 0 ${ringWidth}px #FFC300` : undefined;

  const renderIndents = (times: number) => {
    return (
      <div className="flex">
        {[...Array(times)].map((_, i) => (
          <div
            key={i}
            className={`wordBlock ${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 'mx-0.5' : 'mx-1'} select-none rounded border outline-offset-[-4px]`}
            style={{
              boxSizing: 'border-box',
              border: `${hasBorder ? '3px' : '2px'} solid transparent`,
              padding: `${hasBorder ? '1px' : '2px'}`,
            }}>
            <span className="flex select-none">
              {<sup {...verseNumStyles}></sup>}
              <span className={`whitespace-nowrap break-keep flex select-none px-2 ${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 'py-0.5' : 'py-1'} items-center justify-center text-center leading-none ${fontSize}
              ${ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes && (ctxDisplayMode === "hebrew" ? hebBlockSizeStyle : engBlockSizeStyle)}`}>
              </span>
            </span>
          </div>
        ))}
      </div>
    );
  };

  // Clear color took the letter colours off this word.
  const letterColorsCleared = ctxLetterColorClearedWordIds?.has(wordProps.wordId) ?? false;
  const selectedSoundIds = ctxSoundHighlightEnabled && !letterColorsCleared
    ? new Set(ctxHighlightedSoundChipIds)
    : new Set<string>();
  const selectedLetterIds = ctxLetterHighlightEnabled && !letterColorsCleared
    ? new Set(ctxHighlightedLetterChipIds)
    : new Set<string>();

  // PGN Hebrew Affixes: colour only the letters carrying person/gender/number.
  const pgnCodes = ctxPgnAffixHighlightEnabled && !letterColorsCleared
    ? new Set(ctxHighlightedPgnAffixCodes)
    : new Set<string>();

  // Hebrew glyphs sit low in the line box: the lamed's ascender leaves more
  // room above than the lowest pointing leaves below. Lifting the text by
  // moving padding from top to bottom centres the ink without changing the
  // word box's size.
  const textPadBase = ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 2 : 4;
  const textLift = ctxDisplayMode === "hebrew" ? HEBREW_TEXT_LIFT : 0;
  const textPadTop = textPadBase - textLift;
  const textPadBottom = textPadBase + textLift;

  // Letter colouring is a closed box filling the word box's inside height:
  // it reaches through the text's padding and the box's padding to the
  // inside edge of the border, with equal negative margins so the layout is
  // exactly as it was (word boxes never change size).
  const letterBoxStyle = (): React.CSSProperties => {
    const boxPad = ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 0 : hasBorder ? 1 : 2;
    const top = textPadTop + boxPad;
    const bottom = textPadBottom + boxPad;
    return {
      paddingTop: `${top}px`,
      paddingBottom: `${bottom}px`,
      marginTop: `-${top}px`,
      marginBottom: `-${bottom}px`,
      paddingInline: "1px",
      borderRadius: 4,
    };
  };

  const pgnSegmentStyle = (highlight?: PgnLetterHighlight): React.CSSProperties | undefined => {
    const palette = highlight && PGN_AFFIX_CHIP_MAP.get(highlight.code as PgnAffixCode)?.palette;
    if (!palette) return undefined;
    if (highlight.kind === "unmarked") {
      // No affix letter: the bare root is the form, so it is framed in the
      // chip's own colour rather than filled.
      // The frame sits inside the box, so it gets its own width plus a gap
      // on each side: the word grows a few pixels rather than the frame
      // cutting into the first and last letters.
      return {
        ...letterBoxStyle(),
        paddingInline: `${UNMARKED_FRAME + UNMARKED_FRAME_GAP}px`,
        outline: `${UNMARKED_FRAME}px solid ${palette.fill}`,
        outlineOffset: `-${UNMARKED_FRAME}px`,
      };
    }
    // Affix letters: solid fill only. A border is reserved for the framed
    // unmarked roots, where it is the indicator.
    const shown = pgnAffixFillOn(palette.fill, palette.text, hasFill ? colorFillLocal : undefined);
    return {
      ...letterBoxStyle(),
      backgroundColor: shown.fill,
      color: shown.text,
    };
  };

  const renderPgnSegments = (segments: PgnTextSegment[], key: string) =>
    segments.map((segment, index) => (
      <span
        key={`${wordProps.wordId}-${key}-${index}`}
        data-pgn-affix={segment.highlight ? `${segment.highlight.code}:${segment.highlight.kind}` : undefined}
        style={pgnSegmentStyle(segment.highlight) ?? letterBoxStyle()}
      >
        {segment.text}
      </span>
    ));

  const renderInlineHighlightSegments = () => {
    if (pgnCodes.size > 0) {
      if (ctxDisplayMode === "transliteration") {
        const source = wordProps.passageTransliterationSource || wordProps.wlcWord || "";
        const highlights = getPgnLetterHighlights(
          analyzePgnAffixes(source, wordProps.morphology, getWordLemma(wordProps)),
          pgnCodes,
        );
        return renderPgnSegments(
          buildPgnTransliterationSegments(transliterationValue, source, highlights),
          "pgn-translit",
        );
      }
      // Analyse the fully pointed text; the display may have marks removed.
      const highlights = getPgnLetterHighlights(
        analyzePgnAffixes(wordProps.wlcWord || hebrewValue, wordProps.morphology, getWordLemma(wordProps)),
        pgnCodes,
      );
      return renderPgnSegments(buildPgnHebrewSegments(hebrewValue, highlights), "pgn-hebrew");
    }

    if (ctxDisplayMode === "transliteration") {
      const segments = buildHighlightedTransliterationSegments(
        transliterationValue,
        selectedSoundIds,
      );

      return segments.map((segment, index) => {
        const palette = segment.highlightId
          ? SOUND_CHIP_MAP.get(segment.highlightId)?.palette
          : undefined;

        return (
          <span
            key={`${wordProps.wordId}-translit-${index}`}
            style={{
              ...letterBoxStyle(),
              ...(palette ? {
                backgroundColor: palette.fill,
                color: palette.text,
              } : {}),
            }}
          >
            {segment.text}
          </span>
        );
      });
    }

    // יהוה (Tetragrammaton, H3068) is a qere perpetuum — its written letters carry
    // no sound when read aloud (pronounced "Adonai"). Suppress sound highlighting
    // on Hebrew letters only; letter distribution and transliteration stay intact.
    const isTetrag = Math.trunc(wordProps.strongNumber || 0) === 3068;
    const hebrewSoundIds = isTetrag ? new Set<string>() : selectedSoundIds;

    const segments = buildHighlightedHebrewSegments(
      hebrewValue,
      hebrewSoundIds,
      selectedLetterIds,
    );

    return segments.map((segment, index) => {
      const palette = segment.highlightId
        ? SOUND_CHIP_MAP.get(segment.highlightId)?.palette ??
          LETTER_CHIP_MAP.get(segment.highlightId)?.palette
        : undefined;

      return (
        <span
          key={`${wordProps.wordId}-hebrew-${index}`}
          style={{
            ...letterBoxStyle(),
            ...(palette ? {
              backgroundColor: palette.fill,
              color: palette.text,
            } : {}),
          }}
        >
          {segment.text}
        </span>
      );
    });
  };

  return (
    <div className="flex">
      {/* Show indents when uniformBoxes style is enabled */}
      {ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes && indentsLocal > 0 && renderIndents(indentsLocal)}
      <div
        id={wordProps.wordId.toString()}
        data-word-id={wordProps.wordId}
        key={wordProps.wordId}
        className={`wordBlock ${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 'mx-0.5' : 'mx-1'} rounded border ${selected ? 'drop-shadow-md' : 'outline-offset-[-4px]'}`}
        style={{
          background: `${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 
            (hasFill ? colorFillLocal : 'transparent') : 
            colorFillLocal}`,
          boxSizing: 'border-box',
          border: `${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 
            (hasBorder ? `2px solid ${borderColorLocal}` : '2px solid transparent') : 
            `${hasBorder ? '3px' : '2px'} solid ${hasBorder ? borderColorLocal : DEFAULT_BORDER_COLOR}`}`,
          padding: `${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 
            '0px' : 
            hasBorder ? '1px' : '2px'}`,
          color: `${textColorLocal}`,
          lineHeight: `${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? '0.8' : 'inherit'}`,
          boxShadow: selectedBoxShadow,
          contain: 'paint',
        }}>
        <span
          className={`flex ${ctxDisplayMode === "transliteration" ? 'hbFontExemption' : ''}`}
          onClick={handleClick}
        >
          {wordProps.showVerseNum ?
            <EsvPopover
              verseNumStyles={verseNumStyles}
              chapterNumber={wordProps.chapter}
              verseNumber={wordProps.verse}
              bookName={ctxStudyBook}
              renderFromBottom={isFirstLineInStrophe}
            /> :
            (ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes) ? <sup {...verseNumStyles}></sup> : ''}
          <span
            className={`whitespace-nowrap break-keep flex select-none ${ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox ? 
              (wordProps.showVerseNum ? 'px-1' : 'px-0') : 'px-2'} items-center justify-center text-center hover:opacity-60 leading-none ClickBlock ${fontSize}
              ${ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes && (ctxDisplayMode === "hebrew" ? hebBlockSizeStyle : engBlockSizeStyle)} ${ctxDisplayMode === "transliteration" ? 'hbFontExemption' : ''} relative`}
            data-clicktype="clickable"
            style={{
              paddingTop: `${textPadTop}px`,
              paddingBottom: `${textPadBottom}px`,
              textDecoration: isCurrentSpokenWord ? 'underline' : 'none',
              textDecorationThickness: isCurrentSpokenWord ? '3px' : undefined,
              textUnderlineOffset: isCurrentSpokenWord ? '0.2em' : undefined,
              textDecorationColor: isCurrentSpokenWord ? '#FFC300' : undefined,
              transition: 'text-decoration-color 140ms ease-in-out',
            }}
          >
            {ctxDisplayMode === "gloss" ? (
              isEditingGloss ? (
                <>
                  <textarea
                    ref={glossInputRef}
                    value={glossDraft}
                    onChange={handleGlossChange}
                    onKeyDown={handleGlossKeyDown}
                    onBlur={handleGlossBlur}
                    rows={1}
                    className="h-full resize-none bg-transparent text-current text-center leading-none focus:outline-none"
                    style={{
                      width: glossEditWidth ? `${glossEditWidth}px` : 'auto',
                      minWidth: '4ch',
                      fontSize: 'inherit',
                      fontFamily: 'inherit',
                      lineHeight: 'inherit',
                    }}
                    onClick={(event) => event.stopPropagation()}
                    onMouseDown={(event) => event.stopPropagation()}
                  />
                </>
              ) : currentGlossValue
            ) : renderInlineHighlightSegments()}
          </span>
        </span>
      </div>
    </div>
  );

}
