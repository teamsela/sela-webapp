import React from "react";

// The space between the languages: a plain gap (gap-x-8), or the counts, in a
// column of this width with a gap (gap-x-3) on each side.
export const COUNT_COLUMN = "4rem";
export const languageGap = (showsCounts: boolean) => (showsCounts ? `calc(${COUNT_COLUMN} + 1.5rem)` : "2rem");

/**
 * A heading row in parallel, centred on the space between the languages rather
 * than on the box, whose Hebrew side is the narrower. It is as wide as the
 * Hebrew column, the space, and the same width again on the English side.
 */
export const ParallelHeading = React.forwardRef<HTMLDivElement, { className?: string; children: React.ReactNode }>(
  function ParallelHeading({ className = "", children }, ref) {
    return (
      <div ref={ref} className="col-span-full grid grid-cols-[subgrid] overflow-x-clip">
        <div className="col-start-1 w-0 min-w-full">
          <div
            data-parallel-heading
            className={`flex items-center justify-center ${className}`}
            style={{ width: "calc(200% + var(--language-gap))" }}
          >
            {children}
          </div>
        </div>
      </div>
    );
  }
);
