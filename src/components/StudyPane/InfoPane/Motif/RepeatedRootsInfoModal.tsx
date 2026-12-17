"use client";

import { ManualInfoDialog } from "@/components/Help/ManualInfoDialog";

// The Repeated Roots ⓘ pop-up: the manual's Repeated Roots section.
const RepeatedRootsInfoModal = ({ onClose }: { onClose: () => void }) => (
  <ManualInfoDialog
    sectionId="repeated-roots"
    onClose={onClose}
  />
);

export default RepeatedRootsInfoModal;
