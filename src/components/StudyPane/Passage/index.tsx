import React, { useEffect, useContext, useMemo, useCallback, useLayoutEffect, useRef } from 'react';

import { FormatContext } from '../index';
import { usePinnedButtons } from "./usePinnedButtons";
import { collapsedStanzas, READING_WIDTH, readingWidthVariables } from "./readingWidth";
import { useScreenWidth } from "./useScreenWidth";
import { PassageBlock } from './PassageBlock';
import { ParallelPassage, type ColumnSplit, type ProseSplit } from './ParallelPassage';
import { StropheAlignContext, createHeadingDraftStore } from './stropheAlign';

import { hebrewShare, type Line, type VerseWidths } from '@/lib/columnSplit';
import { StropheProps, StudyMetadata, WordProps } from '@/lib/data';
import { StropheHeading, StructureUpdateType, StudyNotes, LanguageMode, nonEnglishTextMode } from '@/lib/types';
import { RichDoc, mergeRichDocs } from '@/lib/richText';
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { eventBus } from "@/lib/eventBus";
import { headingsOf, saveStudyNotes } from "@/lib/stropheHeadings";
import { isPracticeMode } from "@/lib/practiceMode";
import { mergeData, extractIdenticalWordsFromPassage, wordsInSameGroups } from '@/lib/utils';
import { startsSourceLine } from '@/lib/verseLayout';
import { RowLockContext, createRowLock } from './VerseRow';
import { useState } from 'react';
import { useDragToSelect } from '@/hooks/useDragToSelect';
import { applyBlockMove, applyLineEdits, type Span, spanOfStrophe, strophesHolding } from '@/lib/structureGaps';
import { StructureDragLayer, type StructureDrop } from './StructureDragLayer';


// Line-break helpers shared by the structure-edit logic.
const hasLineBreakCandidate = (word: WordProps, metadata: WordProps["metadata"] | undefined) =>
  startsSourceLine(word) || Boolean(metadata?.lineBreak);

const hasActiveLineBreak = (word: WordProps, metadata: WordProps["metadata"] | undefined) =>
  Boolean(metadata?.lineBreak) || (!metadata?.ignoreNewLine && startsSourceLine(word));

// Each wrapping verse's word widths in both languages, the width there is for text,
// and how much of each column goes to the boxes' borders, padding and buttons.
// `width`: given when poetry sets the columns' widths, so that they don't tell how
// much room prose has; then `outside` is what of it is not room.
const measureVerses = (grid: HTMLElement, width?: number) => {
  // Zooming scales what getBoundingClientRect reports, but not offsetWidth.
  const zoom = grid.getBoundingClientRect().width / grid.offsetWidth || 1;
  const tracks = getComputedStyle(grid).gridTemplateColumns.split(" ").map(parseFloat);
  const room = { hebrew: 0, english: 0 };
  const frame = { hebrew: 0, english: 0 };
  const columns = { hebrew: tracks[0], english: tracks[tracks.length - 1] };
  const verses: VerseWidths[] = [];
  grid.querySelectorAll<HTMLElement>("[data-verse-row]").forEach((row) => {
    if (row.closest("[data-collapsed-words]") || !row.querySelector("[data-wraps]")) return;
    const lines = (language: "hebrew" | "english"): Line[] => {
      const cell = row.querySelector<HTMLElement>(`[data-language="${language}"]`);
      if (width && cell) frame[language] = columns[language] - cell.offsetWidth;
      return Array.from(row.querySelectorAll<HTMLElement>(`[data-language="${language}"] [data-strophe-line]`), (line) => {
        room[language] = line.offsetWidth;
        return {
          words: Array.from(line.querySelectorAll(":scope > :not([data-button-gap])"), (word) => word.getBoundingClientRect().width / zoom),
          firstRowGap: line.querySelector<HTMLElement>("[data-button-gap]")?.offsetWidth,
          indent: parseFloat(getComputedStyle(line).paddingInlineStart) || 0,
        };
      });
    };
    verses.push({ hebrew: lines("hebrew"), english: lines("english") });
  });
  if (width) {
    const outside = (parseFloat(getComputedStyle(grid).columnGap) || 0) + frame.hebrew + frame.english;
    return { verses, room: width - outside, outside, frame };
  }
  return {
    verses,
    room: room.hebrew + room.english,
    outside: 0,
    frame: { hebrew: tracks[0] - room.hebrew, english: tracks[tracks.length - 1] - room.english },
  };
};

