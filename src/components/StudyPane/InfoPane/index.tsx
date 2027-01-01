import { MouseEvent, useEffect, useState, useLayoutEffect } from "react";
import { MdClose } from "react-icons/md";

import Structure from "./Structure";
import Motif from "./Motif/index";
import Syntax from "./Syntax/index";
import Sounds from "./Sounds";
import Layers from "./Layers";
import { infoPaneLimits, infoPaneWidth, stopAtPassage } from "@/lib/infoPaneWidth";
import { InfoPaneActionType } from "@/lib/types";
import { lockedPassageWidth } from "../Passage/lockedPassageWidth";

const InfoPane = ({
  infoPaneAction,
  setInfoPaneAction,
  draggedWidth,
  setDraggedWidth,
  onWidthChange,
}: {
  infoPaneAction: InfoPaneActionType;
  setInfoPaneAction: (arg: InfoPaneActionType) => void;
  /** The width the user dragged the panel to; null until they do. */
  draggedWidth: number | null;
  setDraggedWidth: (width: number) => void;
  /** Told how wide the panel is, so what floats over the passage stays clear of it. */
  onWidthChange?: (width: number) => void;
}) => {
  // The panel only opens on a click, so it never renders on the server.
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);

  useEffect(() => {
    const updateViewportWidth = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", updateViewportWidth);
    return () => window.removeEventListener("resize", updateViewportWidth);
  }, []);

  const { min: minWidth, max: maxWidth } = infoPaneLimits(viewportWidth);
  const [passageWidth] = useState(lockedPassageWidth);
  const width = infoPaneWidth(viewportWidth, draggedWidth, passageWidth);
  useLayoutEffect(() => onWidthChange?.(width), [width, onWidthChange]);

  const handleClick = () => {
    setInfoPaneAction(InfoPaneActionType.none);
  };

  const handleResizeStart = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    const lockedWidth = lockedPassageWidth();
    // The pointer can run ahead of the panel, over the passage, which shouldn't respond.
    const passageArea = document.querySelector<HTMLElement>("[data-tour='passage-area']");
    if (passageArea) passageArea.style.pointerEvents = "none";
    document.body.style.cursor = "col-resize";

    const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      setDraggedWidth(infoPaneWidth(viewportWidth, stopAtPassage(startWidth - deltaX, viewportWidth, lockedWidth)));
    };

    const handleMouseUp = () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      if (passageArea) passageArea.style.pointerEvents = "";
      document.body.style.cursor = "";
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  return (
    <aside
      data-tour="info-pane"
      className="relative right-0 top-0 flex h-full flex-col overflow-hidden bg-white"
      style={{
        borderColor: "rgb(203 213 225)",
        borderLeftStyle: "solid",
        borderLeftWidth: 2,
        flexShrink: 0,
        minWidth,
        maxWidth,
        width,
      }}
    >
      <div
        className="group absolute left-0 top-0 z-999 flex h-full w-3 cursor-col-resize items-center justify-start"
        onMouseDown={handleResizeStart}
        role="presentation"
        aria-hidden
      >
        {/* Slim drag handle indicator */}
        <div className="h-12 w-1 ml-1 rounded-full bg-bodydark transition-colors group-hover:bg-bodydark2" />
      </div>

      {/* Fixed close button, level with the first heading (whose text is smaller below md) */}
      <button
        className="absolute right-6 top-3.5 md:right-8 md:top-4"
        onClick={handleClick}
        style={{ zIndex: 1000 }} // Keep z-index for the close button
      >
        <MdClose size="24px" />
      </button>

      {/* Scrollable content — kept separate from the aside so the resize handle
          and close button stay static and don't scroll off screen. */}
      <div className="h-full overflow-y-auto">
        {infoPaneAction === InfoPaneActionType.layers && <Layers />}
        {infoPaneAction === InfoPaneActionType.structure && <Structure />}
        {infoPaneAction === InfoPaneActionType.motif && <Motif />}
        {infoPaneAction === InfoPaneActionType.syntax && <Syntax />}
        {infoPaneAction === InfoPaneActionType.sounds && <Sounds />}
      </div>
    </aside>
  );
};
export default InfoPane;
