import React from "react";

/*
  Toolbar icons drawn in the same style as Lucide (react-icons/lu): 24px
  grid, 2px round strokes. Lucide has no icons for lines, strophes and
  stanzas, so those are drawn here as one family:

    Line     a row of word boxes        New = +   Merge prev = up   Merge next = down
    Strophe  a box of lines             New = +   Merge prev = up   Merge next = down
    Stanza   two columns side by side   New = +   Merge prev = toward the previous
                                                  stanza (left, or right in Hebrew)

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

export const WordBoxesIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="7" width="9" height="10" rx="2" />
    <rect x="13" y="7" width="9" height="10" rx="2" />
  </Svg>
);

export const UniformWidthIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="11" width="9" height="8" rx="2" />
    <rect x="13" y="11" width="9" height="8" rx="2" />
    <path d="M2 6h9M13 6h9M2 4v4M11 4v4M13 4v4M22 4v4" strokeWidth={1.6} />
  </Svg>
);

export type StructureLevel = "line" | "strophe" | "stanza";
export type StructureAction = "new" | "prev" | "next";

const LevelShape = ({ level }: { level: StructureLevel }) => {
  if (level === "line") {
    return (
      <>
        <rect x="2" y="4" width="5" height="6" rx="1.5" />
        <rect x="9.5" y="4" width="5" height="6" rx="1.5" />
        <rect x="17" y="4" width="5" height="6" rx="1.5" />
      </>
    );
  }
  if (level === "strophe") {
    return (
      <>
        <rect x="2" y="2" width="15" height="12" rx="2.5" />
        <path d="M5.5 6h8M5.5 10h5" strokeWidth={1.8} />
      </>
    );
  }
  return (
    <>
      <rect x="2" y="2" width="7" height="11" rx="1.8" />
      <rect x="11" y="2" width="7" height="11" rx="1.8" />
    </>
  );
};

const Marker = ({ level, action, rtl }: { level: StructureLevel; action: StructureAction; rtl: boolean }) => {
  const cx = level === "line" ? 17 : 18;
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

export const StructureIcon = ({ level, action, rtl = false, ...p }: IconProps & { level: StructureLevel; action: StructureAction; rtl?: boolean }) => (
  <Svg {...p}>
    <LevelShape level={level} />
    <Marker level={level} action={action} rtl={rtl} />
  </Svg>
);

/*
  Clear color icons. Both are a box with an eraser rubbing out its bottom-right
  corner, so they read as one pair, and they differ in what is in the box and
  how big the eraser is:

    Clear word color       a word box (an A in it), small eraser
    Clear workspace color  a page of text (rows of lines), big eraser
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

export const ClearWordColorIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M21 11.5V6.5A3.5 3.5 0 0 0 17.5 3h-11A3.5 3.5 0 0 0 3 6.5v11A3.5 3.5 0 0 0 6.5 21h5" />
    <path d="m6.5 16 3.5-9.5 3.5 9.5M7.8 12.8h4.4" strokeWidth={1.8} />
    <Eraser cx={17.6} cy={17.6} length={9} thickness={5} />
  </Svg>
);

export const ClearWorkspaceColorIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M21 8.5v-2A3.5 3.5 0 0 0 17.5 3h-11A3.5 3.5 0 0 0 3 6.5v11A3.5 3.5 0 0 0 6.5 21h2" />
    <path d="M6.5 7h11M6.5 10.5h7M6.5 14h3.5" strokeWidth={1.8} />
    <Eraser cx={16.4} cy={16.4} length={12.5} thickness={6.2} />
  </Svg>
);
