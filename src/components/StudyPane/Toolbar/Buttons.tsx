"use client";

import { LuUndo2, LuRedo2, LuPaintBucket, LuEraser } from "react-icons/lu";
import { ToolbarButton, ToolTip } from "./ToolbarButton";
import { BorderColorIcon, ClearWorkspaceColorIcon, EditGlossIcon, FontColorIcon, IndentIcon, StructureIcon, TextWidthIcon, UniformWidthIcon, WordBoxesIcon, type StructureAction, type StructureLevel, StanzaLayoutIcon } from "./ToolbarIcons";
import {
  clearAllAvailability,
  clearFormatAvailability,
  colorAvailability,
  editGlossAvailability,
  indentAvailability,
  redoAvailability,
  stanzaTargets,
  structureAvailability,
  undoAvailability,
  stanzaLayoutAvailability,
} from "@/lib/toolbarAvailability";

import { SwatchesPicker } from 'react-color';
import { FALLBACK_SWATCH_GROUPS, CLEAR_SWATCH, MIXED_COLOR } from "@/lib/colors";
import React, { useContext, useEffect, useCallback, useRef, useState } from 'react';

import { FormatContext, cloneHighlightCache, cloneWordsColorMap } from '../index';
import { BoxDisplayConfig, BoxDisplayStyle, ColorActionType, ColorPickerProps, LanguageMode, StructureUpdateType } from "@/lib/types";
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { historyShortcut } from "@/lib/historyShortcuts";

import { ColorSource, StudyMetadata, StropheProps, WordProps, ColorData } from '@/lib/data';
import { clearAllFormattingState, hasAnyColorFormatting } from "@/lib/formatting";
import { LETTER_COLORS_OFF, hasLetterColors, sameLetterColors, withLetterColorsCleared } from "@/lib/letterColors";
import { saveStudyNotes, withHeadings } from "@/lib/stropheHeadings";
import { isPracticeMode } from "@/lib/practiceMode";

/*
  Undo and redo. A history entry holds the study metadata and highlight state
  after a step, plus the letter colours and strophe headings just before and
  just after it; those two are only put back on steps that changed them.
  When the step belongs to another layer, the passage switches to it and a
  short notice at the bottom of the screen says so. How the passage is shown
  (language display, word boxes, stacked stanzas,
  text width, zoom) is not a step: it stays as it is now.
*/
const withDisplaySettingsOf = (metadata: StudyMetadata, current: StudyMetadata): StudyMetadata => {
  const { lang, nonEnglishDisplayMode, boxStyle, stackStanzas, readingWidth, scaleValue } = current;
  return { ...metadata, lang, nonEnglishDisplayMode, boxStyle, stackStanzas, readingWidth, scaleValue };
};

const useHistoryStep = (direction: "undo" | "redo") => {
  const {
    ctxStudyId,
    ctxStudyMetadata,
    ctxSetStudyMetadata,
    ctxHistory,
    ctxPointer,
    ctxSetPointer,
    ctxSetWordsColorMap,
    ctxSetActiveHighlightId,
    ctxHighlightCacheRef,
    ctxSetLetterColors,
    ctxStudyNotes,
    ctxSetStudyNotes,
    ctxPracticeMode,
    ctxActiveLayerId,
  } = useContext(FormatContext);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }, []);

  const enabled = direction === "undo" ? ctxPointer !== 0 : ctxPointer !== ctxHistory.length - 1;

  const step = () => {
    if (!enabled) return;
    const newPointer = direction === "undo" ? ctxPointer - 1 : ctxPointer + 1;
    const entry = ctxHistory[newPointer];
    if (!entry) return;
    // The step being undone is the current entry; the step being redone is the next one.
    const changed = direction === "undo" ? ctxHistory[ctxPointer] : entry;
    const pick = <T,>(before: T | undefined, after: T | undefined) =>
      direction === "undo" ? before : after;

    ctxSetPointer(newPointer);
    const metadataClone = withDisplaySettingsOf(structuredClone(entry.metadata), ctxStudyMetadata);
    if (!metadataClone.words) {
      metadataClone.words = {};
    }
    ctxSetStudyMetadata(metadataClone);
    ctxSetWordsColorMap(cloneWordsColorMap(entry.wordsColorMap));
    ctxHighlightCacheRef.current = cloneHighlightCache(entry.highlightCache);
    Object.entries(entry.activeHighlightIds).forEach(([source, id]) =>
      ctxSetActiveHighlightId(source as ColorSource, id),
    );
    updateMetadataInDb(ctxStudyId, metadataClone);

    if (changed?.letterColorsBefore && changed.letterColors
      && !sameLetterColors(changed.letterColorsBefore, changed.letterColors)) {
      ctxSetLetterColors(pick(changed.letterColorsBefore, changed.letterColors)!);
    }

    if (changed?.headingsBefore !== undefined && changed.headings !== undefined
      && changed.headingsBefore !== changed.headings) {
      const notes = withHeadings(ctxStudyNotes, pick(changed.headingsBefore, changed.headings)!);
      if (notes !== ctxStudyNotes) {
        ctxSetStudyNotes(notes);
        saveStudyNotes(ctxStudyId, notes, ctxPracticeMode || isPracticeMode());
      }
    }

    const layerId = entry.metadata.activeLayerId ?? 0;
    if (layerId !== (ctxActiveLayerId ?? 0)) {
      const name = entry.metadata.layerDefs?.find((layer) => layer.id === layerId)?.name ?? "another layer";
      setNotice(`${direction === "undo" ? "Undo" : "Redo"} switched you to ${name}`);
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      noticeTimer.current = setTimeout(() => setNotice(null), 3500);
    }
  };

  return { enabled, step, notice };
};

