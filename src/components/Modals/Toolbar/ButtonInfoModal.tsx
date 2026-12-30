"use client";

import { BsInfoCircle } from "react-icons/bs";

import { ManualInfoDialog } from "@/components/Help/ManualInfoDialog";

export type InfoModalSection = "Color" | "Word Box" | "Line" | "Strophe" | "Stanza" | "View" | "Language";

// Each toolbar group's ⓘ opens that group's section of the manual
// (src/lib/help/manual.ts), so the pop-up and the Help manual say the same.
const MANUAL_SECTION: Record<InfoModalSection, string> = {
  Color: "color",
  "Word Box": "word-box",
  Line: "line",
  Strophe: "strophe",
  Stanza: "stanza",
  View: "view-options",
  Language: "language-display",
};

type ButtonInfoModalProps = {
  section: InfoModalSection;
  activeSection: InfoModalSection | null;
  setActiveSection: (section: InfoModalSection | null) => void;
};

const ButtonInfoModal = ({ section, activeSection, setActiveSection }: ButtonInfoModalProps) => {
  if (section == null) {
    return null;
  }
  const open = activeSection === section;

  return (
    <div className="relative w-full text-[0.7rem] tracking-wide text-body">
      {/* Two buttons are barely wider than "Language": make room for the ⓘ. */}
      <span className={`flex items-center justify-center ${section === "Language" ? "pr-4" : ""}`}>{section}</span>

      <button
        type="button"
        onClick={() => setActiveSection(section)}
        aria-label={`How to use the ${section} tools`}
        aria-haspopup="dialog"
        className="absolute right-0 top-1/2 -translate-y-1/2 text-primary transition hover:opacity-80"
      >
        <BsInfoCircle aria-hidden="true" className="overflow-visible" stroke="currentColor" strokeWidth={0.3} />
      </button>
      {open && (
        <ManualInfoDialog
          sectionId={MANUAL_SECTION[section]}
          onClose={() => setActiveSection(null)}
        />
      )}
    </div>
  );
};

export default ButtonInfoModal;
