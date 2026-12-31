import React, { useId } from "react";

/*
  Toolbar icons drawn in the same style as Lucide (react-icons/lu): 24px
  grid, 2px round strokes. Lucide has no icons for lines, strophes and
  stanzas, so those are drawn here as one family:

    Line     a long and a short box     New = +   Merge prev = up   Merge next = down
             (as in Boxes)
    Strophe  the dashed box of lines    New = +   Merge prev = up   Merge next = down
             of the select button
    Stanza   two columns with headings  New = +   Merge prev = toward the previous
             (as in Stanza layout)                stanza (left, or right in Hebrew)

  Strophes stack top to bottom and stanzas sit side by side in the single
  language view, so the arrows point the way the text actually moves.
*/

type IconProps = { size?: string | number; className?: string; style?: React.CSSProperties };

const Svg = ({ size = "1.5em", className, style, children }: IconProps & { children: React.ReactNode }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    className={className}
    style={style}
  >
    {children}
  </svg>
);

/* Border color: a word box (its thick border is what gets colored) with an A in it. */
export const BorderColorIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="3" width="19" height="18" rx="3.5" strokeWidth={2.4} />
    <path d="m8.25 17 3.75-10 3.75 10M9.6 13.5h4.8" strokeWidth={1.9} />
  </Svg>
);

/* Font color: the letter A alone (no underline, which would read as "underline color"). */
export const FontColorIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m5.5 20.5 6.5-17 6.5 17M8 14h8" />
  </Svg>
);

/*
  Boxes: two lines of low word boxes of different widths (long + short, then
  short + long), like words in the passage.
*/
export const WordBoxesIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="6" width="12" height="4.5" rx="1.4" />
    <rect x="16" y="6" width="6" height="4.5" rx="1.4" />
    <rect x="2" y="13.5" width="6" height="4.5" rx="1.4" />
    <rect x="10" y="13.5" width="12" height="4.5" rx="1.4" />
  </Svg>
);

/*
  Uniform boxes: four boxes of one width in two columns, each centred between
  light dashed guides at the left edge, the middle and the right edge.
*/
export const UniformWidthIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="6" width="7.5" height="4.5" rx="1.4" />
    <rect x="14" y="6" width="7.5" height="4.5" rx="1.4" />
    <rect x="2.5" y="13.5" width="7.5" height="4.5" rx="1.4" />
    <rect x="14" y="13.5" width="7.5" height="4.5" rx="1.4" />
    <path d="M0.5 4v16M12 4v16M23.5 4v16" strokeWidth={1} strokeDasharray="1.6 2.2" />
  </Svg>
);

export type StructureLevel = "line" | "strophe" | "stanza";
export type StructureAction = "new" | "prev" | "next";

const LevelShape = ({ level }: { level: StructureLevel }) => {
  if (level === "line") {
    return (
      <>
        <rect x="2" y="4.5" width="11.5" height="4.5" rx="1.4" />
        <rect x="15.5" y="4.5" width="6" height="4.5" rx="1.4" />
      </>
    );
  }
  if (level === "strophe") {
    return (
      <>
        {/* Lucide's text-select, which the strophes' select buttons use. */}
        <path d="M5 3a2 2 0 0 0-2 2M19 3a2 2 0 0 1 2 2M21 19a2 2 0 0 1-2 2M5 21a2 2 0 0 1-2-2M9 3h1M9 21h1M14 3h1M14 21h1M3 9v1M21 9v1M3 14v1M21 14v1" />
        <path d="M7 8h8M7 12h10M7 16h6" />
      </>
    );
  }
  return (
    <>
      <rect x="2.5" y="2.5" width="8" height="19" rx="2" />
      <rect x="13.5" y="2.5" width="8" height="19" rx="2" />
      <path d="M5.4 6.5h2.2M16.4 6.5h2.2" />
    </>
  );
};

const Marker = ({ level, action, rtl }: { level: StructureLevel; action: StructureAction; rtl: boolean }) => {
  const cx = 18;
  if (action === "new") return <path d={`M${cx} 14v8M${cx - 4} 18h8`} strokeWidth={2.2} />;
  if (level !== "stanza") {
    return action === "prev"
      ? <path d={`M${cx} 22v-8M${cx - 3.5} 17.5 ${cx} 14l3.5 3.5`} strokeWidth={2.2} />
      : <path d={`M${cx} 14v8M${cx - 3.5} 18.5 ${cx} 22l3.5-3.5`} strokeWidth={2.2} />;
  }
  // Stanzas: previous is to the left in English, to the right in Hebrew.
  const towardLeft = (action === "prev") !== rtl;
  return towardLeft
    ? <path d="M22 18h-8M17.5 14.5 14 18l3.5 3.5" strokeWidth={2.2} />
    : <path d="M14 18h8M18.5 14.5 22 18l-3.5 3.5" strokeWidth={2.2} />;
};

