import { useEffect, useMemo, useRef, useState } from "react";

import type { Measure } from "@/lib/export/figure";
import { HEBREW_FONTS, hebrewFontFace, type HebrewFont } from "@/lib/export/slides";
import { applySpotlight } from "./spotlight";
import { pickAt, type LabelPick } from "./LabelPicker";

/*
  The figure as it will come out (the same SVG as the file), scaled to the
  preview, with the colour being named lit up and, while labelling, clicks
  on its words, lines and strophes sent for labelling.
*/

const SPOT_CSS =
  ".sela-fig [data-c]{transition:opacity .15s}" +
  ".sela-fig[data-spot=word] [data-w][data-c]:not(.lit),.sela-fig[data-spot=word] [data-w]:not([data-c]){opacity:.3}" +
  ".sela-fig[data-spot=strophe] rect[data-sw]:not(.lit){opacity:.3}" +
  ".sela-fig .lit>rect:first-child,.sela-fig rect.lit{stroke:#FFC300;stroke-width:2.5}";
const LABELLING_SVG_CSS =
  ".sela-fig.labelling [data-w],.sela-fig.labelling [data-lw],.sela-fig.labelling rect[data-sw]{cursor:pointer}" +
  ".sela-fig.labelling [data-w]:hover>rect:first-child{stroke:#3C50E0;stroke-width:1.5;stroke-dasharray:3 2}" +
  ".sela-fig.labelling rect[data-sw]:hover{stroke:#3C50E0;stroke-dasharray:4 3}";

/** Text widths from the browser, in the figure's fonts (once the Hebrew font has loaded). */
export const useFigureMeasure = (font: HebrewFont): Measure | undefined => {
  const [ready, setReady] = useState(0);
  useEffect(() => {
    if (typeof document === "undefined") return;
    const family = `Sela ${HEBREW_FONTS[font].name}`;
    const style = document.createElement("style");
    style.textContent = hebrewFontFace(font, window.location.origin);
    document.head.appendChild(style);
    let live = true;
    document.fonts
      .load(`16px '${family}'`, "אבג")
      .catch(() => [])
      .then(() => live && setReady((n) => n + 1));
    return () => {
      live = false;
      style.remove();
    };
  }, [font]);
  return useMemo(() => {
    if (!ready || typeof document === "undefined") return undefined;
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return undefined;
    const fam = { hebrew: `'Sela ${HEBREW_FONTS[font].name}', 'Times New Roman', serif`, serif: "'Times New Roman', Times, serif", sans: "Arial, Helvetica, sans-serif" };
    return (text, f, size, style) => {
      ctx.font = `${style?.italic ? "italic " : ""}${style?.bold ? "700 " : ""}${size}px ${fam[f]}`;
      return ctx.measureText(text).width;
    };
  }, [ready, font]);
};

const FigurePreview = ({ svg, width, spot, labelling, onLabel }: { svg: string; width: number; spot: string | null; labelling: boolean; onLabel: (p: LabelPick | null) => void }) => {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => applySpotlight(root.current, spot), [spot, svg]);
  return (
    <div className="mx-auto rounded-lg bg-white p-3 shadow-[0_8px_24px_-8px_rgba(16,24,40,0.18)] ring-1 ring-black/5 sm:p-5" style={{ maxWidth: width * (96 / 72) + 40 }}>
      <style>{SPOT_CSS + LABELLING_SVG_CSS + ".sela-fig svg{display:block;width:100%;height:auto}"}</style>
      {/* figureToSvg escapes all text it writes. */}
      <div
        ref={root}
        className={`sela-fig${labelling ? " labelling" : ""}`}
        onClick={(e) => labelling && onLabel(pickAt(e.target as Element, e.clientX, e.clientY))}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  );
};

export default FigurePreview;