const HistoryNotice = ({ notice }: { notice: string | null }) =>
  notice ? (
    <span
      role="status"
      className="pointer-events-none fixed bottom-6 left-1/2 z-[1000] -translate-x-1/2 whitespace-nowrap rounded-lg bg-black/85 px-4 py-2 text-sm text-white shadow-lg"
    >
      {notice}
    </span>
  ) : null;

export const UndoBtn = () => {
  const { enabled, step, notice } = useHistoryStep("undo");
  return (
    <>
      <ToolbarButton label="Undo" availability={undoAvailability(enabled)} onClick={step}>
        <LuUndo2 fontSize="1.5em" />
      </ToolbarButton>
      <HistoryNotice notice={notice} />
    </>
  );
};

export const RedoBtn = () => {
  const { enabled, step, notice } = useHistoryStep("redo");
  return (
    <>
      <ToolbarButton label="Redo" availability={redoAvailability(enabled)} onClick={step}>
        <LuRedo2 fontSize="1.5em" />
      </ToolbarButton>
      <HistoryNotice notice={notice} />
    </>
  );
};

/** Cmd/Ctrl+Z to undo, Cmd/Ctrl+Shift+Z or Ctrl+Y to redo (lib/historyShortcuts). */
export const HistoryShortcuts = () => {
  const undo = useHistoryStep("undo");
  const redo = useHistoryStep("redo");
  const latest = useRef({ undo, redo });
  latest.current = { undo, redo };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const step = historyShortcut(event);
      if (!step) return;
      // The browser's own undo would do nothing useful on the page.
      event.preventDefault();
      latest.current[step].step();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <HistoryNotice notice={undo.notice} />
      <HistoryNotice notice={redo.notice} />
    </>
  );
};

// No tick when the selection has no colour (or mixed colours): the absence of
// a tick says it. Give the picker a colour that isn't one of its swatches.
const NO_TICK_PICKER_COLOR = "#FFFFFE";

