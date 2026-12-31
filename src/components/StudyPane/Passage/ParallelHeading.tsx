import React from "react";

// The space between the languages: a plain gap (gap-x-8), or the counts, in a
// column of this width with a gap (gap-x-3) on each side.
export const COUNT_COLUMN = "4rem";
export const languageGap = (showsCounts: boolean) => (showsCounts ? `calc(${COUNT_COLUMN} + 1.5rem)` : "2rem");

/**
 * A heading row in parallel. The text is centred on the space between the
 * languages rather than on the box, whose Hebrew side is the narrower: it gets the
 * width of the Hebrew column, the space, and the same width again on the English side.
 *
 * The row itself runs the whole width. `onEdit` makes all of it a button, laid
 * over the text; while `editing` it is the frame of the text box inside it.
 */
export const ParallelHeading = React.forwardRef<HTMLDivElement, {
  /** Classes for the centred text, and for the full-width row. */
  className?: string;
  rowClassName?: string;
  editing?: boolean;
  onEdit?: () => void;
  /** Attributes for that button: its label, its tutorial target. */
  buttonProps?: React.ButtonHTMLAttributes<HTMLButtonElement> & { [key: `data-${string}`]: string | number };
  children: React.ReactNode;
}>(
  function ParallelHeading({ className = "", rowClassName = "", editing = false, onEdit, buttonProps, children }, ref) {
    // Beside the text box but inside its frame: keep typing.
    const keepTyping = (event: React.MouseEvent<HTMLDivElement>) => {
      event.stopPropagation();
      if (!(event.target instanceof HTMLTextAreaElement)) event.preventDefault();
    };
    return (
      <div
        ref={ref}
        data-heading-frame={editing ? "true" : undefined}
        onMouseDown={editing ? keepTyping : undefined}
        className={`group relative col-span-full grid grid-cols-[subgrid] overflow-x-clip rounded border ${editing ? "cursor-text border-primary" : "border-transparent"} ${onEdit ? "hover:bg-theme active:bg-transparent" : ""} ${rowClassName}`}
      >
        <div className="col-start-1 w-0 min-w-full">
          <div
            data-parallel-heading
            className={`flex items-center justify-center ${className}`}
            style={{ width: "calc(200% + var(--language-gap))" }}
          >
            {children}
          </div>
        </div>
        {onEdit && <button type="button" onClick={onEdit} {...buttonProps} className="absolute inset-0 rounded" />}
      </div>
    );
  }
);
