"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { IconX } from "@tabler/icons-react";
import AccordionToggleIcon from "../common/AccordionToggleIcon";
import { INFO_BODY, INFO_HEADING, INFO_NOTE, InfoTitle } from "../common/infoModalStyles";

const REPEATED_ROOTS_INFO_TITLE_ID = "repeated-roots-info-title";

// Reference popup describing what Repeated Roots finds and the ways to select or color
// the words. Portaled to document.body so it overlays the whole study view (same format as the
// Pausal Forms and Accent Levels info popups).
const He = ({ children }: { children: React.ReactNode }) => (
  <span dir="rtl" lang="he">
    {children}
  </span>
);

// The grouping and labelling decisions behind the chips, for readers who want them; kept out of
// the main text so it stays short (see scripts/roots/README.md and docs/sdbh-root-link-review.md).
const AdditionalNotes = () => {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-5 border-t border-gray-200 pt-3 dark:border-gray-700">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="repeated-roots-notes"
        className="flex items-center gap-2 text-sm font-semibold text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <AccordionToggleIcon isOpen={open} className="h-2.5 w-3.5" />
        Additional notes
      </button>
      {open && (
        <ul id="repeated-roots-notes" className={`mt-2 list-disc space-y-1.5 pl-5 ${INFO_NOTE}`}>
          <li>
            <strong>Grouped by meaning.</strong> Homonyms stay apart (<He>דָּבָר</He> &ldquo;word&rdquo;,{" "}
            <He>דֶּבֶר</He> &ldquo;plague&rdquo;), and so do words whose meanings are unrelated, even when
            dictionaries trace them to one root.
          </li>
          <li>
            <strong>One word, several spellings.</strong> Other spellings of a word join it (<He>קוֹבַע</He>{" "}
            / <He>כּוֹבַע</He> &ldquo;helmet&rdquo;), as do forms of one root with a weak letter or a
            doubled letter and the same meaning (<He>חבה</He> / <He>חבא</He> &ldquo;hide&rdquo;,{" "}
            <He>עול</He> / <He>עולל</He>). Words spelled completely differently are not one root.
          </li>
          <li>
            <strong>Aramaic.</strong> An Aramaic word joins the same Hebrew word (<He>צְלֵם</He> /{" "}
            <He>צֶלֶם</He> &ldquo;image&rdquo;) and keeps its own English label. Aramaic synonyms from
            another root stay apart (<He>בַּר</He> / <He>בֵּן</He> &ldquo;son&rdquo;).
          </li>
          <li>
            <strong>Names</strong> (people, places, peoples, months) match only the same name. One
            name&apos;s Hebrew and Aramaic forms and its long and short spellings count as one (
            <He>יְהוֹנָתָן</He> / <He>יוֹנָתָן</He> &ldquo;Jonathan&rdquo;); different names that English
            spells alike stay apart (<He>חָם</He> / <He>הָם</He> &ldquo;Ham&rdquo;). English names use
            common modern spellings (Joshua, Absalom).
          </li>
          <li>
            <strong>Chip letters.</strong> Hebrew and Aramaic chips show bare letters; vowels appear
            only to tell two chips with the same letters apart.
          </li>
          <li>
            <strong>English labels</strong> are reviewed plain English for the word the passage uses
            most, without &ldquo;to&rdquo; on verbs, and never show Hebrew.
          </li>
        </ul>
      )}
    </div>
  );
};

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
          Use this tool to find words in the passage that share a Hebrew <em>root</em>: a verb
          together with the nouns and other words built from it, such as{" "}
          <span dir="rtl" lang="he">יָשַׁב</span> &ldquo;sit&rdquo; and{" "}
          <span dir="rtl" lang="he">מוֹשָׁב</span> &ldquo;seat&rdquo;. Repeated roots often mark a
          motif or tie the lines of a passage together.
        </p>
        <p className={`mt-4 ${INFO_BODY}`}>
          Words are grouped by shared meaning. Words that only look alike stay separate, such as{" "}
          <span dir="rtl" lang="he">דָּבָר</span> &ldquo;word&rdquo; and{" "}
          <span dir="rtl" lang="he">דֶּבֶר</span> &ldquo;plague&rdquo;. Small words such as{" "}
          <span dir="rtl" lang="he">כִּי</span> and <span dir="rtl" lang="he">אֵת</span> are only
          matched with the same word.
        </p>
        <p className={`mt-4 ${INFO_BODY}`}>
          Proper names of people and places are matched only with the same name, so{" "}
          <span dir="rtl" lang="he">עֲזַרְיָה</span> &ldquo;Azariah&rdquo; is not grouped with{" "}
          <span dir="rtl" lang="he">עֵזֶר</span> &ldquo;help&rdquo;. God&apos;s names are grouped: <span dir="rtl" lang="he">יהוה</span> and its short form{" "}
          <span dir="rtl" lang="he">יָהּ</span> count as one (Yahweh), and{" "}
          <span dir="rtl" lang="he">אֱלֹהִים</span> with <span dir="rtl" lang="he">אֵל</span> as
          another (God). A word written as two words, such as{" "}
          <span dir="rtl" lang="he">אַל־תַּשְׁחֵת</span>, counts once.
        </p>

        <h4 className={INFO_HEADING}>
          Double-Click a Word
        </h4>
        <p className={`mt-1 ${INFO_BODY}`}>
          Double-click any word in the passage to select every word from the same root. Double-click
          it again to deselect them. You can then color the selection with the toolbar.
        </p>

        <h4 className={INFO_HEADING}>
          Root Chips
        </h4>
        <p className={`mt-1 ${INFO_BODY}`}>
          Each chip is one root that appears more than once in the passage, with the number of
          times it appears. Click a chip to select all of its words. The chip shows the
          root&apos;s letters without vowels (<span dir="rtl" lang="he">ישׁב</span>), standing for
          the whole family of words built on it. Hover over a chip to see a typical word from the
          family and its meaning (<span dir="rtl" lang="he">יָשַׁב</span> &ldquo;sit&rdquo;). When two chips
          in a passage have the same letters, they show their vowels:{" "}
          <span dir="rtl" lang="he">אַל</span> &ldquo;not&rdquo; and{" "}
          <span dir="rtl" lang="he">אֶל</span> &ldquo;to&rdquo;. The English label names the word of
          the family that the passage uses most: a chapter full of{" "}
          <span dir="rtl" lang="he">חֹדֶשׁ</span> reads &ldquo;month&rdquo;, while one with{" "}
          <span dir="rtl" lang="he">חָדָשׁ</span> reads &ldquo;new&rdquo;. In English,
          when two different roots share a meaning in the same passage, a short note tells them
          apart: &ldquo;gather (assemble)&rdquo; and &ldquo;gather (glean)&rdquo;.
        </p>

        <h4 className={INFO_HEADING}>
          Smart Highlight
        </h4>
        <p className={`mt-1 ${INFO_BODY}`}>
          Click Smart Highlight to color every repeated root at once, each root in its own color.
          Click it again to clear the highlight.
        </p>

        <AdditionalNotes />

        <p className={`mt-3 ${INFO_NOTE}`}>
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
          morphology, available under CC BY 4.0, with groupings adapted for this site. English
          spellings of names follow{" "}
          <a
            href="https://github.com/STEPBible/STEPBible-Data"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-primary"
          >
            STEPBible.org
          </a>{" "}
          (TBESH, CC BY 4.0).
        </p>
      </div>
    </div>,
    document.body,
  );

export default RepeatedRootsInfoModal;