const Passage = ({
  bibleData,
}: {
  bibleData: WordProps[];
}) => {

  const { ctxStudyId, ctxPassageProps, ctxSetPassageProps, ctxStudyMetadata,
    ctxSetStudyMetadata, ctxSelectedWords, ctxSetSelectedWords, ctxSetNumSelectedWords,
    ctxSelectedStrophes, ctxSetSelectedStrophes, ctxSetNumSelectedStrophes,
    ctxStructureUpdateType, ctxSetStructureUpdateType, ctxAddToHistory, 
    ctxStudyNotes, ctxSetStudyNotes, ctxSetNoteMerge, ctxLanguageMode, ctxWrapText,
    ctxNonEnglishDisplayMode, ctxActiveLayerId, ctxPracticeMode, ctxScaleValue, ctxStudyBook, ctxStackStanzas, ctxBoxDisplayConfig, ctxInTextCounterOn, ctxReadingWidth, ctxInViewMode,
  } = useContext(FormatContext);

  const nonEnglishDisplayMode = nonEnglishTextMode(ctxNonEnglishDisplayMode);

  const { isDragging, handleMouseDown, containerRef, getSelectionBoxStyle } = useDragToSelect(ctxPassageProps);

  const isParallel = ctxLanguageMode === LanguageMode.Parallel;

  usePinnedButtons(containerRef, !ctxWrapText);
  useScreenWidth(containerRef);

  const [headingDrafts] = useState(createHeadingDraftStore);
  const [rowLock] = useState(createRowLock);
  // Zoomed in beside a wide side panel, prose wraps no narrower than its longest words
  // need, and then runs off the screen, as poetry does. A phone has no room for that.
  const leastWidthClass = isParallel ? 'min-w-0 sm:min-w-[600px]' : 'min-w-0 sm:min-w-[360px]';
  // Clipped, so the hidden tooltips at the edges can't let it scroll sideways.
  // Side-by-side stanzas do scroll when they don't all fit.
  const fitsScreen = isParallel || ctxStackStanzas || ctxPassageProps.stanzaProps.length === 1;

  // Wrapped, the screen is split so that most verses take the same number of
  // rows in both languages (see hebrewShare). A word's own width doesn't depend
  // on its column's, so changing the split doesn't change what is measured.
  const [gridNode, setGridNode] = useState<HTMLDivElement | null>(null);
  const [split, setSplit] = useState<ColumnSplit>({ hebrew: 45, english: 55 });
  const [proseSplit, setProseSplit] = useState<ProseSplit>({ share: 0.45, frame: 100, poetry: { hebrew: 0, english: 0 } });
  useLayoutEffect(() => {
    if (!gridNode) return;
    // The passage fits the screen, unless poetry makes it wider.
    const screen = ctxWrapText ? gridNode : gridNode.closest<HTMLElement>("#selaPassage") ?? gridNode;
    let current = true;
    let measuredWidth = 0;
    const measure = () => {
      if (!current) return;
      measuredWidth = screen.offsetWidth;
      const width = ctxReadingWidth === "full" ? Infinity : ctxReadingWidth ?? READING_WIDTH;
      const { verses, room, outside, frame } = measureVerses(gridNode, ctxWrapText ? undefined : Math.min(width, measuredWidth - 16));
      // With everything collapsed there is nothing to measure: keep the split.
      if (verses.length === 0) return;
      const share = hebrewShare(verses, room);
      if (!ctxWrapText) {
        // Measured with prose as narrow as it goes, before anything is drawn.
        const prose = ["--prose-hebrew", "--prose-english"].map((name) => [name, gridNode.style.getPropertyValue(name)]);
        const passage = gridNode.closest<HTMLElement>("#selaPassage");
        const stanzaMin = passage?.style.getPropertyValue("--stanza-min") ?? "";
        prose.forEach(([name]) => gridNode.style.setProperty(name, "0px"));
        passage?.style.setProperty("--stanza-min", "0px");
        const column = (language: string) => Math.max(0, ...Array.from(
          gridNode.querySelectorAll<HTMLElement>(`[data-language="${language}"] [data-strophe-line]:not([data-wraps])`), (line) => line.offsetWidth));
        const poetry = { hebrew: column("hebrew"), english: column("english") };
        prose.forEach(([name, value]) => gridNode.style.setProperty(name, value));
        passage?.style.setProperty("--stanza-min", stanzaMin);
        setProseSplit({ share, frame: outside, poetry });
        return;
      }
      setSplit({
        hebrew: Math.round(frame.hebrew + room * share),
        english: Math.round(frame.english + room * (1 - share)),
      });
    };
    measure();
    // Fonts that arrive later change the widths.
    document.fonts?.ready.then(measure);
    // The window, the side panel or the zoom can change the room there is. The
    // split waits until that stops, so it doesn't waver while the panel is
    // dragged. Small changes are ignored: a scrollbar coming or going must not
    // move it.
    if (typeof ResizeObserver === "undefined") return () => { current = false; };
    let settled: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      clearTimeout(settled);
      settled = setTimeout(() => {
        if (Math.abs(screen.offsetWidth - measuredWidth) > 24) measure();
      }, 150);
    });
    observer.observe(screen);
    return () => {
      current = false;
      clearTimeout(settled);
      observer.disconnect();
    };
  }, [ctxWrapText, gridNode, ctxPassageProps, ctxBoxDisplayConfig, ctxInTextCounterOn, nonEnglishDisplayMode, ctxReadingWidth]);

  // Per-strophe measured heading height, reported by the language StropheBlock and
  // consumed by the counts beside it so it reserves matching vertical space instead
  // of a single placeholder line (a long heading can wrap to several lines).
  const [headingHeights, setHeadingHeights] = useState<Record<number, number>>({});
  const reportHeadingHeight = useCallback((stropheId: number, height: number) => {
    setHeadingHeights((prev) => {
      const cur = prev[stropheId];
      if (cur !== undefined && Math.abs(cur - height) < 0.5) return prev;
      return { ...prev, [stropheId]: height };
    });
  }, []);
  const alignContextValue = useMemo(
    () => ({ headingHeights, reportHeadingHeight, headingDrafts }),
    [headingHeights, reportHeadingHeight, headingDrafts]
  );

  // Build a map from wordId to stanza index for heading merging
  const getWordToStanzaMap = useMemo(() => {
    const map = new Map<number, number>();
    ctxPassageProps.stanzaProps.forEach((stanza, stanzaIdx) => {
      stanza.strophes.forEach((strophe) => {
        strophe.lines.forEach((line) => {
          line.words.forEach((word) => {
            map.set(word.wordId, stanzaIdx);
          });
        });
      });
    });
    return map;
  }, [ctxPassageProps]);

  /** The strophes selected by the last drag, and the words that were dragged. */
  const draggedStrophes = useRef<{ selection: StropheProps[]; span: Span }>(undefined);

  /*
    Save a new structure (from a toolbar structure button or a drag, see
    StructureDragLayer): keep the passage's first stanza, record the change
    for undo, lay the passage out again, move strophe headings to the strophes
    they now belong to, save, and clear the selection. `stropheStarts`: strophes that now start at
    another word, which their headings follow. `keepSelected`: text that was
    dragged, which stays selected where it lands.
  */
  const commitStructure = (newMetadata: StudyMetadata, stropheStarts?: Map<number, number>, keepSelected?: Span) => {
    const firstWordIdInPassage = bibleData[0]?.wordId;
    if (firstWordIdInPassage !== undefined) {
      const preservedStanzaMd =
        newMetadata.words[firstWordIdInPassage]?.stanzaMd ??
        ctxStudyMetadata.words[firstWordIdInPassage]?.stanzaMd;
      newMetadata.words[firstWordIdInPassage] = {
        ...(newMetadata.words[firstWordIdInPassage] || {}),
        stanzaDiv: true,
        stanzaMd: preservedStanzaMd
      };
    }

    ctxSetStudyMetadata(newMetadata);
    const updatedPassageProps = mergeData(bibleData, newMetadata, ctxStudyBook);

    // Build a table mapping new strophe index → word range for matching old
    // notes. Shared by the root `strophes` migration and per-layer migration.
    const stropheRanges: Array<{ firstWordId: number; lastWordId: number }> = [];
    updatedPassageProps.stanzaProps.forEach((stanza) => {
      stanza.strophes.forEach((strophe) => {
        stropheRanges.push({
          firstWordId: strophe.lines[0].words[0].wordId,
          lastWordId: strophe.lines.at(-1)?.words.at(-1)?.wordId ?? 0,
        });
      });
    });

    // Migrate a single StropheHeading[] (root `strophes` or any `layerStrophes`
    // entry) by matching old strophe headings to new strophes via word ranges;
    // merged strophes join their headings with " | ".
    const migrateStropheArray = (oldArr: StropheHeading[]): StropheHeading[] => {
      const updated: StropheHeading[] = [];
      stropheRanges.forEach((range) => {
        const bodyParts: Array<RichDoc | string> = [];
        let heading = "";
        (oldArr ?? []).forEach((old) => {
          const start = stropheStarts?.get(old.firstWordId) ?? old.firstWordId;
          if (start >= range.firstWordId && start <= range.lastWordId) {
            const oldHeading = typeof old.title === "string" ? old.title : "";
            if (heading === "") {
              heading = oldHeading;
            } else if (oldHeading) {
              heading += " | " + oldHeading;
            }
            bodyParts.push(old.text ?? "");
          }
        });
        updated.push({
          title: heading,
          text: mergeRichDocs(bodyParts),
          firstWordId: range.firstWordId,
          lastWordId: range.lastWordId,
        });
      });
      return updated;
    };

    let oldNotes: StudyNotes = { main: "", strophes: [] };
    try {
      if (ctxStudyNotes) {
        oldNotes = JSON.parse(ctxStudyNotes);
      }
    } catch (err) {
      console.warn("Failed to parse study notes; resetting to defaults", err);
    }

    // Each layer has its own structure (layerWordMaps), and stropheRanges
    // describes only the active layer's new structure. Migrate just the
    // active layer's notes; other layers' strophes haven't changed, so
    // re-mapping them here would merge/split their headings to match this one.
    const activeLayerKey = String(ctxActiveLayerId ?? 0);
    const updatedStudyNotes: StudyNotes = { ...oldNotes };

    // The root `strophes` array is only read as layer 0's legacy fallback.
    if ((ctxActiveLayerId ?? 0) === 0) {
      updatedStudyNotes.strophes = migrateStropheArray(oldNotes.strophes ?? []);
    }

    const activeLayerArr = oldNotes.layerStrophes?.[activeLayerKey];
    if (Array.isArray(activeLayerArr)) {
      updatedStudyNotes.layerStrophes = {
        ...oldNotes.layerStrophes,
        [activeLayerKey]: migrateStropheArray(activeLayerArr),
      };
    }
    const updatedNotesPayload = JSON.stringify(updatedStudyNotes);
    // One undo step: the new structure and the headings it merged or split.
    ctxAddToHistory(newMetadata, { headings: headingsOf(updatedNotesPayload) });
    ctxSetStudyNotes(updatedNotesPayload);
    if (updatedNotesPayload !== ctxStudyNotes) {
      saveStudyNotes(ctxStudyId, updatedNotesPayload, ctxPracticeMode || isPracticeMode());
    }
    ctxSetNoteMerge(true);

    // create a new array of notes, then migrate the old notes over:

    
    ctxSetPassageProps(updatedPassageProps);
    updateMetadataInDb(ctxStudyId, newMetadata);

    // Selected words are the same words wherever they are now.
    if (!keepSelected) {
      ctxSetSelectedWords([]);
      ctxSetNumSelectedWords(0);
    }
    const strophes = keepSelected && ctxSelectedStrophes.length > 0 ? strophesHolding(updatedPassageProps, [keepSelected]) : [];
    draggedStrophes.current = keepSelected && { selection: strophes, span: keepSelected };
    ctxSetSelectedStrophes(strophes);
    ctxSetNumSelectedStrophes(strophes.length);
  };

  // Selected words or strophes dragged elsewhere (StructureDragLayer): one change, one undo step.
  const selectedWordIds = useMemo(() => ctxSelectedWords.map((w) => w.wordId), [ctxSelectedWords]);
  const selectedStropheIds = useMemo(() => ctxSelectedStrophes.map((s) => s.stropheId), [ctxSelectedStrophes]);
  const handleStructureDrop = (drop: StructureDrop) => {
    if ("edits" in drop) {
      const ids = selectedWordIds;
      commitStructure(applyLineEdits(ctxStudyMetadata, ctxPassageProps, drop.edits), undefined, { first: Math.min(...ids), last: Math.max(...ids) });
      return;
    }
    const { metadata, stropheStarts } = applyBlockMove(ctxStudyMetadata, ctxPassageProps, drop.block, drop.target, drop.joinLine);
    commitStructure(metadata, stropheStarts, { first: drop.block.first, last: drop.block.last });
  };

  // Strophes are numbered anew with every change to the structure (Undo too), so a
  // selected one is found again by its words. A dragged one goes by the words that
  // were dragged: undoing a merge selects only what had been moved.
  useEffect(() => {
    if (ctxSelectedStrophes.length === 0) return;
    const dragged = draggedStrophes.current?.selection === ctxSelectedStrophes ? draggedStrophes.current : undefined;
    const strophes = strophesHolding(ctxPassageProps, dragged ? [dragged.span] : ctxSelectedStrophes.map(spanOfStrophe));
    if (strophes.length === ctxSelectedStrophes.length && strophes.every((strophe) => ctxSelectedStrophes.includes(strophe))) return;
    if (dragged) draggedStrophes.current = { selection: strophes, span: dragged.span };
    ctxSetSelectedStrophes(strophes);
    ctxSetNumSelectedStrophes(strophes.length);
    // Only when the passage is laid out anew, not when the selection changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctxPassageProps]);

  useEffect(() => {
    if (ctxStructureUpdateType !== StructureUpdateType.none &&
      (ctxSelectedWords.length > 0 || ctxSelectedStrophes.length >= 1)) {

      const newMetadata = structuredClone(ctxStudyMetadata);
      const wordById = new Map(bibleData.map((word) => [word.wordId, word]));
      const getWordMetadata = (wordId: number) => newMetadata.words[wordId];
      const hasBreakCandidate = (word: WordProps) =>
        hasLineBreakCandidate(word, getWordMetadata(word.wordId));
      const hasVisibleLineBreak = (word: WordProps) =>
        hasActiveLineBreak(word, getWordMetadata(word.wordId));

      const sortedWords = [...ctxSelectedWords].sort((a, b) => a.wordId - b.wordId);
      const firstSelectedWord = sortedWords[0];
      let selectedWordId = (sortedWords.length > 0) ? sortedWords[0].wordId : 0;
      let lastSelectedWordId = (sortedWords.length > 0) ? sortedWords[sortedWords.length - 1].wordId : selectedWordId;

      if (sortedWords.length === 1) {
        if (ctxStructureUpdateType === StructureUpdateType.newLine ||
            ctxStructureUpdateType === StructureUpdateType.mergeWithNextLine) {
          const line = ctxPassageProps.stanzaProps[firstSelectedWord.stanzaId]
            .strophes[firstSelectedWord.stropheId].lines[firstSelectedWord.lineId];
          lastSelectedWordId = line.words[line.words.length - 1].wordId;
        } else if (ctxStructureUpdateType === StructureUpdateType.newStrophe ||
                   ctxStructureUpdateType === StructureUpdateType.mergeWithPrevStrophe ||
                   ctxStructureUpdateType === StructureUpdateType.mergeWithNextStrophe) {
          const lines = ctxPassageProps.stanzaProps[firstSelectedWord.stanzaId]
            .strophes[firstSelectedWord.stropheId].lines;
          lastSelectedWordId = lines.at(-1)?.words.at(-1)?.wordId ?? lastSelectedWordId;
        }
      }

      const rangeWords = bibleData.filter(w => w.wordId > selectedWordId && w.wordId <= lastSelectedWordId);

      if (ctxStructureUpdateType == StructureUpdateType.newLine) {
        // Insert a new line before the selection and keep the remainder of the
        // line after the selection on a new line as well.
        newMetadata.words[selectedWordId] = {
          ...(newMetadata.words[selectedWordId] || {}),
          lineBreak: true,
          ignoreNewLine: undefined
        };

        rangeWords.forEach(w => {
          // Every verse keeps its own line.
          if (w.newVerse) return;
          const hasBreak = hasBreakCandidate(w);
          if (hasBreak) {
            newMetadata.words[w.wordId] = {
              ...(newMetadata.words[w.wordId] || {}),
              lineBreak: undefined,
              ignoreNewLine: true,
            };
          } else if (newMetadata.words[w.wordId]) {
            delete newMetadata.words[w.wordId].lineBreak;
            delete newMetadata.words[w.wordId].ignoreNewLine;
          }
        });

        const nextWordId = lastSelectedWordId + 1;
        const nextWord = wordById.get(nextWordId);
        if (nextWord && !hasVisibleLineBreak(nextWord)) {
          newMetadata.words[nextWordId] = {
            ...(newMetadata.words[nextWordId] || {}),
            lineBreak: true,
            ignoreNewLine: undefined
          };
        }
      }
      else if (ctxStructureUpdateType == StructureUpdateType.mergeWithPrevLine) {
        // Merge the selected words with the previous line by removing the break
        // before the selection. A break is inserted after the selection so the
        // following text stays on the next line.
        // Find the break before the selection. Ignore words whose default break
        // has already been suppressed via the ignoreNewLine flag.
        const foundIndex = bibleData.findLastIndex(word =>
          word.wordId <= selectedWordId && hasVisibleLineBreak(word)
        );
        if (foundIndex !== -1) {
          const id = bibleData[foundIndex].wordId;
          newMetadata.words[id] = {
            ...(newMetadata.words[id] || {}),
            lineBreak: undefined,
            ignoreNewLine: true,
          };
        }

        for (let i = selectedWordId; i <= lastSelectedWordId; i++) {
          const word = wordById.get(i);
          if (word && hasBreakCandidate(word)) {
            newMetadata.words[i] = {
              ...(newMetadata.words[i] || {}),
              lineBreak: undefined,
              ignoreNewLine: true,
            };
          }
        }

        const nextWordId = lastSelectedWordId + 1;
        if (bibleData.some(word => word.wordId === nextWordId)) {
          newMetadata.words[nextWordId] = {
            ...(newMetadata.words[nextWordId] || {}),
            lineBreak: true,
            ignoreNewLine: undefined
          };
        }
      }
      else if (ctxStructureUpdateType == StructureUpdateType.mergeWithNextLine) {
        // Merge the selected line with the one below. If the selection does not
        // start at the beginning of a line, create a break before it so that any
        // words preceding the selection stay on the original line. When the
        // selection already begins a line we leave the break intact.
        const isLineStart = hasVisibleLineBreak(firstSelectedWord);
        if (!isLineStart) {
          newMetadata.words[selectedWordId] = {
            ...(newMetadata.words[selectedWordId] || {}),
            lineBreak: true,
            ignoreNewLine: undefined,
          };
        }

        rangeWords.forEach(w => {
          if (hasBreakCandidate(w)) {
            newMetadata.words[w.wordId] = {
              ...(newMetadata.words[w.wordId] || {}),
              lineBreak: undefined,
              ignoreNewLine: true,
            };
          }
        });

        // Locate the first real break after the selection. We treat a word as a
        // break only if its default line break isn't already ignored.
        const foundIndex = bibleData.findIndex(word =>
          word.wordId > lastSelectedWordId && hasVisibleLineBreak(word)
        );
        if (foundIndex !== -1) {
          const id = bibleData[foundIndex].wordId;
          newMetadata.words[id] = {
            ...(newMetadata.words[id] || {}),
            lineBreak: undefined,
            ignoreNewLine: true,
          };
        }
      }
      else if (ctxStructureUpdateType == StructureUpdateType.newStrophe) {
        // Start a new strophe at the selection. A break is also inserted after
        // the strophe so it is visually separated from the following line.
        newMetadata.words[selectedWordId] = {
          ...newMetadata.words[selectedWordId],
          stropheDiv: true,
        };

        rangeWords.forEach(w => {
          if (newMetadata.words[w.wordId]) {
            delete newMetadata.words[w.wordId].stropheDiv;
            delete newMetadata.words[w.wordId].stropheMd;
          }
        });

        const nextWordId = lastSelectedWordId + 1;
        if (bibleData.some(word => word.wordId === nextWordId)) {
          newMetadata.words[nextWordId] = {
            ...(newMetadata.words[nextWordId] || {}),
            stropheDiv: true,
            lineBreak: true,
            ignoreNewLine: undefined
          };
        }
      }
      else if (ctxStructureUpdateType == StructureUpdateType.mergeWithPrevStrophe) {
        if (ctxSelectedStrophes.length >= 1) {
          const sortedStrophes = [...ctxSelectedStrophes].sort((a, b) => a.stropheId - b.stropheId);
          sortedStrophes.forEach(s => {
            const firstWordId = s.lines[0].words[0].wordId;
            delete newMetadata.words[firstWordId]?.stropheDiv;
            delete newMetadata.words[firstWordId]?.stropheMd;
          });
          const lastWordId = sortedStrophes.at(-1)!.lines.at(-1)!.words.at(-1)!.wordId;
          const nextWordId = lastWordId + 1;
          newMetadata.words[nextWordId] = {
            ...(newMetadata.words[nextWordId] || {}),
            stropheDiv: true
          };
        } else {
          const foundIndex = bibleData.findLastIndex(word =>
            word.wordId <= selectedWordId && newMetadata.words[word.wordId]?.stropheDiv
          );
          if (foundIndex !== -1) {
            delete newMetadata.words[bibleData[foundIndex].wordId].stropheDiv;
            delete newMetadata.words[bibleData[foundIndex].wordId].stropheMd;
          }

          for (let i = selectedWordId; i <= lastSelectedWordId; i++) {
            if (newMetadata.words[i]) {
              delete newMetadata.words[i].stropheDiv;
              delete newMetadata.words[i].stropheMd;
            }
          }

          const nextWordId = lastSelectedWordId + 1;
          newMetadata.words[nextWordId] = {
            ...(newMetadata.words[nextWordId] || {}),
            stropheDiv: true
          };
        }
      }
      else if (ctxStructureUpdateType == StructureUpdateType.mergeWithNextStrophe) {
        if (ctxSelectedStrophes.length >= 1) {
          const sortedStrophes = [...ctxSelectedStrophes].sort((a, b) => a.stropheId - b.stropheId);
          const firstWordId = sortedStrophes[0].lines[0].words[0].wordId;
          newMetadata.words[firstWordId] = {
            ...(newMetadata.words[firstWordId] || {}),
            stropheDiv: true
          };
          const foundIndex = bibleData.findIndex(word =>
            word.wordId > sortedStrophes.at(-1)!.lines.at(-1)!.words.at(-1)!.wordId && newMetadata.words[word.wordId]?.stropheDiv
          );
          if (foundIndex !== -1) {
            newMetadata.words[bibleData[foundIndex].wordId] = {
              ...newMetadata.words[bibleData[foundIndex].wordId],
              stropheDiv: false,
              stropheMd: undefined
            };
          }
        } else {
          newMetadata.words[selectedWordId] = {
            ...(newMetadata.words[selectedWordId] || {}),
            stropheDiv: true
          };

          for (let i = selectedWordId + 1; i <= lastSelectedWordId; i++) {
            if (newMetadata.words[i]) {
              delete newMetadata.words[i].stropheDiv;
              delete newMetadata.words[i].stropheMd;
            }
          }

          const foundIndex = bibleData.findIndex(word =>
            word.wordId > lastSelectedWordId && newMetadata.words[word.wordId]?.stropheDiv
          );
          if (foundIndex !== -1) {
            newMetadata.words[bibleData[foundIndex].wordId] = {
              ...newMetadata.words[bibleData[foundIndex].wordId],
              stropheDiv: false,
              stropheMd: undefined
            };
          }
        }
      }
      else if (ctxStructureUpdateType == StructureUpdateType.newStanza) {
        const sortedStrophes = [...ctxSelectedStrophes].sort((a, b) =>
          a.lines[0].words[0].wordId - b.lines[0].words[0].wordId);
        if (sortedStrophes.length === 0) {
          return;
        }

        const firstWordId = sortedStrophes[0].lines[0].words[0].wordId;
        const lastStrophe = sortedStrophes[sortedStrophes.length - 1];
        const lastWordIdInStrophes = lastStrophe.lines.at(-1)?.words.at(-1)?.wordId || firstWordId;

        // remove existing stanza breaks within the selection
        sortedStrophes.forEach(s => {
          const wordId = s.lines[0].words[0].wordId;
          if (newMetadata.words[wordId]) {
            delete newMetadata.words[wordId].stanzaDiv;
            delete newMetadata.words[wordId].stanzaMd;
          }
        });

        newMetadata.words[firstWordId] = {
          ...newMetadata.words[firstWordId],
          stanzaDiv: true,
        };

        // One strophe starts a stanza that runs to the end of the present one, as New
        // line and New strophe do from one word. Several are the whole new stanza.
        const nextWordId = lastWordIdInStrophes + 1;
        if (sortedStrophes.length > 1 && bibleData.some(word => word.wordId === nextWordId)) {
          newMetadata.words[nextWordId] = {
            ...(newMetadata.words[nextWordId] || {}),
            stanzaDiv: true,
          };
        }
      }
      else if (ctxStructureUpdateType == StructureUpdateType.mergeWithPrevStanza) {
        const sortedStrophes = [...ctxSelectedStrophes].sort((a, b) =>
          a.lines[0].words[0].wordId - b.lines[0].words[0].wordId);
        if (sortedStrophes.length === 0) {
          return;
        }

        const firstWordId = sortedStrophes[0].lines[0].words[0].wordId;
        const lastStrophe = sortedStrophes[sortedStrophes.length - 1];
        const lastWordId = lastStrophe.lines.at(-1)?.words.at(-1)?.wordId || firstWordId;

        // Merge heading from previous stanza — place it on the previous stanza's
        // first word, because that's where the combined stanza begins.
        const prevStanzaIdx = getWordToStanzaMap.get(firstWordId);
        if (prevStanzaIdx !== undefined && prevStanzaIdx > 0) {
          const prevStanzaIdxMinus1 = prevStanzaIdx - 1;
          const prevStanza = ctxPassageProps.stanzaProps[prevStanzaIdxMinus1];
          const currentStanza = ctxPassageProps.stanzaProps[prevStanzaIdx];
          const prevHeading = prevStanza?.metadata?.title ?? "";
          const currentHeading = currentStanza?.metadata?.title ?? "";
          const mergedHeading = [prevHeading, currentHeading].filter(Boolean).join(" | ");
          if (mergedHeading) {
            const survivingFirstWordId = prevStanza.strophes[0].lines[0].words[0].wordId;
            newMetadata.words[survivingFirstWordId] = {
              ...(newMetadata.words[survivingFirstWordId] || {}),
              stanzaMd: {
                ...(newMetadata.words[survivingFirstWordId]?.stanzaMd),
                title: mergedHeading
              }
            };
          }
        }

        const lastStanzaDiv = bibleData.findLastIndex(word =>
          word.wordId <= firstWordId && newMetadata.words[word.wordId]?.stanzaDiv
        );
        if (lastStanzaDiv >= 0) {
          delete newMetadata.words[bibleData[lastStanzaDiv].wordId].stanzaDiv;
          delete newMetadata.words[bibleData[lastStanzaDiv].wordId].stanzaMd;
        }

        const foundIndex = bibleData.findIndex(word =>
           word.wordId > lastWordId && newMetadata.words[word.wordId]?.stropheDiv
        );
        if (foundIndex !== -1) {
          newMetadata.words[bibleData[foundIndex].wordId] = {
            ...newMetadata.words[bibleData[foundIndex].wordId],
            stanzaDiv: true
          };
        }
      }
      else if (ctxStructureUpdateType == StructureUpdateType.mergeWithNextStanza) {
        const sortedStrophes = [...ctxSelectedStrophes].sort((a, b) =>
          a.lines[0].words[0].wordId - b.lines[0].words[0].wordId);
        if (sortedStrophes.length === 0) {
          return;
        }

        const firstWordId = sortedStrophes[0].lines[0].words[0].wordId;
        const lastStrophe = sortedStrophes[sortedStrophes.length - 1];
        const lastWordId = lastStrophe.lines.at(-1)?.words.at(-1)?.wordId || firstWordId;

        // Merge heading from next stanza — the combined stanza survives at
        // firstWordId (current stanza's first word), so placement is correct.
        const nextStanzaIdx = getWordToStanzaMap.get(lastWordId);
        if (nextStanzaIdx !== undefined && nextStanzaIdx < ctxPassageProps.stanzaProps.length - 1) {
          const nextStanzaIdxPlus1 = nextStanzaIdx + 1;
          const nextStanza = ctxPassageProps.stanzaProps[nextStanzaIdxPlus1];
          const currentStanza = ctxPassageProps.stanzaProps[nextStanzaIdx];
          const currentHeading = currentStanza?.metadata?.title ?? "";
          const nextHeading = nextStanza?.metadata?.title ?? "";
          const mergedHeading = [currentHeading, nextHeading].filter(Boolean).join(" | ");
          if (mergedHeading) {
            newMetadata.words[firstWordId] = {
              ...(newMetadata.words[firstWordId] || {}),
              stanzaMd: {
                ...(newMetadata.words[firstWordId]?.stanzaMd),
                title: mergedHeading
              }
            };
          }
        }

        newMetadata.words[firstWordId] = {
          ...(newMetadata.words[firstWordId] || {}),
          stanzaDiv: true,
        };
        const foundIndex = bibleData.findIndex(word =>
          word.wordId > lastWordId && (newMetadata.words[word.wordId]?.stanzaDiv && newMetadata.words[word.wordId]?.stropheDiv)
        );
        if (foundIndex !== -1) {
          newMetadata.words[bibleData[foundIndex].wordId] = {
            ...newMetadata.words[bibleData[foundIndex].wordId],
            stanzaDiv: false,
            stanzaMd: undefined
          };
        }
      }

      commitStructure(newMetadata);
      
      // Reset the structure update type
      ctxSetStructureUpdateType(StructureUpdateType.none);
    }
  }, [ctxStructureUpdateType, ctxSelectedWords, ctxSetNumSelectedWords, ctxSetSelectedWords, ctxSetStructureUpdateType, ctxActiveLayerId]);

  const repeatedWordGroups = useMemo(() => extractIdenticalWordsFromPassage(ctxPassageProps), [ctxPassageProps]);
  useEffect(() => { // handler select/deselect words sharing a root (or identical words)
    const handler = (word: WordProps) => {
      const identicalWords = wordsInSameGroups(word, repeatedWordGroups);
      if (identicalWords.length === 0) {
        return;
      }
      let newSelectedHebWords = [...ctxSelectedWords];
      const selectedIds = new Set(newSelectedHebWords.map(w => w.wordId));

      const toSelect = identicalWords.filter(w => !selectedIds.has(w.wordId));
      if (toSelect.length > 0) { // select all if some are not selected
        toSelect.forEach(w => newSelectedHebWords.push(w));
      } else { // deselect if all are selected
        const groupIds = new Set(identicalWords.map(w => w.wordId));
        newSelectedHebWords = newSelectedHebWords.filter(w => !groupIds.has(w.wordId));
      }
      ctxSetSelectedWords(newSelectedHebWords);
      ctxSetNumSelectedWords(newSelectedHebWords.length);
    };

    eventBus.on("selectAllIdenticalWords", handler);
    return () => eventBus.off("selectAllIdenticalWords", handler);
  }, [ctxSelectedWords, repeatedWordGroups]);

  return (
    <StropheAlignContext.Provider value={alignContextValue}>
    <RowLockContext.Provider value={rowLock}>
    <div
      key={`passage`}
      onMouseDown={handleMouseDown}
      ref={containerRef}
      className='h-0 w-[100%]'
    >
      {/* displayMode: this new class is here in case we need to redefine how 'fit' in zoom in/out feature works for parallel display mode */}
      {/* selaPassage is causing selection box shifting bug */}
      <div
        className={`${ctxLanguageMode == LanguageMode.Parallel ? "Parallel" : "singleLang"} flex flex-row ${ctxWrapText ? `w-full ${leastWidthClass} ${fitsScreen ? 'overflow-x-clip' : ''}` : 'w-full'}`}
        id='selaPassage'
        style={{
          ...readingWidthVariables(ctxReadingWidth, fitsScreen ? undefined : ctxPassageProps.isPoetry ? "poetry" : "prose", collapsedStanzas(ctxPassageProps.stanzaProps)),
          // Undoes any zoom past 100%, for what shouldn't grow then: buttons and plain borders.
          "--zoom-cap": Math.min(1, 1 / (ctxScaleValue || 1)),
        } as React.CSSProperties}
      >
        { ctxLanguageMode == LanguageMode.English && 
          <div className={`flex flex-row mx-auto ${ctxWrapText ? 'w-full min-w-0' : 'w-max shrink-0'}`}>
            <PassageBlock displayMode="gloss"/>
          </div>
        }
        { ctxLanguageMode == LanguageMode.Parallel &&
          <div className={`flex flex-row mx-auto ${ctxWrapText ? 'w-full min-w-0' : 'w-max shrink-0'}`}>
            <ParallelPassage gridRef={setGridNode} split={split} prose={proseSplit}/>
          </div>
        }
        { ctxLanguageMode == LanguageMode.Hebrew && 
          <div className={`flex flex-row mx-auto ${ctxWrapText ? 'w-full min-w-0' : 'w-max shrink-0'}`}>
          <PassageBlock displayMode={nonEnglishDisplayMode}/>
          </div>
        }
      </div>
      
      {isDragging && <div style={getSelectionBoxStyle()} />}
      <StructureDragLayer
        containerRef={containerRef}
        enabled={!ctxInViewMode}
        passage={ctxPassageProps}
        selectedWordIds={selectedWordIds}
        selectedStropheIds={selectedStropheIds}
        stacked={isParallel || ctxStackStanzas}
        onDrop={handleStructureDrop}
      />
    </div>
    </RowLockContext.Provider>
    </StropheAlignContext.Provider>
  );
};

export default Passage;
