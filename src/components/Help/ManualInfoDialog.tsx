"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { IconX } from "@tabler/icons-react";

import { InfoTitle } from "@/components/StudyPane/InfoPane/common/infoModalStyles";
import InfoButton from "@/components/StudyPane/InfoPane/common/InfoButton";
import { findSection } from "@/lib/help/manual";
import { ManualSectionView } from "./ManualTopicView";
import { openHelpManual } from "./HelpManual";

/**
 * An ⓘ pop-up showing one section of the manual (its intro and every
 * "How do I...?" topic), with a link to the full manual.
 */
export const ManualInfoDialog = ({
  sectionId,
  title,
  titleId,
  onClose,
  children,
}: {
  sectionId: string;
  /** Defaults to the section's title. */
  title?: string;
  titleId: string;
  onClose: () => void;
  /** Extra reference content (legends, sources) shown under the topics. */
  children?: React.ReactNode;
}) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const ref = findSection(sectionId);
  if (!mounted || !ref) return null;

  return createPortal(
    <div
      className="ClickBlock fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 px-4 py-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 text-left shadow-2xl dark:bg-boxdark">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-gray-2 text-body transition hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-meta-4 dark:hover:text-white"
          aria-label="Close"
        >
          <IconX size={18} stroke={2} />
        </button>

        <InfoTitle id={titleId}>{title ?? ref.section.title}</InfoTitle>

        <div className="mt-4">
          <ManualSectionView section={ref.section} />
        </div>

        {children}

        <div className="mt-5 border-t border-stroke pt-3 text-right dark:border-strokedark">
          <button
            type="button"
            className="text-sm font-medium text-primary hover:underline"
            onClick={() => {
              onClose();
              openHelpManual(sectionId);
            }}
          >
            Open the full manual →
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

/** An ⓘ button that opens one manual section as a pop-up. */
export const ManualInfoButton = ({
  sectionId,
  label,
  title,
}: {
  sectionId: string;
  /** Accessible name, e.g. "About the word and line counter". */
  label: string;
  title?: string;
}) => {
  const [open, setOpen] = useState(false);
  const titleId = `manual-info-${sectionId}`;
  return (
    <>
      <InfoButton label={label} onClick={() => setOpen(true)} />
      {open && (
        <ManualInfoDialog sectionId={sectionId} title={title} titleId={titleId} onClose={() => setOpen(false)} />
      )}
    </>
  );
};

/**
 * The "How to use" block for the pop-ups that keep their own reference
 * content (legends, sources): the manual's steps for that tool.
 */
export const ManualHowTo = ({ sectionId }: { sectionId: string }) => {
  const ref = findSection(sectionId);
  if (!ref) return null;
  return (
    <div className="mt-4">
      <h4 className="text-base font-semibold text-primary">How to use</h4>
      <div className="mt-2">
        <ManualSectionView section={{ ...ref.section, intro: undefined }} />
      </div>
    </div>
  );
};
