import Link from "next/link";
import { LuArrowLeft, LuChevronRight, LuCircleCheck, LuClock, LuGraduationCap, LuPlay } from "react-icons/lu";

import type { TutorialStudySummary } from "@/lib/actions";
import { tutorialInfo } from "@/lib/tutorials/catalog";

/*
  The dashboard's Tutorials page: a card for each tutorial, and on clicking
  one, its own view (?t=<id>): what it is, how long it takes, what it covers
  and Start.
*/

const card =
  "rounded-sm border border-stroke bg-white shadow-default dark:border-strokedark dark:bg-boxdark";
export const tutorialHref = (id: string) => `/study/${id.replace(/^rec_/, "")}/view`;

const Duration = ({ text }: { text: string }) =>
  text ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
      <LuClock size={15} aria-hidden />
      {text}
    </span>
  ) : null;

export const TutorialList = ({ tutorials }: { tutorials: TutorialStudySummary[] }) => {
  if (tutorials.length === 0) {
    return <p className={`${card} px-5 py-5 text-body sm:px-7.5`}>No tutorials yet.</p>;
  }
  return (
    <ul className="flex flex-col gap-4">
      {tutorials.map((t) => {
        const info = tutorialInfo(t);
        return (
          <li key={t.id}>
            <Link
              href={`/dashboard/tutorials?t=${encodeURIComponent(t.id)}`}
              className={`${card} group flex items-center gap-4 px-5 py-4 transition hover:border-primary sm:px-7.5`}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <LuGraduationCap size={22} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold text-black dark:text-white">{info.title}</span>
                <span className="block text-sm text-body">
                  {[info.passage, info.summary].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="hidden sm:inline-flex">
                <Duration text={info.duration} />
              </span>
              <LuChevronRight size={20} aria-hidden className="shrink-0 text-body transition group-hover:text-primary" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

export const TutorialDetail = ({ tutorial }: { tutorial: TutorialStudySummary }) => {
  const info = tutorialInfo(tutorial);
  return (
    <div className="flex flex-col gap-4">
      <Link href="/dashboard/tutorials" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-body hover:text-primary">
        <LuArrowLeft size={16} aria-hidden />
        All tutorials
      </Link>
      <article className={`${card} px-5 py-6 sm:px-7.5`} aria-labelledby="tutorial-title">
        <header className="flex flex-col-reverse gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 id="tutorial-title" className="text-2xl font-semibold text-black dark:text-white">
              {info.title}
            </h3>
            {info.passage && <p className="mt-1 text-body">{info.passage}</p>}
          </div>
          <Duration text={info.duration} />
        </header>

        {info.description && <p className="mt-4 max-w-3xl leading-relaxed text-body">{info.description}</p>}

        {info.covers.length > 0 && (
          <section className="mt-6" aria-labelledby="tutorial-covers">
            <h4 id="tutorial-covers" className="mb-3 text-base font-bold text-black dark:text-white">
              What you’ll learn
            </h4>
            <ul className="grid gap-x-8 gap-y-2.5 md:grid-cols-2">
              {info.covers.map((c) => (
                <li key={c.topic} className="flex items-start gap-2.5 leading-relaxed">
                  <LuCircleCheck size={18} aria-hidden className="mt-1 shrink-0 text-primary" />
                  <span className="text-body">
                    <span className="font-semibold text-black dark:text-white">{c.topic}:</span> {c.detail}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-8 flex justify-end">
          <Link
            href={tutorialHref(tutorial.id)}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-base font-medium text-white hover:bg-opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <LuPlay size={18} aria-hidden />
            Start tutorial
          </Link>
        </div>
      </article>
    </div>
  );
};
