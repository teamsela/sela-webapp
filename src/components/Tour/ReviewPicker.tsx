import { LuChevronDown, LuChevronUp, LuFlag, LuListChecks } from "react-icons/lu";

import { Z } from "./tourMeasure";

/*
  Reviewing the tutorial after its end: the list of its tasks, to go to any
  one and try it again. On the closing card (ReviewList), then, while a
  task is being reviewed, folded into the bottom right corner (ReviewCorner)
  to go to another task, or back to the end, without working through the
  rest.
*/

/** How far up the review button sits: above the study footer (and its copyright line). */
const REVIEW_BUTTON_BOTTOM = 72;
/** The room it takes above the footer, kept free by the tutorial bubble's bottom corners. */
export const REVIEW_BUTTON_ROOM = 52;

export type ReviewItem = { index: number; label: string };

export const ReviewList = ({ items, onPick, current }: { items: ReviewItem[]; onPick: (index: number) => void; current?: number }) => (
  <ol className="flex flex-col gap-1" aria-label="Tasks">
    {items.map((it, n) => {
      const here = it.index === current;
      return (
        <li key={it.index}>
          <button
            type="button"
            onClick={() => onPick(it.index)}
            aria-current={here ? "step" : undefined}
            className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              here ? "bg-primary/10 text-primary" : "text-black hover:bg-primary/5 hover:text-primary dark:text-white"
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${
                here ? "bg-primary text-white" : "bg-primary/10 text-primary"
              }`}
              aria-hidden
            >
              {n + 1}
            </span>
            <span className="min-w-0 flex-1">{it.label}</span>
          </button>
        </li>
      );
    })}
  </ol>
);

export const ReviewCorner = ({
  items,
  current,
  open,
  onToggle,
  onPick,
  onEnd,
  phone = false,
}: {
  items: ReviewItem[];
  current: number;
  open: boolean;
  onToggle: () => void;
  onPick: (index: number) => void;
  onEnd: () => void;
  phone?: boolean;
}) => (
  <div
    // Part of the tutorial: clicks here are never blocked.
    data-tour-ui
    className="fixed flex flex-col items-end gap-2"
    style={{
      zIndex: Z + 2,
      right: phone ? 8 : 16,
      ...(phone
        ? { top: (document.getElementById("selaHeader")?.getBoundingClientRect().bottom ?? 112) + 8 }
        : { bottom: REVIEW_BUTTON_BOTTOM }),
    }}
  >
    {open && (
      <div
        id="tour-review-list"
        role="dialog"
        aria-label="Review orientation"
        className={`w-[300px] rounded-2xl border border-slate-300 bg-white p-3 text-base shadow-[0_24px_48px_-12px_rgba(15,23,42,0.35),0_4px_12px_rgba(15,23,42,0.12)] dark:border-strokedark dark:bg-gray-900 ${phone ? "order-last" : ""}`}
      >
        <p className="px-2.5 pb-2 pt-1 text-[13px] font-semibold uppercase tracking-wide text-body dark:text-bodydark">Go to a task</p>
        <div className="max-h-[50vh] overflow-y-auto">
          <ReviewList items={items} onPick={onPick} current={current} />
        </div>
        <button
          type="button"
          onClick={onEnd}
          className="mt-2 flex w-full items-center gap-3 rounded-lg border-t border-stroke px-2.5 pb-1 pt-3 text-left font-medium text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-strokedark"
        >
          <LuFlag size={18} aria-hidden className="mx-[3px]" />
          Go to the end
        </button>
      </div>
    )}
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="tour-review-list"
      className="flex items-center gap-2 rounded-full border border-primary/40 bg-white py-2 pl-3.5 pr-3 text-sm font-medium text-primary shadow-default transition hover:bg-primary hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-boxdark"
    >
      <LuListChecks size={17} aria-hidden />
      Review orientation
      {open === !phone ? <LuChevronDown size={16} aria-hidden /> : <LuChevronUp size={16} aria-hidden />}
    </button>
  </div>
);
