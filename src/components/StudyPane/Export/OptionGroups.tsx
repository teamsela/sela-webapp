import type { ReactNode } from "react";

import type { Shown } from "@/lib/export/study";
import type { ColourMark, LetterStyle } from "@/lib/export/letters";
import type { WordBorders } from "@/lib/export/model";
import { Group, LETTER_STYLES, Section, Segmented, Toggle, summaryOf } from "./controls";
import ColourNames, { type Drafts } from "./ColourNames";

/*
  The option groups every output shares, so Table, Print / PDF and Slides
  offer the same choices in the same places: Layers, Show, Colours, Layout.
  Only Layout differs (each output's own page or slide settings).
*/

type Accordion = { id: string; open: boolean; onToggle: () => void };
type Setting<T> = { value: T; set: (v: T) => void };

export const SHOW: { value: Shown; label: string }[] = [
  { value: "both", label: "Hebrew + gloss" },
  { value: "hebrew", label: "Hebrew" },
  { value: "gloss", label: "Gloss" },
];

export const ShowGroup = ({ group, words, pointed, titles, stropheNotes, layerNotes, boxes }: {
  group: Accordion;
  words: Setting<Shown>;
  pointed: Setting<boolean>;
  titles: Setting<boolean>;
  /** Notes (not for a figure). */
  stropheNotes?: Setting<boolean>;
  layerNotes?: Setting<boolean>;
  /** Uniform boxes and indents (in the table, indents only). */
  boxes: Setting<boolean> & { label: string };
}) => (
  <Group
    {...group}
    icon="show"
    label="Show"
    summary={summaryOf(
      SHOW.find((o) => o.value === words.value)?.label,
      pointed.value ? "Pointed" : "Unpointed",
      titles.value && "Titles",
      (stropheNotes?.value || layerNotes?.value) && "Notes",
      boxes.value && boxes.label
    )}
  >
    <Segmented label="Words" value={words.value} onChange={words.set} options={SHOW} />
    <div className="flex flex-col">
      <Toggle label="Vowel points" checked={pointed.value} onChange={pointed.set} />
      <Toggle label="Titles" checked={titles.value} onChange={titles.set} />
      {stropheNotes && <Toggle label="Strophe notes" checked={stropheNotes.value} onChange={stropheNotes.set} />}
      {layerNotes && <Toggle label="Layer notes" checked={layerNotes.value} onChange={layerNotes.set} />}
      <Toggle label={boxes.label} checked={boxes.value} onChange={boxes.set} />
    </div>
  </Group>
);

export const ColoursGroup = ({ group, colours, highlights, marks, letterStyle, wordBorders, outlineMark, marksOnly, names, keyed }: {
  group: Accordion;
  colours: Setting<boolean>;
  highlights: Setting<boolean>;
  marks: Setting<"colour" | "letters">;
  letterStyle: Setting<LetterStyle>;
  /** Word outlines as boxes or underlines (the table only). */
  wordBorders?: Setting<WordBorders>;
  /** The mark, when outlines are marks. */
  outlineMark?: Setting<"dot" | "asterisk">;
  /** Outlines can only be marks (Google Docs). */
  marksOnly?: boolean;
  names: { colours: (ColourMark & { letter?: string })[]; drafts: Drafts; setDrafts: (f: (d: Drafts) => Drafts) => void; onSpot: (id: string | null) => void };
  /** Whether any colour has a name (and so the output has a key). */
  keyed: boolean;
}) => {
  const on = colours.value || highlights.value;
  return (
    <Group
      {...group}
      icon="colours"
      label="Colours"
      summary={
        on
          ? summaryOf(
              colours.value && highlights.value ? "Colours and highlights" : colours.value ? "Colours" : "Highlights",
              marks.value === "letters" ? "as letters" : "in colour",
              keyed ? "with key" : "no key"
            )
          : "Off"
      }
    >
      <div className="flex flex-col">
        <Toggle label="Colours" checked={colours.value} onChange={colours.set} />
        <Toggle label="Motif & syntax highlights" checked={highlights.value} onChange={highlights.set} />
      </div>
      {on && (
        <>
          <Section label="Show as">
            <Segmented label="Show colours as" value={marks.value} onChange={marks.set} options={[{ value: "colour", label: "Colour" }, { value: "letters", label: "Letters" }]} />
            {marks.value === "letters" && <Segmented label="Letters" value={letterStyle.value} onChange={letterStyle.set} options={LETTER_STYLES} />}
            {marks.value === "colour" && wordBorders && !marksOnly && (
              <Segmented label="Word outlines" value={wordBorders.value} onChange={wordBorders.set} options={[{ value: "box", label: "Boxes" }, { value: "underline", label: "Underlines" }, { value: "mark", label: "Marks" }]} />
            )}
            {marks.value === "colour" && wordBorders && outlineMark && (marksOnly || wordBorders.value === "mark") && (
              <>
                <Segmented label="Outline mark" value={outlineMark.value} onChange={outlineMark.set} options={[{ value: "dot", label: "\u25CF Dot" }, { value: "asterisk", label: "* Asterisk" }]} />
                <span className="text-xs leading-snug text-body dark:text-bodydark">
                  {marksOnly ? "Google Docs can't colour an underline or box a word, so an outlined word gets a raised mark in its outline's colour, and keeps its own text colour." : "A raised mark after each outlined word, in the outline's colour."}
                </span>
              </>
            )}
          </Section>
          <Section label="Key">
            <ColourNames colours={names.colours} drafts={names.drafts} setDrafts={names.setDrafts} onSpot={names.onSpot} />
          </Section>
        </>
      )}
    </Group>
  );
};

/** The output's own settings, ending with the attribution switch every output has. */
export const LayoutGroup = ({ group, summary, credit, children }: { group: Accordion; summary: string; credit: Setting<boolean>; children: ReactNode }) => (
  <Group {...group} icon="layout" label="Layout" summary={summaryOf(summary, credit.value && "Attributed to Sela")}>
    {children}
    <Toggle label="Attribute Sela" hint="Adds “Prepared with Sela.”" checked={credit.value} onChange={credit.set} />
  </Group>
);
