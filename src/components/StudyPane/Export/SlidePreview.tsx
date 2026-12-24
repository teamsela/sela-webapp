import { useEffect, useRef, type CSSProperties } from "react";

import { SLIDE_H, type Shape, type SlideSpec, type WordShape } from "@/lib/export/slides";
import { HEBREW_FONTS, hebrewFontFace, type HebrewFont } from "@/lib/export/fonts";
import { applySpotlight } from "./spotlight";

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
        style={{
          ...place(s, slideW),
          background: s.fill ? `#${s.fill}` : "transparent",
          border: s.line ? `${pt(s.lineW ?? 1, slideW)} solid #${s.line}` : undefined,
          borderRadius: s.radius ? `${(s.radius / slideW) * 100}cqw` : undefined,
          boxSizing: "border-box",
        }}
      />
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

const SlidePreview = ({ slides, index, onPick, width, spot = null, hebrewFont = "sbl" }: { slides: SlideSpec[]; index: number; onPick: (i: number) => void; width: number; spot?: string | null; hebrewFont?: HebrewFont }) => {
  const slide = slides[index];
  const canvas = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLOListElement>(null);
  useEffect(() => applySpotlight(canvas.current, spot), [spot, slide]);
  // The current slide's picture is kept in view in the list of all slides (which scrolls on its own).
  useEffect(() => {
    const el = strip.current?.children[index] as HTMLElement | undefined;
    const box = strip.current?.parentElement;
    if (!el || !box || box.scrollHeight <= box.clientHeight) return;
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (r.top < b.top) box.scrollBy({ top: r.top - b.top - 8, behavior: "smooth" });
    else if (r.bottom > b.bottom) box.scrollBy({ top: r.bottom - b.bottom + 8, behavior: "smooth" });
  }, [index]);
  if (!slide) return <p className="p-4 text-sm text-body dark:text-bodydark">Choose a layer to see the slides.</p>;
  // The arrow keys (and Home / End) move between slides while the preview has focus.
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as Element).closest("input, textarea, select")) return;
    const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? index + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? index - 1 : e.key === "Home" ? 0 : e.key === "End" ? slides.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    onPick(Math.max(0, Math.min(slides.length - 1, to)));
  };
  const fontVar = { ["--sela-slide-hebrew" as string]: HEBREW_FONTS[hebrewFont].css };
  return (
    // On wide screens the current slide stays put at the top, and only the list of all slides below it scrolls.
    <div className="flex flex-col gap-3 md:h-full md:min-h-0" onKeyDown={onKey}>
      <div className="flex shrink-0 items-center justify-between text-xs text-body dark:text-bodydark">
        <span>
          Slide {index + 1} of {slides.length} · 16:9
        </span>
        <div className="flex gap-1.5">
          <button type="button" aria-label="Previous slide" disabled={index === 0} onClick={() => onPick(index - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-base text-black shadow-[0_1px_2px_rgba(16,24,40,0.05)] ring-1 ring-inset ring-stroke transition hover:bg-gray-2 disabled:text-bodydark2 disabled:hover:bg-white dark:bg-boxdark dark:text-white dark:ring-strokedark">‹</button>
          <button type="button" aria-label="Next slide" disabled={index >= slides.length - 1} onClick={() => onPick(index + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-base text-black shadow-[0_1px_2px_rgba(16,24,40,0.05)] ring-1 ring-inset ring-stroke transition hover:bg-gray-2 disabled:text-bodydark2 disabled:hover:bg-white dark:bg-boxdark dark:text-white dark:ring-strokedark">›</button>
        </div>
      </div>
      {/* At most about half the window's height, so the row of all slides shows below it without scrolling. */}
      <div style={{ containerType: "inline-size", maxWidth: `calc(42vh * ${width} / ${SLIDE_H})` }} className="mx-auto w-full shrink-0">
        <style>{SPOT_CSS + (typeof window !== "undefined" ? hebrewFontFace(hebrewFont, window.location.origin) : "")}</style>
        <div
          ref={canvas}
          tabIndex={0}
          role="group"
          aria-roledescription="slide"
          aria-label={`Slide ${index + 1} of ${slides.length}: ${slide.label}. Use the arrow keys for the others.`}
          className="sela-slide relative w-full overflow-hidden rounded-lg bg-white shadow-[0_8px_24px_-8px_rgba(16,24,40,0.18)] ring-1 ring-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          style={{ aspectRatio: `${width} / ${SLIDE_H}`, ...fontVar }}
        >
          {slide.shapes.map((s, i) => (
            <ShapeView key={i} s={s} slideW={width} />
          ))}
        </div>
      </div>
      {slide.speakerNotes && (
        <div className="max-h-28 shrink-0 overflow-y-auto rounded-lg bg-white p-4 text-sm leading-snug text-black shadow-[0_1px_2px_rgba(16,24,40,0.05)] ring-1 ring-stroke dark:bg-boxdark dark:text-white dark:ring-strokedark">
          <span className="text-xs font-semibold uppercase tracking-wider text-body dark:text-bodydark">Speaker notes</span>
          <p className="mt-1 whitespace-pre-line">{slide.speakerNotes}</p>
        </div>
      )}
      {/* Every slide at once, as small pictures of the slides, wrapping onto as many rows as needed. */}
      <div className="flex flex-col gap-2 border-t border-stroke pt-3 dark:border-strokedark md:min-h-0 md:flex-1">
        <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-body dark:text-bodydark">All slides ({slides.length})</span>
        <div className="md:-mx-1 md:min-h-0 md:flex-1 md:overflow-y-auto md:px-1 md:pb-1 md:pt-0.5">
        <ol ref={strip} className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-3" style={fontVar}>
          {slides.map((s, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onPick(i)}
                aria-current={i === index ? "true" : undefined}
                aria-label={`Slide ${i + 1}: ${s.label}`}
                title={s.label}
                className="group flex w-full flex-col gap-1 text-left focus:outline-none"
              >
                <span style={{ containerType: "inline-size" }} className="block w-full">
                  <span
                    aria-hidden="true"
                    className={`relative block w-full overflow-hidden rounded-md bg-white transition ${i === index ? "ring-2 ring-primary" : "ring-1 ring-stroke group-hover:ring-bodydark group-focus-visible:ring-2 group-focus-visible:ring-primary/50 dark:ring-strokedark"}`}
                    style={{ aspectRatio: `${width} / ${SLIDE_H}` }}
                  >
                    {s.shapes.map((sh, k) => (
                      <ShapeView key={k} s={sh} slideW={width} />
                    ))}
                  </span>
                </span>
                <span className="flex min-w-0 items-baseline gap-1.5 text-xs">
                  <span className={`shrink-0 tabular-nums ${i === index ? "font-semibold text-primary" : "text-body dark:text-bodydark"}`}>{i + 1}</span>
                  <span className={`truncate ${i === index ? "font-medium text-black dark:text-white" : "text-body dark:text-bodydark"}`}>{s.label}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        </div>
      </div>
    </div>
  );
};

export default SlidePreview;
