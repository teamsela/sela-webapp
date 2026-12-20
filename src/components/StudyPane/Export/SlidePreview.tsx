import { useEffect, useRef, type CSSProperties } from "react";

import { HEBREW_FONTS, SLIDE_H, hebrewFontFace, type HebrewFont, type Shape, type SlideSpec, type WordShape } from "@/lib/export/slides";
import { applySpotlight } from "./spotlight";
import { LABELLING_CSS, pickAt, type LabelPick } from "./LabelPicker";

/** The colours marking a shape, for lighting it up while a colour is named. */
const marksAttr = (marks: string[] | undefined) => (marks?.length ? { "data-c": marks.join(" ") } : {});

// While a colour is named: the rest dims, and what it marks gets a yellow ring.
const SPOT_CSS =
  ".sela-slide [data-c]{transition:opacity .15s}" +
  ".sela-slide[data-spot=word] .sw:not(.lit){opacity:.22}" +
  ".sela-slide[data-spot=strophe] .sb:not(.lit){opacity:.3}" +
  ".sela-slide .lit{box-shadow:0 0 0 .3cqw #FFC300,0 0 0 .8cqw rgba(255,195,0,.35)}";

/*
  A slide drawn from the same layout as the PowerPoint file, scaled to the
  preview's width (positions as percentages, type sizes in container units).
*/

const FONT = {
  // The deck's Hebrew font, set on the slide by a CSS variable (SBL Hebrew or Noto Serif Hebrew).
  hebrew: "var(--sela-slide-hebrew)",
  serif: "'Times New Roman', Georgia, serif",
  sans: "Arial, Helvetica, sans-serif",
};

/** Points as a share of the slide's width, in container query units. */
const pt = (size: number, slideW: number) => `${((size / 72 / slideW) * 100).toFixed(3)}cqw`;

const place = (s: Shape, slideW: number): CSSProperties => ({
  position: "absolute",
  left: `${(s.x / slideW) * 100}%`,
  top: `${(s.y / SLIDE_H) * 100}%`,
  width: `${(s.w / slideW) * 100}%`,
  height: `${(s.h / SLIDE_H) * 100}%`,
});

/** A word's colour letters: raised, lowered or in brackets, left to right. */
const Letters = ({ s, slideW }: { s: WordShape; slideW: number }) =>
  s.letters ? (
    <span
      dir="ltr"
      style={{
        unicodeBidi: "isolate", fontFamily: FONT.sans, fontWeight: 700, color: "#1C2434", marginLeft: "0.15em",
        fontSize: pt(s.glossSize * (s.letterStyle === "paren" ? 0.85 : 0.7), slideW),
        verticalAlign: s.letterStyle === "sup" ? "super" : s.letterStyle === "sub" ? "sub" : undefined,
      }}
    >
      {s.letters}
    </span>
  ) : null;

const ShapeView = ({ s, slideW }: { s: Shape; slideW: number }) => {
  if (s.type === "box")
    return (
      <div
        className="sb"
        {...marksAttr(s.marks)}
        {...(s.first !== undefined ? { "data-sw": s.first } : {})}
        style={{
          ...place(s, slideW),
          background: s.fill ? `#${s.fill}` : "transparent",
          border: s.line ? `${pt(s.lineW ?? 1, slideW)} solid #${s.line}` : undefined,
          borderRadius: s.radius ? `${(s.radius / slideW) * 100}cqw` : undefined,
          boxSizing: "border-box",
        }}
      />
    );
  if (s.type === "tag")
    return (
      <div
        style={{
          ...place(s, slideW), background: "#1C2434", color: "#fff", borderRadius: 9999, zIndex: 1,
          display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap",
          fontFamily: FONT.sans, fontWeight: 700, fontSize: pt(s.size, slideW),
        }}
      >
        {s.text}
      </div>
    );
  if (s.type === "text")
    return (
      <div
        dir={s.rtl ? "rtl" : undefined}
        lang={s.font === "hebrew" ? "he" : undefined}
        style={{
          ...place(s, slideW),
          fontFamily: FONT[s.font], fontSize: pt(s.size, slideW), color: `#${s.color}`,
          fontWeight: s.bold ? 700 : 400, fontStyle: s.italic ? "italic" : undefined,
          display: "flex", flexDirection: "column", overflow: "hidden", whiteSpace: "pre-line", lineHeight: 1.2,
          // "safe": text too big for its box runs off the bottom, never the top.
          justifyContent: s.valign === "middle" ? "safe center" : s.valign === "bottom" ? "safe flex-end" : "flex-start",
          textAlign: s.align ?? (s.rtl ? "right" : "left"),
        }}
      >
        {s.text}
      </div>
    );
  return (
    <div
      className="sw"
      {...marksAttr(s.marks)}
      {...(s.id !== undefined ? { "data-w": s.id } : {})}
      style={{
        ...place(s, slideW),
        background: s.fill ? `#${s.fill}` : "#FFFFFF",
        border: s.line ? `${pt(s.lineW, slideW)} solid #${s.line}` : undefined,
        borderRadius: `${(0.06 / slideW) * 100}cqw`,
        boxSizing: "border-box", color: `#${s.color}`,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1.2,
      }}
    >
      {s.verse !== undefined && (
        <span style={{ position: "absolute", right: "4%", top: "-28%", fontFamily: FONT.sans, fontSize: pt(Math.max(7, s.glossSize * 0.7), slideW), color: "#64748B" }}>{s.verse}</span>
      )}
      {s.hebrew !== undefined && (
        <span lang="he" dir="rtl" style={{ fontFamily: FONT.hebrew, fontSize: pt(s.hebSize, slideW), whiteSpace: "nowrap" }}>
          {s.hebrew}
          {s.gloss === undefined && <Letters s={s} slideW={slideW} />}
        </span>
      )}
      {s.gloss !== undefined && (
        <span style={{ fontFamily: FONT.serif, fontSize: pt(s.glossSize, slideW), whiteSpace: "nowrap" }}>
          {s.gloss}
          <Letters s={s} slideW={slideW} />
        </span>
      )}
    </div>
  );
};