export const ColorActionBtn: React.FC<ColorPickerProps> = ({
  colorAction,
  setSelectedColor,
  setColorAction
}) => {
  const { ctxStudyId, ctxStudyMetadata, ctxColorAction, ctxColorFill, ctxBorderColor, ctxTextColor,
    ctxNumSelectedWords, ctxSelectedWords, ctxNumSelectedStrophes, ctxSelectedStrophes, ctxNumSelectedLayers, ctxAddToHistory,
    ctxWordsColorMap, ctxSetWordsColorMap, ctxHighlightCacheRef, ctxSetActiveHighlightId, ctxActiveHighlightIds,
    ctxAccentBorderWordIds
  } = useContext(FormatContext);

  const [buttonEnabled, setButtonEnabled] = useState(false);
  const [displayColor, setDisplayColor] = useState("");
  const swatchesRef = useRef<HTMLDivElement>(null);

  // react-color titles each swatch with its raw value, so the "no color" swatch
  // would show "transparent" on hover. Mark it (for the "no color" icon style in
  // globals.css) and give it a readable tooltip instead.
  useEffect(() => {
    swatchesRef.current
      ?.querySelectorAll<HTMLElement>(`[title="${CLEAR_SWATCH}"]`)
      .forEach((swatch) => {
        swatch.dataset.noColor = "true";
        swatch.title = "No color";
      });
  });

  const refreshDisplayColor = useCallback(() => {
    // ctx values are already indicator values: a colour, CLEAR_SWATCH ("No
    // color") or MIXED_COLOR. No colour is never shown as white or grey.
    (colorAction === ColorActionType.colorFill) && setDisplayColor(ctxColorFill);
    (colorAction === ColorActionType.borderColor) && setDisplayColor(ctxBorderColor);
    (colorAction === ColorActionType.textColor) && setDisplayColor(ctxTextColor);
  }, [colorAction, ctxColorFill, ctxBorderColor, ctxTextColor]);
  
  useEffect(() => {
    const hasSelectedItems = (ctxNumSelectedWords > 0 || ctxNumSelectedLayers > 0 || (ctxNumSelectedStrophes > 0 && colorAction != ColorActionType.textColor));
    setButtonEnabled(hasSelectedItems);

    // make sure the colour picker turns off completely when user de-selects everything
    if (!hasSelectedItems) {
      setColorAction(ColorActionType.none);
      setSelectedColor("");
    }
    else {
      refreshDisplayColor();
    }
  }, [ctxNumSelectedWords, ctxNumSelectedStrophes, ctxNumSelectedLayers, refreshDisplayColor, setColorAction, setSelectedColor, colorAction])

  useEffect(() => {
    if (ctxColorAction === ColorActionType.resetColor || ctxColorAction === ColorActionType.resetAllColor) {
      refreshDisplayColor();
      setColorAction(ColorActionType.none);
    }
  }, [ctxColorAction, refreshDisplayColor])

  const handleClick = () => {
    setColorAction(ColorActionType.none);
    if (buttonEnabled) {
      setColorAction((ctxColorAction != colorAction) ? colorAction : ColorActionType.none);
      setSelectedColor("");
    }
  }

  // Every colour pick is its own undo step, saved straight away.
  const commitColorChange = (wordsColorMap?: Map<number, ColorData>) => {
    ctxAddToHistory(ctxStudyMetadata, wordsColorMap ? { wordsColorMap } : undefined);
    updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
  };

  const handleColorPickerChange = (color: any) => {
    //console.log("Changing " + colorActionType + " color to " + color.hex);
    // The checkerboard swatch clears this one colour instead of setting it.
    const isClear = color.hex === CLEAR_SWATCH;
    const colorProp: keyof ColorData | null =
      colorAction === ColorActionType.colorFill ? "fill"
      : colorAction === ColorActionType.borderColor ? "border"
      : colorAction === ColorActionType.textColor ? "text"
      : null;
    setColorAction(colorAction);
    setSelectedColor(color.hex);
    setDisplayColor(isClear ? CLEAR_SWATCH : color.hex.toUpperCase());

    if (isClear) {
      if (!colorProp) return;
      let cleared = false;
      const clearWord = (wordId: number) => {
        const wordColor = ctxStudyMetadata.words[wordId]?.color;
        if (wordColor && wordColor[colorProp] !== undefined) {
          delete wordColor[colorProp];
          cleared = true;
        }
      };
      ctxSelectedWords.forEach((word) => clearWord(word.wordId));
      // Clearing a fill also clears the mirrored accent border (see below).
      const selectedIds = new Set(ctxSelectedWords.map((word) => word.wordId));
      const accentIds = colorAction === ColorActionType.colorFill ? (ctxAccentBorderWordIds ?? []) : [];
      accentIds.forEach((wordId) => {
        if (selectedIds.has(wordId)) return;
        const wordColor = ctxStudyMetadata.words[wordId]?.color;
        if (wordColor?.border !== undefined) {
          delete wordColor.border;
          cleared = true;
        }
      });

      if (colorProp !== "text") {
        ctxSelectedStrophes.forEach((strophe) => {
          const firstWordId = strophe.lines.at(0)?.words.at(0)?.wordId || 0;
          const stropheColor = ctxStudyMetadata.words[firstWordId]?.stropheMd?.color;
          if (stropheColor && stropheColor[colorProp] !== undefined) {
            delete stropheColor[colorProp];
            cleared = true;
          }
          if (strophe.metadata?.color && strophe.metadata.color[colorProp] !== undefined) {
            delete strophe.metadata.color[colorProp];
          }
        });
      }

      if (cleared) {
        const nextColorMap = new Map(ctxWordsColorMap);
        [...selectedIds, ...accentIds].forEach((wordId) => {
          const { source: _src, ...normalized } = ctxStudyMetadata.words[wordId]?.color || {};
          if (Object.keys(normalized).length > 0) {
            nextColorMap.set(wordId, { ...normalized });
          } else {
            nextColorMap.delete(wordId);
          }
        });
        ctxSetWordsColorMap(nextColorMap);
        commitColorChange(nextColorMap);
      }
      return;
    }
    let colorObj : ColorData = {};
    switch (colorAction) {
      case (ColorActionType.colorFill): { colorObj = { fill: color.hex }; break; }
      case (ColorActionType.borderColor): { colorObj = { border: color.hex }; break; }
      case (ColorActionType.textColor): { colorObj = { text: color.hex }; break; }
    }

    let isChanged = false;

    ctxSelectedWords.forEach((word) => {
      const wordId = word.wordId;
      let wordMetadata = ctxStudyMetadata.words[wordId];

      // If the word has a Smart Highlight (source is present), we should try to find the original color
      // to avoid baking in the highlight traits (like Black Border).
      const currentMapColor = ctxWordsColorMap.get(wordId);
      if (currentMapColor?.source) {
        const source = currentMapColor.source;
        const activeId = ctxActiveHighlightIds[source];
        if (activeId) {
          const cacheKey = `${source}::${activeId}`;
          const cachedMap = ctxHighlightCacheRef.current.get(cacheKey);
          
          // If the cache exists, it means we have original colors stored.
          // We do NOT revert to the cached original here, because we want the manual change
          // to apply on top of the active highlight (e.g. changing fill while keeping highlight border).
          // We also do NOT update the cache, because "Clear Highlight" should revert everything
          // including these manual changes.
          
          // Ensure metadata exists so we can update it below
          if (!wordMetadata) {
             ctxStudyMetadata.words[wordId] = { color: {} };
             wordMetadata = ctxStudyMetadata.words[wordId];
          }
        }
      }
    
      if (!wordMetadata) {
        isChanged = true;
        ctxStudyMetadata.words[wordId] = { color: { ...colorObj } };
        return;
      }
    
      if (!wordMetadata.color) {
        isChanged = (wordMetadata.color !== colorObj);
        wordMetadata.color = { ...colorObj };
        return;
      }
    
      const currentColor = wordMetadata.color;
    
      switch (colorAction) {
        case ColorActionType.colorFill:
          if (currentColor.fill !== color.hex) {
            isChanged = true;
            currentColor.fill = color.hex;
          }
          break;
        case ColorActionType.borderColor:
          if (currentColor.border !== color.hex) {
            isChanged = true;
            currentColor.border = color.hex;
          }
          break;
        case ColorActionType.textColor:
          if (currentColor.text !== color.hex) {
            isChanged = true;
            currentColor.text = color.hex;
          }
          break;
      }
    });

    // Structure "Accents in Poetry": when a background (fill) color is applied to
    // the selected ending words, mirror it as a BORDER onto the accent's portion
    // words (cross-word lead words) — the same fill/border split Smart Highlight
    // uses. Portion words are never part of the editable selection.
    const accentBorderIds =
      colorAction === ColorActionType.colorFill ? (ctxAccentBorderWordIds ?? []) : [];
    const selectedWordIdSet = new Set(ctxSelectedWords.map((word) => word.wordId));
    accentBorderIds.forEach((wordId) => {
      if (selectedWordIdSet.has(wordId)) {
        return; // a word that is itself selected keeps its fill
      }
      const wordMetadata = ctxStudyMetadata.words[wordId];
      if (!wordMetadata) {
        ctxStudyMetadata.words[wordId] = { color: { border: color.hex } };
        isChanged = true;
        return;
      }
      wordMetadata.color ??= {};
      if (wordMetadata.color.border !== color.hex) {
        wordMetadata.color.border = color.hex;
        isChanged = true;
      }
    });

    // Every selected strophe, so the undo step and the save hold all of them
    // (each StropheBlock then just redraws). Strophes have a fill and a border.
    const stropheProp = colorAction === ColorActionType.colorFill ? "fill"
      : colorAction === ColorActionType.borderColor ? "border" : null;
    if (stropheProp) {
      ctxSelectedStrophes.forEach((strophe) => {
        const firstWordId = strophe.lines.at(0)?.words.at(0)?.wordId;
        if (firstWordId === undefined) return;
        const wordMetadata = ctxStudyMetadata.words[firstWordId] ?? (ctxStudyMetadata.words[firstWordId] = {});
        wordMetadata.stropheMd ??= {};
        wordMetadata.stropheMd.color ??= {};
        if (wordMetadata.stropheMd.color[stropheProp] !== color.hex) {
          wordMetadata.stropheMd.color[stropheProp] = color.hex;
          isChanged = true;
        }
      });
    }

    let committedColorMap: Map<number, ColorData> | undefined;
    if (isChanged || ctxSelectedWords.length > 0) {
      const nextColorMap = new Map(ctxWordsColorMap);
      let mapChanged = false;

      // Update the visual map to reflect the changes we just made to the metadata
      if (ctxSelectedWords.length > 0) {
        ctxSelectedWords.forEach((word) => {
          const wordMd = ctxStudyMetadata.words[word.wordId];
          const palette = wordMd?.color;
          const { source: _src, ...normalized } = palette || {};
          const hasColor = Object.keys(normalized).length > 0;
          const desired = hasColor ? { ...normalized } : undefined;

          // Always update the map to ensure manual override takes precedence over highlights
          if (desired) {
            nextColorMap.set(word.wordId, { ...desired });
            mapChanged = true;
          } else {
            if (nextColorMap.has(word.wordId)) {
              nextColorMap.delete(word.wordId);
              mapChanged = true;
            }
          }
        });
      }

      // Mirror the accent portion (border) words into the color map too.
      accentBorderIds.forEach((wordId) => {
        if (selectedWordIdSet.has(wordId)) {
          return;
        }
        const wordMd = ctxStudyMetadata.words[wordId];
        const { source: _src, ...normalized } = wordMd?.color || {};
        if (Object.keys(normalized).length > 0) {
          nextColorMap.set(wordId, { ...normalized });
          mapChanged = true;
        }
      });

      if (mapChanged) {
        ctxSetWordsColorMap(nextColorMap);
        committedColorMap = nextColorMap;
      }
    }

    if (isChanged) {
      commitColorChange(committedColorMap);
    }
  } 

  const availability = colorAvailability(colorAction, {
    words: ctxNumSelectedWords,
    strophes: ctxNumSelectedStrophes,
    layers: ctxNumSelectedLayers,
  });
  const pickerOpen = ctxColorAction === colorAction && buttonEnabled;
  const [label, tourKey] =
    colorAction === ColorActionType.colorFill ? ["Fill color", "fill-color"]
    : colorAction === ColorActionType.borderColor ? ["Border color", "border-color"]
    : ["Font color", "font-color"];

  // Pressing the mouse anywhere off the open palette closes it. Clearing the
  // selection closes it too, but not every click off does that (another word,
  // the side panel or the header can leave the selection as it is).
  useEffect(() => {
    if (!pickerOpen) return;
    const closeOnOutsidePress = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      // This button (which toggles the palette itself) and the palette inside
      // it, or the tutorial's bubble, which isn't the page.
      if (target.closest(`[data-tour="${tourKey}"], [data-tour-ui]`)) return;
      setColorAction(ColorActionType.none);
      setSelectedColor("");
    };
    document.addEventListener("mousedown", closeOnOutsidePress, true);
    return () => document.removeEventListener("mousedown", closeOnOutsidePress, true);
  }, [pickerOpen, tourKey, setColorAction, setSelectedColor]);

  return (
    <ToolbarButton
      label={label}
      availability={availability}
      pressed={pickerOpen}
      onClick={handleClick}
      dataTour={tourKey}
      tooltip={!pickerOpen}
      extra={
        pickerOpen && (
          <div className="relative z-10">
            <div className="absolute top-6 -left-6 selaSwatches" ref={swatchesRef} data-tour="color-picker">
              <SwatchesPicker
                width={580}
                height={210}
                color={displayColor === MIXED_COLOR || displayColor === CLEAR_SWATCH ? NO_TICK_PICKER_COLOR : displayColor}
                colors={FALLBACK_SWATCH_GROUPS}
                onChange={handleColorPickerChange}
              />
             </div>
          </div>
        )
      }
    >
      {colorAction === ColorActionType.colorFill && <LuPaintBucket className="ClickBlock" fontSize="1.5em" />}
      {colorAction === ColorActionType.borderColor && <BorderColorIcon className="ClickBlock" size="1.5em" />}
      {colorAction === ColorActionType.textColor && <FontColorIcon className="ClickBlock" size="1.5em" />}
      <div
        className="ClickBlock"
        style={{
          width: "100%",
          height: "0.25rem",
          background: `${buttonEnabled ? displayColor : '#FFFFFF'}`,
          marginTop: "0.05rem",
          // It takes no room, so the icon above lines up with the other toolbar icons.
          marginBottom: "-0.3rem",
        }}
      />
    </ToolbarButton>
  );
};


