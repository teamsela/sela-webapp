"use client";

import { useEffect, useState } from "react";

import InfoButton from "@/components/StudyPane/InfoPane/common/InfoButton";
import { HelpManual, hasHelpManualHost, openManualPopup } from "./HelpManual";

/**
 * An ⓘ pop-up: the manual's small window, opened centred on one section.
 * It is the same window as "Follow along in my study", so pop-ups and the
 * manual always look alike, and "Full manual" expands it in place.
 *
 * On the study page it opens in the page's HelpManualHost (in the header),
 * which stays mounted: switching side-pane tabs or collapsing the panel that
 * opened it doesn't close it. This component then hands over and closes its
 * own state at once. Where no host is mounted, it shows the window itself.
 */
export const ManualInfoDialog = ({ sectionId, onClose }: { sectionId: string; onClose: () => void }) => {
  const [handedOver, setHandedOver] = useState(false);

  useEffect(() => {
    if (!hasHelpManualHost()) return;
    openManualPopup(sectionId);
    setHandedOver(true);
    onClose();
    // Open once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (handedOver || hasHelpManualHost()) return null;
  return <HelpManual open startMinimized initialSectionId={sectionId} onClose={onClose} />;
};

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