const SlidePreview = ({ slides, index, onPick, width, spot = null, hebrewFont = "sbl", labelling = false, onLabel }: {
  slides: SlideSpec[]; index: number; onPick: (i: number) => void; width: number; spot?: string | null; hebrewFont?: HebrewFont;
  /** Labelling: a click on a word or strophe is sent to onLabel. */
  labelling?: boolean; onLabel?: (p: LabelPick | null) => void;
}) => {
  const slide = slides[index];
  const canvas = useRef<HTMLDivElement>(null);
  useEffect(() => applySpotlight(canvas.current, spot), [spot, slide]);
  if (!slide) return <p className="p-4 text-sm text-body dark:text-bodydark">Choose a layer to see the slides.</p>;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between text-xs text-body dark:text-bodydark">
        <span>
          Slide {index + 1} of {slides.length} · 16:9
        </span>
        <div className="flex gap-1.5">
          <button type="button" aria-label="Previous slide" disabled={index === 0} onClick={() => onPick(index - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-base text-black shadow-[0_1px_2px_rgba(16,24,40,0.05)] ring-1 ring-inset ring-stroke transition hover:bg-gray-2 disabled:text-bodydark2 disabled:hover:bg-white dark:bg-boxdark dark:text-white dark:ring-strokedark">‹</button>
          <button type="button" aria-label="Next slide" disabled={index >= slides.length - 1} onClick={() => onPick(index + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-base text-black shadow-[0_1px_2px_rgba(16,24,40,0.05)] ring-1 ring-inset ring-stroke transition hover:bg-gray-2 disabled:text-bodydark2 disabled:hover:bg-white dark:bg-boxdark dark:text-white dark:ring-strokedark">›</button>
        </div>
      </div>
      <div style={{ containerType: "inline-size" }} className="w-full">
        <style>{SPOT_CSS + (labelling ? LABELLING_CSS(".sela-slide") : "") + (typeof window !== "undefined" ? hebrewFontFace(hebrewFont, window.location.origin) : "")}</style>
        <div ref={canvas} onClick={(e) => labelling && onLabel?.(pickAt(e.target as Element, e.clientX, e.clientY, slide.layer))} className="sela-slide relative w-full overflow-hidden rounded-lg bg-white shadow-[0_8px_24px_-8px_rgba(16,24,40,0.18)] ring-1 ring-black/5" style={{ aspectRatio: `${width} / ${SLIDE_H}`, ["--sela-slide-hebrew" as string]: HEBREW_FONTS[hebrewFont].css }}>
          {slide.shapes.map((s, i) => (
            <ShapeView key={i} s={s} slideW={width} />
          ))}
        </div>
      </div>
      {slide.speakerNotes && (
        <div className="rounded-lg bg-white p-4 text-sm leading-snug text-black shadow-[0_1px_2px_rgba(16,24,40,0.05)] ring-1 ring-stroke dark:bg-boxdark dark:text-white dark:ring-strokedark">
          <span className="text-xs font-semibold uppercase tracking-wider text-body dark:text-bodydark">Speaker notes</span>
          <p className="mt-1 whitespace-pre-line">{slide.speakerNotes}</p>
        </div>
      )}
      <div className="flex gap-2 overflow-x-auto p-0.5 pb-1">
        {slides.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onPick(i)}
            aria-current={i === index ? "true" : undefined}
            title={s.label}
            className={`flex w-36 shrink-0 flex-col items-start gap-1 self-start rounded-lg bg-white px-2.5 py-2 text-left transition dark:bg-boxdark ${i === index ? "ring-2 ring-primary" : "ring-1 ring-stroke hover:ring-bodydark dark:ring-strokedark"}`}
          >
            <span className="text-[10px] leading-none text-body dark:text-bodydark">{i + 1}</span>
            {/* Two lines at most, cut with "…"; the box grows to fit them. */}
            <span className="line-clamp-2 w-full break-words text-xs font-medium leading-snug text-black dark:text-white">{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default SlidePreview;
