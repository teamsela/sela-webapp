import { useEffect, useRef, useState } from "react";

/*
  The print page at its real width (in an isolated frame, with the print
  styles), scaled down to fit the preview area.
*/

const PrintPreview = ({ html, pageWidthIn }: { html: string; pageWidthIn: number }) => {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const frameW = Math.round(pageWidthIn * 96 + 48); // the page plus its grey surround
  const scale = size.w ? Math.min(1, size.w / frameW) : 1;
  return (
    <div ref={box} className="relative h-full min-h-[480px] w-full overflow-hidden">
      <iframe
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
