import Link from "next/link";
import { LuChevronDown, LuCircleCheck, LuClock, LuGraduationCap, LuPlay } from "react-icons/lu";

import type { TutorialStudySummary } from "@/lib/actions";
import { tutorialInfo } from "@/lib/tutorials/catalog";

/*
  The dashboard's Tutorials page: a card for each tutorial. One is open at a
  time, the first by default (or the one in ?t=<id>), showing what it is,
  how long it takes, what it covers (in order, down one column then the next), and Start. Clicking a closed
  card opens it.
*/

const card = "rounded-sm border border-stroke bg-white shadow-default dark:border-strokedark dark:bg-boxdark";
export const tutorialHref = (id: string) => `/study/${id.replace(/^rec_/, "")}/view`;

const Duration = ({ text }: { text: string }) =>
  text ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
      <LuClock size={15} aria-hidden />
      {text}
    </span>
  ) : null;

const Header = ({ tutorial, open }: { tutorial: TutorialStudySummary; open: boolean }) => {
  const info = tutorialInfo(tutorial);
  return (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <LuGraduationCap size={22} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span id={`tutorial-${tutorial.id}`} className={`block font-semibold text-black dark:text-white ${open ? "text-2xl" : "text-lg"}`}>
          {info.title}
        </span>
        <span className="block text-sm text-body">{[info.passage, open ? "" : info.summary].filter(Boolean).join(" · ")}</span>
      </span>
      <span className="hidden sm:inline-flex">
        <Duration text={info.duration} />
      </span>
      {!open && <LuChevronDown size={20} aria-hidden className="shrink-0 text-body transition group-hover:text-primary" />}
    </>
  );
};

const Details = ({ tutorial }: { tutorial: TutorialStudySummary }) => {
  const info = tutorialInfo(tutorial);
  return (
    <div className="border-t border-stroke px-5 pb-6 pt-5 dark:border-strokedark sm:px-7.5">
      <span className="mb-4 inline-flex sm:hidden">
        <Duration text={info.duration} />
      </span>
      {info.description && <p className="max-w-3xl leading-relaxed text-body">{info.description}</p>}
      {info.covers.length > 0 && (
        <section className="mt-6" aria-labelledby={`covers-${tutorial.id}`}>
          <h4 id={`covers-${tutorial.id}`} className="mb-3 text-base font-bold text-black dark:text-white">
            What you’ll learn about
          </h4>
          {/* Two columns on wider screens, read down the first column, then the second. */}
          <ol className="flex flex-col gap-2.5 md:grid md:grid-flow-col md:grid-rows-3 md:gap-x-10">
            {info.covers.map((c) => (
              <li key={c.topic} className="flex items-start gap-2.5 leading-relaxed">
                <LuCircleCheck size={18} aria-hidden className="mt-1 shrink-0 text-primary" />
                <span className="text-body">
                  <span className="font-semibold text-black dark:text-white">{c.topic}:</span> {c.detail}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <div className="mt-8 flex justify-end">
        <Link
          href={tutorialHref(tutorial.id)}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-base font-medium text-white hover:bg-opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <LuPlay size={18} aria-hidden />
          Start orientation
        </Link>
      </div>
    </div>
  );
};

export const TutorialsLibrary = ({ tutorials, openId }: { tutorials: TutorialStudySummary[]; openId?: string }) => {
  if (tutorials.length === 0) {
    return <p className={`${card} px-5 py-5 text-body sm:px-7.5`}>No tutorials yet.</p>;
  }
  const openOne = tutorials.find((t) => t.id === openId) ?? tutorials[0];
  return (
    <ul className="flex flex-col gap-4">
      {tutorials.map((t) => {
        const open = t.id === openOne.id;
        return (
          <li key={t.id}>
            {open ? (
              <article className={card} aria-labelledby={`tutorial-${t.id}`}>
                <div className="flex items-center gap-4 px-5 py-5 sm:px-7.5">
                  <Header tutorial={t} open />
                </div>
                <Details tutorial={t} />
              </article>
            ) : (
              <Link
                href={`/dashboard/tutorials?t=${encodeURIComponent(t.id)}`}
                aria-expanded={false}
                className={`${card} group flex items-center gap-4 px-5 py-4 transition hover:border-primary sm:px-7.5`}
              >
                <Header tutorial={t} open={false} />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
};
