"use client";

import { useContext, useMemo, useState } from "react";
import { IconChevronDown, IconInfoCircle } from "@tabler/icons-react";
import clsx from "clsx";

import { useTourStep } from "@/lib/tutorials/tourEvents";
import { FormatContext } from "../index";
import { applyVocalization } from "@/lib/vocalization";

import { CopyrightMenu } from "./CopyrightMenu";
import WordAnalysisModal from "./WordAnalysisModal";

export const Footer = () => {
  const { ctxSelectedWords, ctxVocalization } = useContext(FormatContext);
  const [isExpanded, setIsExpanded] = useState(true);
  const [showAnalysisModal, setShowAnalysisModal] = useState(false);
  // Each tutorial step starts with Word Information folded (a step that asks
  // to open it can't tell it was opened if it already is).
  useTourStep(() => {
    setIsExpanded(false);
    setShowAnalysisModal(false);
  });

  const activeWord = useMemo(() => {
    if (!ctxSelectedWords.length) {
      return null;
    }

    return ctxSelectedWords[ctxSelectedWords.length - 1];
  }, [ctxSelectedWords]);

  const wordInformation = activeWord?.wordInformation;
  const morphology =
    wordInformation?.morphology?.trim() ||
    activeWord?.morphology?.trim() ||
    "";
  const hasWordInfo = Boolean(
    wordInformation &&
      (wordInformation.hebrew ||
        wordInformation.transliteration ||
        wordInformation.gloss ||
        morphology ||
        wordInformation.meaning)
  );

  // One line: a long description is cut short rather than making the footer taller.
  // The button beside it opens the whole entry.
  const inlineWordSummary = hasWordInfo ? (
    <div className="flex min-w-0 items-center gap-3 text-gray-700 dark:text-gray-200">
      <span className="flex min-w-0 items-baseline gap-x-2 whitespace-nowrap text-base font-semibold text-gray-900 dark:text-gray-100">
        <span className="shrink-0">{applyVocalization(wordInformation?.hebrew ?? "", ctxVocalization)}</span>
        {wordInformation?.transliteration && (
          <span className="shrink-0 text-sm font-medium text-gray-600 dark:text-gray-400">
            ({wordInformation.transliteration})
          </span>
        )}
        {wordInformation?.gloss && (
          <span className="min-w-[3rem] truncate text-sm font-semibold text-gray-900 dark:text-gray-100" title={wordInformation.gloss}>
            {wordInformation.gloss}
          </span>
        )}
        {morphology && (
          <span className="min-w-0 truncate text-xs font-medium tracking-wide text-gray-600 dark:text-gray-400" title={morphology}>
            Morphology: {morphology}
          </span>
        )}
      </span>
      <button
        type="button"
        onClick={() => setShowAnalysisModal(true)}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/30 text-primary transition hover:border-primary hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        aria-label="Open word analysis"
      >
        <IconInfoCircle size={16} stroke={2.4} />
      </button>
    </div>
  ) : (
    <span className="block truncate italic text-gray-500 dark:text-gray-400">
      {activeWord
        ? "No additional word information is available for this selection."
        : "Select a word to view detailed information."}
    </span>
  );

  return (
    <>
      {/* ClickBlock: clicks in the footer (the word information bar and its buttons) keep the current
          selection, which the bar describes. In the page's flow, not floating over it, or it would
          cover the passage's horizontal scroll bar. One row, whatever word is selected; on a phone
          the word's details have a row of their own below. */}
      <footer className="ClickBlock relative shrink-0 select-none z-40 border-t border-slate-200 bg-white/95 py-1.5 shadow-inner backdrop-blur dark:border-slate-700 dark:bg-gray-900/95">
        <div className="flex w-full flex-wrap items-center gap-x-3 px-6 text-sm max-[1420px]:px-4 sm:flex-nowrap">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className={clsx(
              "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              isExpanded
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-slate-300 text-slate-600 hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
            )}
            aria-expanded={isExpanded}
            aria-controls="word-information-bar"
            data-tour="word-info"
          >
            <IconInfoCircle size={18} stroke={2.2} />
            <span>Word Information</span>
            <IconChevronDown
              size={16}
              stroke={2}
              className={clsx("transition-transform", isExpanded ? "rotate-180" : "rotate-0")}
            />
          </button>
          {isExpanded && (
            <div id="word-information-bar" className="flex min-h-8 min-w-0 select-text items-center max-sm:order-last max-sm:w-full">
              {inlineWordSummary}
            </div>
          )}
          <div className="ml-auto shrink-0">
            <CopyrightMenu />
          </div>
        </div>
      </footer>

      <WordAnalysisModal
        open={showAnalysisModal && hasWordInfo}
        onClose={() => setShowAnalysisModal(false)}
        wordInformation={wordInformation}
      />
    </>
  );
};