/*
  The strophe and stanza are drawn a little smaller than elsewhere, and the marker lies
  over their corner. A clear margin is cut out round it, as round the eraser of Clear
  workspace color, so that the two don't run together on any background.
*/
export const StructureIcon = ({ level, action, rtl = false, ...p }: IconProps & { level: StructureLevel; action: StructureAction; rtl?: boolean }) => {
  const maskId = `marker-${useId().replace(/:/g, "")}`;
  const marker = <Marker level={level} action={action} rtl={rtl} />;
  if (level === "line") return <Svg {...p}><LevelShape level={level} />{marker}</Svg>;
  return (
    <Svg {...p}>
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="white" stroke="none" />
        <g className="[&>path]:[stroke-width:6.4px]" stroke="black">{marker}</g>
      </mask>
      <g mask={`url(#${maskId})`}>
        <g transform="translate(-0.9 -0.9) scale(0.84)" strokeWidth={2.1}><LevelShape level={level} /></g>
      </g>
      {marker}
    </Svg>
  );
};

/*
  Strophe heading: a heading bar (a short and a long line, like a label and
  its text) sitting on top of a dashed strophe box, the same box the
  Strophe icons use. Dashed, because the heading is what is being added.
*/
export const StropheHeadingIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="2.5" width="19" height="7.5" rx="2" />
    <path d="M6.5 6.25h1M10.5 6.25h7" strokeWidth={1.8} />
    <path
      d="M2.5 14.25v.5M2.5 18.25v1.25a2 2 0 0 0 2 2h1.25M10.25 21.5h3.5M18.25 21.5h1.25a2 2 0 0 0 2-2v-1.25M21.5 14.25v.5"
      strokeWidth={1.8}
    />
  </Svg>
);

/*
  Clear workspace color: a page of text (rows of lines) with a big eraser
  rubbing out its corner. Clear color keeps the plain Lucide eraser, so
  the eraser alone means "this selection" and the page means "everything".
*/

/* An eraser lying on the diagonal, rubber tip toward the bottom-left. */
const Eraser = ({ cx, cy, length, thickness }: { cx: number; cy: number; length: number; thickness: number }) => {
  const x = cx - length / 2;
  const y = cy - thickness / 2;
  const tip = x + length * 0.38;
  return (
    <g transform={`rotate(-45 ${cx} ${cy})`}>
      <rect x={x} y={y} width={length} height={thickness} rx={thickness * 0.28} />
      <path d={`M${tip} ${y}v${thickness}`} />
    </g>
  );
};

export const ClearWorkspaceColorIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M21 10V6.5A3.5 3.5 0 0 0 17.5 3h-11A3.5 3.5 0 0 0 3 6.5v11A3.5 3.5 0 0 0 6.5 21H10" />
    <path d="M6.5 7h11M6.5 10.5h8M6.5 14h5" strokeWidth={1.8} />
    <Eraser cx={17} cy={17} length={11} thickness={6.5} />
  </Svg>
);

/*
  Indent: a margin line, an arrow and a word box. Add indent pushes the box
  away from the margin, Remove indent pulls it back. Hebrew reads right to
  left, so there the margin is on the right and the icon is mirrored: Add
  always looks like Add.
*/
export const IndentIcon = ({ action, rtl = false, ...p }: IconProps & { action: "add" | "remove"; rtl?: boolean }) => (
  <Svg {...p}>
    <g transform={rtl ? "matrix(-1 0 0 1 24 0)" : undefined}>
      <path d="M2 5v14" />
      {action === "add"
        ? <path d="M5 12h7M10 9l3 3-3 3" />
        : <path d="M13 12H5M8 9l-3 3 3 3" />}
      <rect x="15" y="7" width="7" height="10" rx="2" />
    </g>
  </Svg>
);

/*
  Edit gloss: Lucide's text-cursor-input, nudged right. Its cursor bracket
  sits on the left and is heavier than the box on the right, so drawn as is
  the icon looks shifted left next to the other Word Box icons.
*/
export const EditGlossIcon = (p: IconProps) => (
  <Svg {...p}>
    <g transform="translate(0.75 0)">
      <path d="M5 4h1a3 3 0 0 1 3 3 3 3 0 0 1 3-3h1" />
      <path d="M13 20h-1a3 3 0 0 1-3-3 3 3 0 0 1-3 3H5" />
      <path d="M5 16H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h1" />
      <path d="M13 8h7a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-7" />
      <path d="M9 7v10" />
    </g>
  </Svg>
);

/*
  Stanza layout: two stanza boxes, stacked or (turned a quarter) side by side.
  The line in each box is its heading: across the top of a column, and a
  short dash at the top left of a row.
*/
export const StanzaLayoutIcon = ({ stacked, ...p }: IconProps & { stacked: boolean }) => (
  <Svg {...p}>
    <g
      className="transition-transform duration-200 motion-reduce:transition-none"
      style={{ transform: stacked ? undefined : "rotate(90deg)", transformOrigin: "12px 12px" }}
    >
      <rect x="2.5" y="2.5" width="19" height="8" rx="2" />
      <rect x="2.5" y="13.5" width="19" height="8" rx="2" />
    </g>
    <path d={stacked ? "M6 6h4.5M6 17h4.5" : "M5.4 6.5h2.2M16.4 6.5h2.2"} strokeWidth={1.8} />
  </Svg>
);

/*
  Text width: lines of text between the two edges of the screen. They stop short
  of the edges (compact) or reach them (full width).
*/
export const TextWidthIcon = ({ full, ...p }: IconProps & { full: boolean }) => (
  <Svg {...p}>
    <path d="M2 4v16M22 4v16" />
    <path d={full ? "M6 7h12M6 12h12M6 17h12" : "M9.5 7h5M9.5 12h5M9.5 17h5"} />
  </Svg>
);