export const EditWordBtn = () => {
  const {
    ctxSelectedWords,
    ctxNumSelectedWords,
    ctxIsHebrew,
    ctxInViewMode,
    ctxEditingWordId,
    ctxSetEditingWordId,
  } = useContext(FormatContext);

  const singleWordSelected = ctxNumSelectedWords === 1 && ctxSelectedWords.length === 1;
  const selectedWordId = singleWordSelected ? ctxSelectedWords[0]?.wordId : undefined;
  const hasSelectedWord = typeof selectedWordId === "number";
  const buttonEnabled = hasSelectedWord && !ctxIsHebrew && !ctxInViewMode;
  const isEditing = buttonEnabled && selectedWordId === ctxEditingWordId;

  const handleClick = () => {
    if (!buttonEnabled || selectedWordId === undefined) {
      return;
    }
    ctxSetEditingWordId(isEditing ? null : selectedWordId);
  };

  return (
    <ToolbarButton
      label="Edit English gloss"
     
      availability={editGlossAvailability({ selectedCount: ctxSelectedWords.length, isHebrew: ctxIsHebrew, inViewMode: ctxInViewMode })}
      pressed={isEditing}
      onClick={handleClick}
      dataTour="edit-gloss"
    >
      <EditGlossIcon className="ClickBlock" size="1.5em" />
    </ToolbarButton>
  );
};

