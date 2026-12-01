import React, { useContext, useMemo } from "react";

import SyntaxSmartHighlight from "../Syntax/SmartHighlight";
import { IdenticalWordProps } from "./IdenticalWord";
import { DEFAULT_COLOR_FILL, DEFAULT_TEXT_COLOR } from "@/lib/colors";
import { HighlightGroup, useHighlightManager } from "../useHighlightManager";
import { IDENTICAL_WORD_COLOR_PALETTE } from "@/lib/userColorPalette";
import { FormatContext } from "../../index";
import { decideSmartHighlight, isClearHighlightState } from "../smartHighlight";

const getPaletteColor = (index: number): string => {
  if (IDENTICAL_WORD_COLOR_PALETTE.length === 0) {
    return DEFAULT_COLOR_FILL;
  }
  return (
    IDENTICAL_WORD_COLOR_PALETTE[index % IDENTICAL_WORD_COLOR_PALETTE.length] ||
    DEFAULT_COLOR_FILL
  );
};

const hexToRgb = (hex: string) => {
  const normalized = hex?.trim().toUpperCase();
  if (!normalized || !/^#?[0-9A-F]{6}$/.test(normalized.replace("#", ""))) {
    return null;
  }
  const value = normalized.replace("#", "");
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
};

const getContrastingTextColor = (fill: string) => {
  const rgb = hexToRgb(fill);
  if (!rgb) {
    return DEFAULT_TEXT_COLOR;
  }
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.6 ? "#000000" : "#FFFFFF";
};

interface SmartHighlightProps {
  identicalWords: IdenticalWordProps[];
  /**
   * Mirrors the "select related words" switch: a chip counts as selected when
   * every word its block selects (identical, plus related when on) is selected,
   * matching the outline shown on the chip.
   */
  selectRelated?: boolean;
}

// The bare id means "every chip" (and is what saved studies already hold);
// `motif-identical::<wordId>,<wordId>` means a subset keyed by each chip's lead
// word id, which is stable across re-sorting.
export const MOTIF_IDENTICAL_HIGHLIGHT_ID = "motif-identical";

const chipKey = (idWordProps: IdenticalWordProps) => String(idWordProps.wordId);

const SmartHighlight: React.FC<SmartHighlightProps> = ({ identicalWords, selectRelated = false }) => {
  const { toggleHighlight, activeHighlightId } = useHighlightManager("motif");
  const { ctxSelectedWords, ctxSetSelectedWords, ctxSetNumSelectedWords, ctxSetSelectedStrophes } =
    useContext(FormatContext);

  // Colours are assigned by position in the full list, so a chip gets the same
  // preset colour whether it is highlighted alone or with all the others.
  const groupsByKey = useMemo(() => {
    const map = new Map<string, HighlightGroup>();
    identicalWords.forEach((idWordProps, index) => {
      if (idWordProps.identicalWords.length === 0) {
        return;
      }
      const fillColor = getPaletteColor(index);
      map.set(chipKey(idWordProps), {
        label: `motif-${idWordProps.wordId}-${index}`,
        words: idWordProps.identicalWords,
        palette: { fill: fillColor, text: getContrastingTextColor(fillColor) },
      });
    });
    return map;
  }, [identicalWords]);

  const allKeys = useMemo(() => Array.from(groupsByKey.keys()), [groupsByKey]);
  const groups = useMemo(() => Array.from(groupsByKey.values()), [groupsByKey]);

  const selectedKeys = useMemo(() => {
    const selectedIds = new Set(ctxSelectedWords.map((word) => word.wordId));
    return identicalWords
      .filter((idWordProps) => {
        const toSelect = selectRelated
          ? [...idWordProps.identicalWords, ...idWordProps.relatedWords]
          : idWordProps.identicalWords;
        return (
          groupsByKey.has(chipKey(idWordProps)) &&
          toSelect.every((word) => selectedIds.has(word.wordId))
        );
      })
      .map(chipKey);
  }, [ctxSelectedWords, identicalWords, groupsByKey, selectRelated]);

  const isActive = isClearHighlightState(
    activeHighlightId,
    MOTIF_IDENTICAL_HIGHLIGHT_ID,
    selectedKeys.length,
  );

  const clearSelection = () => {
    ctxSetSelectedWords([]);
    ctxSetNumSelectedWords(0);
    ctxSetSelectedStrophes([]);
  };

  const handleClick = () => {
    const decision = decideSmartHighlight({
      baseId: MOTIF_IDENTICAL_HIGHLIGHT_ID,
      allKeys,
      selectedKeys,
      activeHighlightId,
    });
    if (decision.kind === "clear") {
      toggleHighlight(decision.id, []);
      return;
    }
    if (decision.kind === "apply") {
      toggleHighlight(
        decision.id,
        decision.keys.map((key) => groupsByKey.get(key)!).filter(Boolean),
      );
    }
    if (decision.clearSelection) {
      clearSelection();
    }
  };

  return (
    <SyntaxSmartHighlight
      highlightId={MOTIF_IDENTICAL_HIGHLIGHT_ID}
      groups={groups}
      activeHighlightId={activeHighlightId}
      onToggle={toggleHighlight}
      isActive={isActive}
      onClick={handleClick}
    />
  );
};

export default SmartHighlight;
