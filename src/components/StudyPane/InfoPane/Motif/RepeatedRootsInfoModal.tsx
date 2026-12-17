"use client";

import { ManualInfoDialog } from "@/components/Help/ManualInfoDialog";

// The Repeated Roots ⓘ pop-up: the manual's Repeated Roots section.
const RepeatedRootsInfoModal = ({ onClose }: { onClose: () => void }) => (
  <ManualInfoDialog
    sectionId="repeated-roots"
    title="Repeated Roots"
    titleId="repeated-roots-info-title"
    onClose={onClose}
  />
);

export default RepeatedRootsInfoModal;