export const ClearFormatBtn = ({ setColorAction }: { setColorAction: (arg: number) => void }) => {

  const { ctxStudyId, ctxStudyMetadata, ctxAddToHistory,
    ctxNumSelectedWords, ctxSelectedWords, 
    ctxNumSelectedStrophes, ctxSelectedStrophes,
    ctxSetColorFill, ctxSetBorderColor, ctxSetTextColor,
    ctxSetWordsColorMap, ctxWordsColorMap, ctxHighlightCacheRef,
    ctxActiveHighlightIds, ctxSetActiveHighlightId,
    ctxLetterColors, ctxSetLetterColors,
  } = useContext(FormatContext);

  const [buttonEnabled, setButtonEnabled] = useState(false);

  useEffect(() => {
    const hasSelectedItems = (ctxNumSelectedWords > 0 || ctxNumSelectedStrophes > 0);
    setButtonEnabled(hasSelectedItems);

    // make sure the colour picker turns off completely when user de-selects everything
    if (!hasSelectedItems) {
      setColorAction(ColorActionType.none);
    }
  }, [ctxNumSelectedWords, ctxNumSelectedStrophes, setColorAction])

  const handleClick = () => {
    if (buttonEnabled) {
      setColorAction(ColorActionType.resetColor);
      // After clearing, the selection has no colour: tick "No color".
      ctxSetColorFill(CLEAR_SWATCH);
      ctxSetBorderColor(CLEAR_SWATCH);
      ctxSetTextColor(CLEAR_SWATCH);

      // Letter colours (Sounds, Letters, PGN Hebrew Affixes) come off the
      // selected words and every word of the selected strophes.
      const nextLetterColors = hasLetterColors(ctxLetterColors)
        ? withLetterColorsCleared(ctxLetterColors, [
            ...ctxSelectedWords.map((word) => word.wordId),
            ...ctxSelectedStrophes.flatMap((strophe) =>
              strophe.lines.flatMap((line) => line.words.map((word) => word.wordId)),
            ),
          ])
        : ctxLetterColors;
      const lettersChanged = !sameLetterColors(ctxLetterColors, nextLetterColors);

      // Anything stored counts as a colour, whatever its value (white, grey...).
      let isChanged = lettersChanged;
      ctxSelectedWords.forEach((word) => {
        const wordMetadata = ctxStudyMetadata.words[word.wordId];
        if (wordMetadata?.color) {
          delete wordMetadata.color;
          isChanged = true;
        }
        if (ctxWordsColorMap.has(word.wordId)) {
          isChanged = true;
        }
      });
      ctxSelectedStrophes.forEach((strophe) => {
        const firstWordId = strophe.lines.at(0)?.words.at(0)?.wordId || 0;
        const stropheMd = ctxStudyMetadata.words[firstWordId]?.stropheMd;
        if (stropheMd?.color && Object.keys(stropheMd.color).length > 0) {
          isChanged = true;
        }
        if (stropheMd?.color) {
          delete stropheMd.color;
        }
        if (strophe.metadata?.color) {
          delete strophe.metadata.color;
        }
      });
      if (isChanged) {
        const nextColorMap = new Map(ctxWordsColorMap);
        ctxSelectedWords.forEach((word) => nextColorMap.delete(word.wordId));

        ctxAddToHistory(ctxStudyMetadata, {
          wordsColorMap: nextColorMap,
          activeHighlightIds: ctxActiveHighlightIds,
          highlightCache: ctxHighlightCacheRef.current,
          letterColors: nextLetterColors,
        });
        ctxSetWordsColorMap(nextColorMap);
        if (lettersChanged) {
          ctxSetLetterColors(nextLetterColors);
        }
        updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
      }

      // keep active highlights intact; we only cleared selected words
    }
  }

  return (
    <ToolbarButton
      label="Clear color"
     
      availability={clearFormatAvailability({ words: ctxNumSelectedWords, strophes: ctxNumSelectedStrophes })}
      onClick={handleClick}
    >
      <LuEraser className="ClickBlock" fontSize="1.5em" />
    </ToolbarButton>
  );
};

