import React, { useEffect, useId, useRef, useState } from "react";

import type { Availability } from "@/lib/toolbarAvailability";

/*
  The tooltip opens below its button. While a tutorial step is showing
  (<html data-tour-open>, set by TourOverlay) it opens above instead: the
  tutorial's bubble sits just below the toolbar, where a tooltip would land.
*/
const ABOVE_IN_TOUR =
  "[html[data-tour-open]_&]:top-auto [html[data-tour-open]_&]:bottom-full [html[data-tour-open]_&]:mt-0 [html[data-tour-open]_&]:mb-3";
const ARROW_ABOVE_IN_TOUR = "[html[data-tour-open]_&]:top-auto [html[data-tour-open]_&]:bottom-[-3px]";

/**
 * `wrap`: let a long name run onto a second line (narrow), instead of one long line.
 * `edge`: the button is at that edge of the passage, so the tooltip opens away from it.
 * Centred it would stick out and, though unseen, let the page scroll sideways.
 */
export const ToolTip = ({ text, reason, show = false, id, wrap = false, edge }: { edge?: "left" | "right"; text: string; reason?: string; show?: boolean; id?: string; wrap?: boolean }) => {
  return (
    <div
      data-tooltip
      id={id}
      className={`absolute ${edge === "left" ? "left-0" : edge === "right" ? "right-0" : "left-1/2 -translate-x-1/2"} top-full z-30 mt-3 ${ABOVE_IN_TOUR} rounded bg-black px-4.5 py-1.5 text-xs text-white pointer-events-none transition-opacity ${reason ? 'w-max max-w-[240px] whitespace-normal text-center' : wrap ? 'w-max max-w-[150px] whitespace-normal text-center leading-4' : 'whitespace-nowrap'} ${show ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
    >
      <span className={`absolute ${edge === "left" ? "left-2" : edge === "right" ? "right-2" : "left-1/2 -translate-x-1/2"} top-[-3px] ${ARROW_ABOVE_IN_TOUR} -z-10 h-2 w-2 rotate-45 rounded-sm bg-black`}></span>
      <span className={reason ? 'font-semibold' : undefined}>{text}</span>
      {reason && <span className="mt-0.5 block text-white/80">{reason}</span>}
    </div>
  )
}

/*
  One toolbar button: an icon (each in the same square, so they line up and
  space evenly), a tooltip with its name, and, when it can't be used, the
  reason. A disabled button still takes clicks so it can show that reason for
  a moment. It is marked aria-disabled and points screen readers at the reason.
*/
export const ToolbarButton = ({
  label,
  availability,
  pressed,
  onClick,
  children,
  dataTour,
  wrapperClassName = "",
  tooltip = true,
  extra,
}: {
  label: string;
  availability?: Availability;
  pressed?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  dataTour?: string;
  wrapperClassName?: string;
  tooltip?: boolean;
  extra?: React.ReactNode;
}) => {
  const enabled = availability?.enabled ?? true;
  const reason = enabled ? undefined : availability?.reason || undefined;
  const [flash, setFlash] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const tipId = useId();

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (enabled) setFlash(false);
  }, [enabled]);

  const handleClick = () => {
    if (enabled) {
      onClick();
      return;
    }
    setFlash(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFlash(false), 2500);
  };

  return (
    <div className={`ClickBlock flex flex-col group relative inline-block items-center justify-center xsm:flex-row ${wrapperClassName}`} data-tour={dataTour}>
      <button
        type="button"
        aria-label={label}
        aria-disabled={enabled ? undefined : true}
        aria-pressed={pressed}
        aria-describedby={reason ? tipId : undefined}
        className={`ClickBlock flex flex-col items-center rounded-md h-9 w-9 justify-center ${enabled ? 'hover:text-primary' : 'cursor-not-allowed'} ${pressed ? 'bg-primary/10 text-primary' : ''}`}
        onClick={handleClick}
      >
        <span className="ClickBlock flex w-full flex-col items-center" style={{ opacity: enabled ? 1 : 0.4 }}>
          {children}
        </span>
      </button>
      {tooltip && <ToolTip text={label} reason={reason} show={flash} id={tipId} />}
      {extra}
    </div>
  );
};
