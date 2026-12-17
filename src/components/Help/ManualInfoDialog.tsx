"use client";

import { useState } from "react";

import InfoButton from "@/components/StudyPane/InfoPane/common/InfoButton";
import { HelpManual } from "./HelpManual";

/**
 * An ⓘ pop-up: the manual's small window, opened centred on one section.
 * It is the same window as "Follow along in my study", so pop-ups and the
 * manual always look alike, and "Full manual" expands it in place.
 */
export const ManualInfoDialog = ({ sectionId, onClose }: { sectionId: string; onClose: () => void }) => (
  <HelpManual open startMinimized initialSectionId={sectionId} onClose={onClose} />
);

/** An ⓘ button that opens one manual section as a pop-up. */
export const ManualInfoButton = ({
  sectionId,
  label,
}: {
  sectionId: string;
  /** Accessible name, e.g. "About the word and line counter". */
  label: string;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <InfoButton label={label} onClick={() => setOpen(true)} />
      {open && <ManualInfoDialog sectionId={sectionId} onClose={() => setOpen(false)} />}
    </>
  );
};