export const ClearAllFormatBtn = ({ setColorAction }: { setColorAction: (arg: number) => void }) => {

  const { ctxStudyId, ctxStudyMetadata,
    ctxSetColorFill, ctxSetBorderColor, ctxSetTextColor,
    ctxAddToHistory, ctxSetWordsColorMap,
    ctxSetActiveHighlightId, ctxHighlightCacheRef, ctxActiveHighlightIds,
    ctxWordsColorMap, ctxSetStudyMetadata,
    ctxSetSelectedSoundChipIds, ctxSetSelectedLetterChipIds, ctxSetSelectedPgnAffixCodes,
    ctxLetterColors, ctxSetLetterColors,
  } = useContext(FormatContext);

  // Letter-level colours (Sounds, Hebrew Letters Distribution, PGN Hebrew
  // Affixes) are view state, not study metadata, so they are checked here.
  const lettersColored = hasLetterColors(ctxLetterColors);

  // Derived on every render rather than in an effect: strophe colours are
  // written into the metadata in place, so an effect keyed on the metadata
  // object never re-ran and the button stayed disabled for strophe-only colours.
  const buttonEnabled = hasAnyColorFormatting(ctxStudyMetadata, ctxWordsColorMap) || lettersColored;

  const handleClick = () => {
    setColorAction(ColorActionType.resetAllColor);
    ctxSetSelectedSoundChipIds([]);
    ctxSetSelectedLetterChipIds([]);
    ctxSetSelectedPgnAffixCodes([]);
    const lettersChanged = !sameLetterColors(ctxLetterColors, LETTER_COLORS_OFF);
    if (lettersChanged) {
      ctxSetLetterColors(LETTER_COLORS_OFF);
    }
    ctxSetColorFill(CLEAR_SWATCH);
    ctxSetBorderColor(CLEAR_SWATCH);
    ctxSetTextColor(CLEAR_SWATCH);

    const metadataClone = structuredClone(ctxStudyMetadata);
    const colorMapClone = new Map<number, ColorData>(ctxWordsColorMap);
    const cleared = clearAllFormattingState(metadataClone, colorMapClone);

    if (!cleared && !lettersChanged) {
      return;
    }

    ctxSetWordsColorMap(colorMapClone);
    ctxHighlightCacheRef.current.clear();
    Object.keys(ctxActiveHighlightIds).forEach((highlightSource) =>
      ctxSetActiveHighlightId(highlightSource as ColorSource, null),
    );
    ctxSetStudyMetadata(metadataClone);
    const clearedActiveHighlights: Record<ColorSource, string | null> = {
      ...ctxActiveHighlightIds,
    };
    Object.keys(clearedActiveHighlights).forEach(
      (highlightSource) => (clearedActiveHighlights[highlightSource as ColorSource] = null),
    );
    ctxAddToHistory(metadataClone, {
      wordsColorMap: colorMapClone,
      activeHighlightIds: clearedActiveHighlights,
      highlightCache: ctxHighlightCacheRef.current,
      letterColors: LETTER_COLORS_OFF,
    });
    updateMetadataInDb(ctxStudyId, metadataClone);
  }

  return (
    <ToolbarButton label="Clear workspace color" availability={clearAllAvailability(buttonEnabled)} onClick={handleClick}>
      <ClearWorkspaceColorIcon className="ClickBlock" />
    </ToolbarButton>
  );
};

export const UniformWidthBtn = ({ setBoxStyle }: {
  setBoxStyle: (arg: BoxDisplayConfig) => void,
}) => {
  const { ctxBoxDisplayConfig, ctxInViewMode, ctxStudyId, ctxStudyMetadata, ctxSetStudyMetadata, ctxAddToHistory } = useContext(FormatContext);

  const handleClick = () => {
    // Turning uniform boxes on goes straight to uniform boxes, even from no boxes;
    // turning it off falls back to regular boxes.
    const newStyle = ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes
      ? BoxDisplayStyle.box
      : BoxDisplayStyle.uniformBoxes;
    
    const newConfig = { style: newStyle };
    ctxStudyMetadata.boxStyle = newConfig;
    setBoxStyle(newConfig);
    ctxSetStudyMetadata(ctxStudyMetadata);
    if (!ctxInViewMode) {
      //ctxAddToHistory(ctxStudyMetadata);
      updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
    }
  }
  
  const on = ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes;
  return (
    <ToolbarButton label={on ? "Disable uniform boxes" : "Enable uniform boxes"} pressed={on} onClick={handleClick} dataTour="uniform-width">
      <UniformWidthIcon size="1.5em" />
    </ToolbarButton>
  );
};

