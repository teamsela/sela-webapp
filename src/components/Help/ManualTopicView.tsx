import React from "react";

import { splitIconTokens, type ManualSection, type ManualTopic } from "@/lib/help/manual";
import ManualIcon from "./ManualIcon";

/** Text with its {{icon}} tokens drawn as small button icons. */
export const ManualText = ({ text }: { text: string }) => (
  <>
    {splitIconTokens(text).map((part, i) =>
      typeof part === "string" ? (
        <React.Fragment key={i}>{part}</React.Fragment>
      ) : (
        <ManualIcon key={i} name={part.icon} boxed />
      ),
    )}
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
    <h4 className="flex items-center gap-2 text-base font-semibold text-black dark:text-white">
      {topic.icon && <ManualIcon name={topic.icon} />}
      <span>{topic.title}</span>
    </h4>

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

/** A whole section: its short intro, then each topic. */
export const ManualSectionView = ({
  section,
  topicIdPrefix,
}: {
  section: ManualSection;
  /** Prefix for each topic's element id (so the manual can scroll to it). */
  topicIdPrefix?: string;
}) => (
  <div className="space-y-3">
    {section.intro && section.intro.length > 0 && (
      <div className={`space-y-1.5 rounded-lg bg-gray-2 p-4 dark:bg-meta-4 ${BODY}`}>
        {section.intro.map((p) => (
          <p key={p}>
            <ManualText text={p} />
          </p>
        ))}
      </div>
    )}
    {section.topics.map((topic) => (
      <ManualTopicView
        key={topic.id}
        topic={topic}
        id={topicIdPrefix ? `${topicIdPrefix}${topic.id}` : undefined}
      />
    ))}
  </div>
);
