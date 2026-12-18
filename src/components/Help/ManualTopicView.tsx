"use client";

import React, { useId, useState } from "react";

import AccordionToggleIcon from "@/components/StudyPane/InfoPane/common/AccordionToggleIcon";
import { splitIconTokens, type ManualSection, type ManualTopic } from "@/lib/help/manual";
import ManualIcon from "./ManualIcon";

/** Text with its inline markup drawn: icons, Hebrew (right-to-left) and links. */
export const ManualText = ({ text }: { text: string }) => (
  <>
    {splitIconTokens(text).map((part, i) => {
      if (typeof part === "string") return <React.Fragment key={i}>{part}</React.Fragment>;
      if ("icon" in part) return <ManualIcon key={i} name={part.icon} boxed />;
      if ("he" in part)
        return (
          // <bdi> keeps each Hebrew word in its own direction, so "(בָּא, לֵךְ)" stays in order.
          <bdi key={i} dir="rtl" lang="he" className="text-[1.1em] font-medium text-black dark:text-white">
            {part.he}
          </bdi>
        );
      return (
        <a key={i} href={part.link} target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">
          {part.label}
        </a>
      );
    })}
  </>
);

const LABEL = "text-xs font-semibold uppercase tracking-wide text-primary";
const BODY = "text-sm leading-relaxed text-body dark:text-bodydark";

/** One "How do I...?" topic: steps, what you'll see, good to know, works when. */
export const ManualTopicView = ({ topic, id }: { topic: ManualTopic; id?: string }) => (
  <article
    id={id}
    data-manual-topic={topic.id}
    className="rounded-lg border border-stroke p-4 dark:border-strokedark"
  >
    <h5 className="flex items-center gap-2 text-base font-semibold text-black dark:text-white">
      {topic.icon && <ManualIcon name={topic.icon} />}
      <span>{topic.title}</span>
    </h5>

    {topic.summary && (
      <p className={`mt-2 ${BODY}`}>
        <ManualText text={topic.summary} />
      </p>
    )}

    {topic.steps && topic.steps.length > 0 && (
      <ol className={`mt-2 list-decimal space-y-1.5 pl-5 ${BODY}`}>
        {topic.steps.map((step) => (
          <li key={step}>
            <ManualText text={step} />
          </li>
        ))}
      </ol>
    )}

    {topic.result && (
      <div className="mt-3">
        <p className={LABEL}>You&apos;ll see</p>
        <p className={`mt-0.5 ${BODY}`}>
          <ManualText text={topic.result} />
        </p>
      </div>
    )}

    {topic.details && topic.details.length > 0 && (
      <div className="mt-3 rounded-md bg-gray-2 px-3 py-2 dark:bg-meta-4">
        <p className={LABEL}>Good to know</p>
        <ul className={`mt-1 list-disc space-y-1 pl-5 ${BODY}`}>
          {topic.details.map((d) => (
            <li key={d}>
              <ManualText text={d} />
            </li>
          ))}
        </ul>
      </div>
    )}

    {topic.needs && (
      <p className="mt-3 text-xs leading-relaxed text-body dark:text-bodydark">
        <span className="font-semibold text-black dark:text-white">Works when: </span>
        <ManualText text={topic.needs} />
      </p>
    )}
  </article>
);

const BLOCK_HEADING = "text-base font-semibold text-primary";

const Bullets = ({ items }: { items: string[] }) => (
  <ul className={`mt-1.5 list-disc space-y-1 pl-5 ${BODY}`}>
    {items.map((item) => (
      <li key={item}>
        <ManualText text={item} />
      </li>
    ))}
  </ul>
);

/**
 * Longer background, folded away so the section stays short. Drawn as a section of its own
 * (same heading style as "Why it matters"), well above the source line, so it isn't read as
 * part of the credits.
 */
const AdditionalNotes = ({ items }: { items: string[] }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <section className="rounded-lg border border-stroke px-4 py-3 dark:border-strokedark">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={id}
        className={`flex w-full items-center justify-between gap-2 text-left ${BLOCK_HEADING} focus:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
      >
        Additional notes
        <AccordionToggleIcon isOpen={open} className="shrink-0" />
      </button>
      {open && (
        <div id={id}>
          <Bullets items={items} />
        </div>
      )}
    </section>
  );
};

/**
 * A whole tool, laid out the same in the manual and in its ⓘ pop-up:
 * what it is, Why it matters, How to use, reference lists, additional notes, source.
 */
export const ManualSectionView = ({
  section,
  topicIdPrefix,
}: {
  section: ManualSection;
  /** Prefix for each topic's element id (so the manual can scroll to it). */
  topicIdPrefix?: string;
}) => (
  <div className="space-y-5" data-manual-section={section.id}>
    {section.intro && section.intro.length > 0 && (
      <div className={`space-y-1.5 rounded-lg bg-gray-2 p-4 dark:bg-meta-4 ${BODY}`}>
        {section.intro.map((p) => (
          <p key={p}>
            <ManualText text={p} />
          </p>
        ))}
      </div>
    )}

    {section.significance && section.significance.length > 0 && (
      <section className="rounded-lg border-l-4 border-primary bg-primary/5 px-4 py-3">
        <h4 className={BLOCK_HEADING}>Why it matters</h4>
        <Bullets items={section.significance} />
      </section>
    )}

    {section.topics.length > 0 && (
      <section>
        <h4 className={BLOCK_HEADING}>How to use</h4>
        <div className="mt-2 space-y-3">
          {section.topics.map((topic) => (
            <ManualTopicView
              key={topic.id}
              topic={topic}
              id={topicIdPrefix ? `${topicIdPrefix}${topic.id}` : undefined}
            />
          ))}
        </div>
      </section>
    )}

    {section.reference?.map((ref) => (
      <section key={ref.heading}>
        <h4 className={BLOCK_HEADING}>{ref.heading}</h4>
        <Bullets items={ref.items} />
      </section>
    ))}

    {section.notes && section.notes.length > 0 && <AdditionalNotes items={section.notes} />}

    {section.source && (
      <p className="border-t border-stroke pt-3 text-xs leading-relaxed text-body dark:border-strokedark dark:text-bodydark">
        <span className="font-semibold text-black dark:text-white">Source: </span>
        <ManualText text={section.source} />
      </p>
    )}
  </div>
);