export const BoxlessBtn = ({ setBoxStyle }: {
  setBoxStyle: (arg: BoxDisplayConfig) => void,
}) => {
  const { ctxBoxDisplayConfig, ctxInViewMode, ctxStudyId, ctxStudyMetadata, ctxSetStudyMetadata } = useContext(FormatContext);

  const handleClick = () => {
    let newStyle: BoxDisplayStyle;
    if (ctxBoxDisplayConfig.style === BoxDisplayStyle.noBox) {
      newStyle = BoxDisplayStyle.box;
    } else {
      newStyle = BoxDisplayStyle.noBox;
    }
    
    const newConfig = { style: newStyle };
    ctxStudyMetadata.boxStyle = newConfig;
    setBoxStyle(newConfig);
    ctxSetStudyMetadata(ctxStudyMetadata);
    if (!ctxInViewMode) {
      updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
    }
  }
  
  const on = ctxBoxDisplayConfig.style !== BoxDisplayStyle.noBox;
  return (
    <ToolbarButton label={on ? "Disable boxes" : "Enable boxes"} pressed={on} onClick={handleClick} dataTour="boxes">
      <WordBoxesIcon size="1.5em" />
    </ToolbarButton>
  );
};

export const IndentBtn = ({ leftIndent }: { leftIndent: boolean }) => {

  const { ctxStudyId, ctxLanguageMode, ctxStudyMetadata, ctxBoxDisplayConfig, ctxIndentNum, ctxSetIndentNum, 
    ctxSelectedWords, ctxNumSelectedWords, ctxAddToHistory } = useContext(FormatContext);
  const [buttonEnabled, setButtonEnabled] = useState(ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes && (ctxNumSelectedWords === 1));

  useEffect(() => {
    let indentNum : number = 0;
    if (ctxSelectedWords.length === 1) {
      const wordMetadata = ctxStudyMetadata.words[ctxSelectedWords[0].wordId];
      indentNum = (wordMetadata) ? (wordMetadata?.indent || 0) : 0;
      ctxSetIndentNum(indentNum);
    }
    let validIndent = (!leftIndent) ? ctxIndentNum > 0 : ctxIndentNum < 3;
    // Enable indent buttons when uniformBoxes style is enabled
    setButtonEnabled(ctxBoxDisplayConfig.style === BoxDisplayStyle.uniformBoxes && (ctxNumSelectedWords === 1) && validIndent);
  }, [ctxBoxDisplayConfig.style, ctxNumSelectedWords, ctxSelectedWords, ctxStudyMetadata, ctxIndentNum, ctxLanguageMode, ctxSetIndentNum, leftIndent]);

  const handleClick = () => {
    if (ctxBoxDisplayConfig.style !== BoxDisplayStyle.uniformBoxes || ctxSelectedWords.length === 0)
      return;
    
    const selectedWordId = ctxSelectedWords[0].wordId;
    const wordMetadata = ctxStudyMetadata.words[selectedWordId];
    let indentNum : number = (wordMetadata) ? (wordMetadata?.indent || 0) : 0;
    if (!leftIndent) {
      if (indentNum > 0) {
        ctxStudyMetadata.words[selectedWordId] = {
          ...ctxStudyMetadata.words[selectedWordId],
          indent: --indentNum,
        };
        (indentNum == 0) && (delete ctxStudyMetadata.words[selectedWordId].indent);
        ctxSetIndentNum(indentNum);
        ctxAddToHistory(ctxStudyMetadata);
        updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
        setButtonEnabled(indentNum > 0);
      }
    }
    else {
      if (indentNum < 3) {
        ctxStudyMetadata.words[selectedWordId] = {
          ...ctxStudyMetadata.words[selectedWordId],
          indent: ++indentNum,
        };
        ctxSetIndentNum(indentNum);
        ctxAddToHistory(ctxStudyMetadata);
        updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
        setButtonEnabled(indentNum < 3);
      }
    }
  }
  const availability = indentAvailability(
    leftIndent,
    { boxStyle: ctxBoxDisplayConfig.style, selectedCount: ctxNumSelectedWords, indent: ctxIndentNum },
  );
  return (
    <ToolbarButton
      label={leftIndent ? "Add indent" : "Remove indent"}
      availability={buttonEnabled ? { enabled: true } : availability.enabled ? { enabled: false, reason: "Select exactly one word." } : availability}
      onClick={handleClick}
      dataTour={leftIndent ? "indent-add" : "indent-remove"}
      wrapperClassName="hbFontExemption"
    >
      <IndentIcon action={leftIndent ? "add" : "remove"} rtl={ctxLanguageMode == LanguageMode.Hebrew} size="1.5em" />
    </ToolbarButton>
  );
};

const STRUCTURE_ICON: Record<number, { level: StructureLevel; action: StructureAction }> = {
  [StructureUpdateType.newLine]: { level: "line", action: "new" },
  [StructureUpdateType.mergeWithPrevLine]: { level: "line", action: "prev" },
  [StructureUpdateType.mergeWithNextLine]: { level: "line", action: "next" },
  [StructureUpdateType.newStrophe]: { level: "strophe", action: "new" },
  [StructureUpdateType.mergeWithPrevStrophe]: { level: "strophe", action: "prev" },
  [StructureUpdateType.mergeWithNextStrophe]: { level: "strophe", action: "next" },
  [StructureUpdateType.newStanza]: { level: "stanza", action: "new" },
  [StructureUpdateType.mergeWithPrevStanza]: { level: "stanza", action: "prev" },
  [StructureUpdateType.mergeWithNextStanza]: { level: "stanza", action: "next" },
};

