import { Fragment, type ReactNode } from "react";
import {
  LuChevronDown,
  LuIndentDecrease,
  LuIndentIncrease,
  LuInfo,
  LuNotebookPen,
  LuPaintBucket,
  LuTextCursorInput,
  LuTextSelect,
} from "react-icons/lu";

import {
  BorderColorIcon,
  FontColorIcon,
  StructureIcon,
  UniformWidthIcon,
  WordBoxesIcon,
  type StructureAction,
  type StructureLevel,
} from "@/components/StudyPane/Toolbar/ToolbarIcons";

/*
  The tutorial's text names controls ("Click New strophe", "open Motif").
  These draw each name the way the control looks on screen, with its own
  icon, so the words in the bubble match what to look for:

    toolbar buttons          icon + label, as in the toolbar
    tool tabs                outlined pill, as in the header
    Smart Highlight          as the button
    A / א / Aא, Abc          the language switch's letters

  Matching is on exact, capitalised control names; ordinary words
  ("a strophe", "word boxes") are left alone.
*/

const ICON = 15;
const chip = "mx-[1px] inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-px align-[-2px] text-[0.93em] font-semibold leading-5";
const neutral = `${chip} border-stroke bg-white text-black dark:border-strokedark dark:bg-boxdark dark:text-white`;

const Chip = ({ icon, label, className = neutral }: { icon?: ReactNode; label: string; className?: string }) => (
  <span className={className}>
    {icon}
    {label}
  </span>
);

const structure = (level: StructureLevel, action: StructureAction, label: string) => (
  <Chip icon={<StructureIcon level={level} action={action} size={ICON} />} label={label} />
);

/*
  A gesture to use, where it isn't a plain click ("double-click"): bold,
  underlined and always blue. Text wrapped in !!…!! is the gesture the user
  just got wrong (a single click where a double-click was needed): it gives
  a brief blue pulse around the words (see .tour-gesture-pulse in
  globals.css). The pulse waits a moment before it starts, so the first
  click of a double-click doesn't set it off.
*/
const gesture = "rounded-sm font-bold text-primary underline underline-offset-2";

type Rule = { re: RegExp; render: (match: string) => ReactNode };

const tab = (name: string) => <Chip label={name} className={`${chip} rounded-full border-primary bg-white px-2.5 text-black`} />;

// Longest names first, so "Merge with previous strophe" wins over "Strophe".
const RULES: Rule[] = [
  // **Words to stress**, in bold.
  { re: /\*\*[^*]+\*\*/g, render: (m) => <strong className="font-semibold text-black dark:text-white">{m.slice(2, -2)}</strong> },
  // __The thing to click__, by its name on screen: bold and underlined.
  { re: /__[^_]+__/g, render: (m) => <strong className="font-bold text-black underline underline-offset-2 dark:text-white">{m.slice(2, -2)}</strong> },
  ...(["line", "strophe", "stanza"] as StructureLevel[]).flatMap((level) => [
    { re: new RegExp(`Merge with previous ${level}`, "g"), render: (m: string) => structure(level, "prev", m) },
    { re: new RegExp(`Merge with next ${level}`, "g"), render: (m: string) => structure(level, "next", m) },
    { re: new RegExp(`New ${level}\\b`, "g"), render: (m: string) => structure(level, "new", m) },
  ]),
  { re: /Fill color/g, render: (m) => <Chip icon={<LuPaintBucket size={ICON} />} label={m} /> },
  { re: /Border color/g, render: (m) => <Chip icon={<BorderColorIcon size={ICON} />} label={m} /> },
  { re: /(Font|Text) color/g, render: (m) => <Chip icon={<FontColorIcon size={ICON} />} label={m} /> },
  { re: /Enable uniform boxes|Uniform boxes|Enable uniform width|Uniform width/g, render: (m) => <Chip icon={<UniformWidthIcon size={ICON} />} label={m} /> },
  { re: /the box button/g, render: () => <>the <Chip icon={<WordBoxesIcon size={ICON} />} label="Boxes" /> button</> },
  { re: /Add indent/g, render: (m) => <Chip icon={<LuIndentIncrease size={ICON} />} label={m} /> },
  { re: /Remove indent/g, render: (m) => <Chip icon={<LuIndentDecrease size={ICON} />} label={m} /> },
  { re: /Edit English gloss/g, render: (m) => <Chip icon={<LuTextCursorInput size={ICON} />} label={m} /> },
  { re: /the notes button/g, render: () => <>the <Chip icon={<LuNotebookPen size={ICON} />} label="Notes" /> button</> },
  { re: /(this|the) pencil|the note button/g, render: (m) => <>{m.startsWith("this") ? "this " : "the "}<Chip icon={<LuNotebookPen size={ICON} />} label="Note" /> button</> },
  { re: /Word Information/g, render: (m) => <Chip icon={<LuInfo size={ICON} />} label={m} className={`${chip} rounded-full border-primary/40 bg-white text-body`} /> },
  // Only where it's the button to press ("Click Smart Highlight", "(now Clear Highlight)").
  { re: /(?<=\b(?:Click|click|now) )Smart Highlight\b/g, render: (m) => <Chip label={m} className={`${chip} rounded-full border-primary bg-primary text-white`} /> },
  // Clear Highlight: the same button once on, drawn plain (white, grey letters).
  { re: /(?<=\b(?:Click|click|now) )Clear Highlight\b/g, render: (m) => <Chip label={m} className={`${chip} rounded-full border-stroke bg-white text-slate-500`} /> },
  // The icon at a strophe's corner that selects it.
  { re: /strophe selector/g, render: (m) => <Chip icon={<LuTextSelect size={ICON} />} label={m} /> },
  { re: /Verb Conjugations/g, render: (m) => <Chip icon={<LuChevronDown size={ICON} className="text-primary" />} label={m} /> },
  { re: /\b(Layers?|Structure|Motif|Syntax|Sounds?)\b(?= (?:tab|panel|\(|and|,|\.|:)|[.,:])/g, render: (m) => tab(m) },
  { re: /Aא|(?<=(?:Click|click) )א(?= )|(?<=(?:Click|click) )A(?= )|\bAbc\b/g, render: (m) => <Chip label={m} className={`${chip} bg-white px-2 text-primary`} /> },
  // The gesture to use, where it isn't a plain click: bold and underlined.
  // A gesture done wrong: the same, with a brief blue pulse around it.
  { re: /!![^!]+!!/g, render: (m) => <strong className={`${gesture} tour-gesture-pulse`}>{m.slice(2, -2)}</strong> },
  { re: /\b[Dd]ouble-click\b/g, render: (m) => <strong className={gesture}>{m}</strong> },
];

/** The text with each control name drawn as that control. */
export const withControlChips = (text: string): ReactNode => {
  let parts: ReactNode[] = [text];
  for (const rule of RULES) {
    parts = parts.flatMap((part) => {
      if (typeof part !== "string") return [part];
      const out: ReactNode[] = [];
      let last = 0;
      rule.re.lastIndex = 0;
      for (let m = rule.re.exec(part); m; m = rule.re.exec(part)) {
        if (m[0].length === 0) {
          rule.re.lastIndex++;
          continue;
        }
        if (m.index > last) out.push(part.slice(last, m.index));
        out.push(rule.render(m[0]));
        last = m.index + m[0].length;
      }
      if (last < part.length) out.push(part.slice(last));
      return out;
    });
  }
  return parts.map((p, i) => <Fragment key={i}>{p}</Fragment>);
};
