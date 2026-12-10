import React from "react";

import { HighlightGroup } from "../useHighlightManager";
import { FormatContext } from '../../index';

interface SyntaxSmartHighlightProps {
  highlightId: string;
  groups: HighlightGroup[];
  activeHighlightId: string | null;
  onToggle: (highlightId: string, groups: HighlightGroup[]) => void;
  buttonLabel?: string;
  activeButtonLabel?: string;
  /**
   * Overrides the "Clear Highlight" state. Tools that follow the shared
   * selection rule (see ../smartHighlight.ts) pass it so the button reads
   * "Clear Highlight" only when something is highlighted and nothing is selected.
   */
  isActive?: boolean;
  /** Overrides the click handler (defaults to `onToggle(highlightId, groups)`). */
  onClick?: () => void;
}

const SyntaxSmartHighlight: React.FC<SyntaxSmartHighlightProps> = ({
  highlightId,
  groups,
  activeHighlightId,
  onToggle,
  buttonLabel = "Smart Highlight",
  activeButtonLabel = "Clear Highlight",
  isActive: isActiveOverride,
  onClick,
}) => {
  const { ctxInViewMode } = React.useContext(FormatContext);
  const isActive = isActiveOverride ?? activeHighlightId === highlightId;
  const disabled = ((!isActive && groups.length === 0) || ctxInViewMode);
  const handleClick = () => {
    if (disabled) {
      return;
    }
    if (onClick) {
      onClick();
      return;
    }
    onToggle(highlightId, groups);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={`ClickBlock inline-flex items-center justify-center gap-2.5 rounded-full px-8 py-4 text-center font-medium transition lg:px-8 xl:px-10 ${
        disabled
          ? "cursor-not-allowed bg-slate-200 text-slate-500"
          : isActive
            ? "bg-slate-300 text-slate-800 hover:bg-slate-200"
            : "bg-primary text-white hover:bg-opacity-90"
      }`}
      aria-pressed={isActive}
      data-tour="syntax-smart-highlight"
      data-highlight-id={highlightId}
    >
      {isActive ? activeButtonLabel : buttonLabel}
    </button>
  );
};

export default SyntaxSmartHighlight;