const STANZA_UPDATES = new Set([
  StructureUpdateType.newStanza,
  StructureUpdateType.mergeWithPrevStanza,
  StructureUpdateType.mergeWithNextStanza,
]);

export const StructureUpdateBtn = ({ updateType, toolTip }: { updateType: StructureUpdateType, toolTip: string }) => {

  const {
    ctxSelectedWords, ctxLanguageMode, ctxSetStructureUpdateType, ctxNumSelectedStrophes, ctxSelectedStrophes,
    ctxPassageProps, ctxSetSelectedStrophes, ctxSetNumSelectedStrophes,
  } = useContext(FormatContext);

  const selection = {
    selectedWords: ctxSelectedWords,
    selectedStrophes: ctxSelectedStrophes,
    numSelectedStrophes: ctxNumSelectedStrophes,
    passage: ctxPassageProps,
  };
  const availability = structureAvailability(updateType, selection);
  const icon = STRUCTURE_ICON[updateType];
  const isHebrew = (ctxLanguageMode == LanguageMode.Hebrew);

  const handleClick = () => {
    if (!availability.enabled) return;
    if (STANZA_UPDATES.has(updateType)) {
      // Selecting a word is enough: act on the strophe(s) that hold it.
      const targets = stanzaTargets(selection);
      if (targets.fromWords) {
        ctxSetSelectedStrophes(targets.strophes);
        ctxSetNumSelectedStrophes(targets.strophes.length);
      }
    }
    ctxSetStructureUpdateType(updateType);
  };

  return (
    <ToolbarButton
      label={toolTip}
      availability={availability}
      onClick={handleClick}
      dataTour={`structure-${StructureUpdateType[updateType]}`}
    >
      {icon && <StructureIcon level={icon.level} action={icon.action} rtl={isHebrew} size="1.5em" />}
    </ToolbarButton>
  );
};

export const CloneStudyBtn = ({
  setCloneStudyOpen,
}: {
  setCloneStudyOpen: (arg: boolean) => void;
}) => {

  return (
    <>
    <div>
      <button onClick={() => {
          setCloneStudyOpen(true);
        }}
        className="whitespace-nowrap rounded-lg bg-primary py-2 px-2 text-center text-sm text-white hover:bg-opacity-90 lg:px-6 xl:px-8">
          Copy to My Studies
      </button>
    </div>
    </>   
  );
};

/*
  How a single language lays out its stanzas: side by side (the default) or
  stacked. The icon shows the layout in use and turns when it is clicked.
  Parallel always stacks, so there it shows stacked and can't be used; the
  user's own choice is kept for when they go back to one language.
*/
export const StanzaLayoutBtn = () => {
  const { ctxStackStanzas, ctxSetStackStanzas, ctxLanguageMode, ctxPassageProps, ctxStudyId, ctxStudyMetadata, ctxInViewMode } = useContext(FormatContext);

  const isParallel = ctxLanguageMode === LanguageMode.Parallel;
  const availability = stanzaLayoutAvailability({ isParallel, stanzaCount: ctxPassageProps.stanzaProps.length });
  const isStacked = isParallel || ctxStackStanzas;

  const handleClick = () => {
    ctxStudyMetadata.stackStanzas = !ctxStackStanzas;
    ctxSetStackStanzas(!ctxStackStanzas);
    if (!ctxInViewMode) {
      updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
    }
  };

  const layout = isStacked ? "Stanzas stacked vertically" : "Stanzas stacked horizontally";
  const next = isStacked ? "click for horizontally" : "click for vertically";
  return (
    <ToolbarButton
      label={availability.enabled ? `${layout} (${next})` : layout}
      availability={availability}
      onClick={handleClick}
    >
      <StanzaLayoutIcon stacked={isStacked} />
    </ToolbarButton>
  );
};

/*
  How wide the passage is: compact (as wide as its lines of poetry, or a
  comfortable reading width for prose) or the full width of the screen. In between, the user drags the edge of a stanza (WidthHandle);
  from there the button goes to full width, and then to compact.
*/
export const TextWidthBtn = () => {
  const { ctxReadingWidth, ctxSetReadingWidth, ctxStudyId, ctxStudyMetadata, ctxInViewMode } = useContext(FormatContext);
  // Full or dragged, a click resets it.
  const isCompact = ctxReadingWidth === undefined;

  const handleClick = () => {
    const width = isCompact ? "full" : undefined;
    ctxStudyMetadata.readingWidth = width;
    ctxSetReadingWidth(width);
    if (!ctxInViewMode) {
      updateMetadataInDb(ctxStudyId, ctxStudyMetadata);
    }
  };

  const label = isCompact
    ? "Compact width (click for full width)"
    : ctxReadingWidth === "full"
      ? "Full width (click for compact)"
      : "Custom width (click to reset to compact)";
  return (
    <ToolbarButton
      label={label}
      onClick={handleClick}
    >
      <TextWidthIcon wide={!isCompact} />
    </ToolbarButton>
  );
};

export { ToolbarButton, ToolTip };
