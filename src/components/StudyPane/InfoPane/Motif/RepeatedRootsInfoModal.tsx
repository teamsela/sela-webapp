"use client";

import { createPortal } from "react-dom";
import { ManualHowTo } from "@/components/Help/ManualInfoDialog";
import { IconX } from "@tabler/icons-react";
import { INFO_BODY, INFO_HEADING, INFO_NOTE, InfoTitle } from "../common/infoModalStyles";

const REPEATED_ROOTS_INFO_TITLE_ID = "repeated-roots-info-title";

// Reference popup describing what Repeated Roots finds and the ways to select or color
// the words. Portaled to document.body so it overlays the whole study view (same format as the
// Pausal Forms and Accent Levels info popups).
const RepeatedRootsInfoModal = ({ onClose }: { onClose: () => void }) =>
  createPortal(
    <div
      className="ClickBlock fixed inset-0 z-99999 flex items-center justify-center bg-black/60 px-4 py-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby={REPEATED_ROOTS_INFO_TITLE_ID}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-gray-200 hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
          aria-label="Close"
        >
          <IconX size={18} stroke={2} />
        </button>

        <InfoTitle id={REPEATED_ROOTS_INFO_TITLE_ID}>Repeated Roots</InfoTitle>
        <p className={`mt-4 ${INFO_BODY}`}>
          Finds words built on the same Hebrew <em>root</em>, such as{" "}
          <span dir="rtl" lang="he">יָשַׁב</span> &ldquo;sit&rdquo; and{" "}
          <span dir="rtl" lang="he">מוֹשָׁב</span> &ldquo;seat&rdquo;. Repeated roots often mark a
          motif or tie the lines of a passage together.
        </p>

        <ManualHowTo sectionId="repeated-roots" />

        <h4 className={INFO_HEADING}>Reading a chip</h4>
        <ul className={`mt-1 list-disc space-y-1 pl-5 ${INFO_BODY}`}>
          <li>
            The chip shows the root&apos;s letters (<span dir="rtl" lang="he">ישׁב</span>) and how
            many times it appears.
          </li>
          <li>
            The English label is the meaning the passage uses most: &ldquo;month&rdquo; for{" "}
            <span dir="rtl" lang="he">חֹדֶשׁ</span>, &ldquo;new&rdquo; for{" "}
            <span dir="rtl" lang="he">חָדָשׁ</span>.
          </li>
          <li>
            When two chips look alike, vowels or a short note tell them apart:{" "}
            <span dir="rtl" lang="he">אַל</span> &ldquo;not&rdquo; and{" "}
            <span dir="rtl" lang="he">אֶל</span> &ldquo;to&rdquo;; &ldquo;gather (assemble)&rdquo;
            and &ldquo;gather (glean)&rdquo;.
          </li>
        </ul>

        <h4 className={INFO_HEADING}>What counts as the same root</h4>
        <ul className={`mt-1 list-disc space-y-1 pl-5 ${INFO_NOTE}`}>
          <li>
            Words that only look alike stay apart: <span dir="rtl" lang="he">דָּבָר</span>{" "}
            &ldquo;word&rdquo; and <span dir="rtl" lang="he">דֶּבֶר</span> &ldquo;plague&rdquo;.
          </li>
          <li>
            Small words such as <span dir="rtl" lang="he">כִּי</span> and{" "}
            <span dir="rtl" lang="he">אֵת</span> only match themselves.
          </li>
          <li>
            Proper names of people and places are left out. God&apos;s names are the exception:{" "}
            <span dir="rtl" lang="he">יהוה</span> with <span dir="rtl" lang="he">יָהּ</span>, and{" "}
            <span dir="rtl" lang="he">אֱלֹהִים</span> with <span dir="rtl" lang="he">אֵל</span>.
          </li>
          <li>
            A word written as two (<span dir="rtl" lang="he">אַל־תַּשְׁחֵת</span>) counts once.
          </li>
        </ul>

        <p className={`mt-5 border-t border-gray-200 pt-3 dark:border-gray-700 ${INFO_NOTE}`}>
          Source: root data derived from the{" "}
          <a
            href="https://github.com/openscriptures/HebrewLexicon"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-primary"
          >
            Open Scriptures Hebrew Lexicon
          </a>{" "}
          (Brown-Driver-Briggs lexical index and Strong&apos;s Hebrew Dictionary) and the{" "}
          <a
            href="https://hb.openscriptures.org"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-primary"
          >
            Open Scriptures Hebrew Bible
          </a>{" "}
          morphology, available under CC BY 4.0, with groupings adapted for this site.
        </p>
      </div>
    </div>,
    document.body,
  );

export default RepeatedRootsInfoModal;
