import { MouseEvent, useContext, useEffect, useState } from "react";
import { MdClose } from "react-icons/md";

import Structure from "./Structure";
import Motif from "./Motif/index";
import Syntax from "./Syntax/index";
import Sounds from "./Sounds";
import Layers from "./Layers";
import { infoPaneLimits, infoPaneWidth } from "@/lib/infoPaneWidth";
import { InfoPaneActionType } from "@/lib/types";
import { FormatContext } from "..";
import { holdPassageWidth } from "../Passage/holdPassageWidth";

const InfoPane = ({
  infoPaneAction,
  setInfoPaneAction,
  draggedWidth,
  setDraggedWidth,
}: {
  infoPaneAction: InfoPaneActionType;
  setInfoPaneAction: (arg: InfoPaneActionType) => void;
  /** The width the user dragged the panel to; null until they do. */
  draggedWidth: number | null;
  setDraggedWidth: (width: number) => void;
}) => {
  const { ctxReadingWidth } = useContext(FormatContext);

  // The panel only opens on a click, so it never renders on the server.
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);

  useEffect(() => {
    const updateViewportWidth = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", updateViewportWidth);
    return () => window.removeEventListener("resize", updateViewportWidth);
  }, []);

  const { min: minWidth, max: maxWidth } = infoPaneLimits(viewportWidth);
  // How wide the passage is when the panel opens. Prose fills the screen here and wraps to fit.
  const [passageWidth] = useState(() => document.querySelector("#selaPassage > *")?.getBoundingClientRect().width);
  const width = infoPaneWidth(viewportWidth, draggedWidth, passageWidth);

  const handleClick = () => {
    setInfoPaneAction(InfoPaneActionType.none);
  };

  const handleResizeStart = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    // Text wider than the usual would wrap anew at every step of the drag.
    const releasePassage = ctxReadingWidth === undefined ? undefined : holdPassageWidth();

    const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      setDraggedWidth(infoPaneWidth(viewportWidth, startWidth - deltaX));
    };

    const handleMouseUp = () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      releasePassage?.();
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
