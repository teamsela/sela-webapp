import { useEffect, useRef, useState } from "react";

import { applySpotlight } from "./spotlight";
import { LABELLING_CSS, pickAt, type LabelPick } from "./LabelPicker";

/*
  The print page at its real width (in an isolated frame, with the print
  styles), scaled down to fit the preview area.
*/

const PrintPreview = ({ html, pageWidthIn, spot = null, labelling = false, onPick }: {
  html: string; pageWidthIn: number; spot?: string | null;
  /** Labelling: a click on a word, line, strophe or stanza is sent to onPick (at the click, on the screen). */
  labelling?: boolean; onPick?: (p: LabelPick | null) => void;
}) => {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  // Light up the colour being named; again whenever the page reloads.
  const spotRef = useRef(spot);
  spotRef.current = spot;
  useEffect(() => applySpotlight(frame.current?.contentDocument?.body ?? null, spot), [spot]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // Labelling: clicks in the page (its document is ours: same origin, no scripts of its own).
  const pickRef = useRef({ labelling, onPick, scale: 1 });
  const wire = () => {
    const doc = frame.current?.contentDocument;
    if (!doc?.body) return;
    let style = doc.getElementById("sela-labelling");
    if (!style) {
      style = doc.createElement("style");
      style.id = "sela-labelling";
      style.textContent = LABELLING_CSS("body.labelling");
      doc.head.appendChild(style);
      doc.addEventListener("click", (e) => {
        const { labelling: on, onPick: send, scale: k } = pickRef.current;
        if (!on || !send) return;
        const r = frame.current!.getBoundingClientRect();
        send(pickAt(e.target as Element, r.left + e.clientX * k, r.top + e.clientY * k));
      });
    }
    doc.body.classList.toggle("labelling", pickRef.current.labelling);
  };
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const frameW = Math.round(pageWidthIn * 96 + 48); // the page plus its grey surround
  const scale = size.w ? Math.min(1, size.w / frameW) : 1;
  pickRef.current = { labelling, onPick, scale };
  useEffect(wire, [labelling]);
  return (
    <div ref={box} className="relative h-full min-h-[480px] w-full overflow-hidden">
      <iframe
        ref={frame}
        onLoad={() => {
          applySpotlight(frame.current?.contentDocument?.body ?? null, spotRef.current);
          wire();
        }}
        // Transparent around the page, so it sits on the panel's dotted canvas.
        title="Print preview"
        srcDoc={html}
        sandbox="allow-same-origin"
        style={{ width: frameW, height: (size.h || 480) / scale, transform: `scale(${scale})`, transformOrigin: "top left", border: 0, background: "transparent" }}
      />
    </div>
  );
};

export default PrintPreview;
