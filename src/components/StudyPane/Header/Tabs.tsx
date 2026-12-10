'use client';

import React from "react";

import { InfoPaneActionType } from "@/lib/types";

export const Tabs = ({
  setInfoPaneAction,
  infoPaneAction,
  compact = false,
}: {
  setInfoPaneAction: (arg: InfoPaneActionType) => void;
  infoPaneAction: InfoPaneActionType;
  /** Tablets: smaller tabs, still 40px tall for touch. */
  compact?: boolean;
}) => {
  
  const activeClasses = "bg-primary text-white dark:text-white";
  const inactiveClasses = "dark:bg-meta-4 text-black dark:text-white";

  const handleClick = (actionType : InfoPaneActionType) => {
    if (infoPaneAction != actionType) {
      setInfoPaneAction(actionType);
    } else {
      setInfoPaneAction(InfoPaneActionType.none);
    }
  }

  return (
    <div className="flex items-center rounded-full">
      <button
        className={`inline-flex rounded-l-full border border-primary font-medium text-black dark:border-strokedark hover:border-primary hover:bg-primary hover:text-white dark:text-white dark:hover:border-primary ${compact ? "min-h-[40px] items-center px-3 text-sm" : "sm:px-4 sm:py-[6px]"}
          ${
            infoPaneAction === InfoPaneActionType.layers ? activeClasses : inactiveClasses
          }`}
        onClick={() => handleClick(InfoPaneActionType.layers)}
        data-tour="tab-layer"
      >
        Layer
      </button>
      <button
        className={`inline-flex border-y border-primary font-medium text-black dark:border-strokedark hover:border-primary hover:bg-primary hover:text-white dark:text-white dark:hover:border-primary ${compact ? "min-h-[40px] items-center px-3 text-sm" : "sm:px-4 sm:py-[6px]"}
          ${
            infoPaneAction === InfoPaneActionType.structure ? activeClasses : inactiveClasses
          }`}
        onClick={() => handleClick(InfoPaneActionType.structure)}
        data-tour="tab-structure"
      >
        Structure
      </button>
      <button
        className={`inline-flex border border-primary font-medium text-black dark:border-strokedark hover:border-primary hover:bg-primary hover:text-white dark:text-white dark:hover:border-primary ${compact ? "min-h-[40px] items-center px-3 text-sm" : "sm:px-4 sm:py-[6px]"}
          ${
            infoPaneAction === InfoPaneActionType.motif ? activeClasses : inactiveClasses
          }`}
        onClick={() => handleClick(InfoPaneActionType.motif)}
        data-tour="tab-motif"
      >
        Motif
      </button>
      <button
        className={`inline-flex border-y border-primary font-medium text-black dark:border-strokedark hover:border-primary hover:bg-primary hover:text-white dark:text-white dark:hover:border-primary ${compact ? "min-h-[40px] items-center px-3 text-sm" : "sm:px-4 sm:py-[6px]"}
          ${
            infoPaneAction === InfoPaneActionType.syntax ? activeClasses : inactiveClasses
          }`}
        onClick={() => handleClick(InfoPaneActionType.syntax)}
        data-tour="tab-syntax"
      >
        Syntax
      </button>
      <button
        className={`inline-flex rounded-r-full border border-primary font-medium text-black dark:border-strokedark hover:border-primary hover:bg-primary hover:text-white dark:text-white dark:hover:border-primary ${compact ? "min-h-[40px] items-center px-3 text-sm" : "sm:px-4 sm:py-[6px]"}
          ${
            infoPaneAction === InfoPaneActionType.sounds ? activeClasses : inactiveClasses
          }`}
        onClick={() => handleClick(InfoPaneActionType.sounds)}
        data-tour="tab-sounds"
      >
        Sounds
      </button>
    </div>
  );
};

export default Tabs;
