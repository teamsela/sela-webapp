import type React from "react";
import {
  LuPaintBucket,
  LuEraser,
  LuUndo2,
  LuRedo2,
  LuTextSelect,
  LuChevronDown,
  LuTrash2,
  LuPlus,
  LuInfo,
  LuCirclePlay,
  LuWrapText,
} from "react-icons/lu";

import {
  BorderColorIcon,
  ClearWorkspaceColorIcon,
  FontColorIcon,
  IndentIcon,
  StropheHeadingIcon,
  StanzaLayoutIcon,
  StructureIcon,
  EditGlossIcon,
  UniformWidthIcon,
  WordBoxesIcon,
} from "@/components/StudyPane/Toolbar/ToolbarIcons";
import type { ManualIcon as ManualIconKey } from "@/lib/help/manual";

const SIZE = "1.15em";

// A button that is a letter, drawn as an icon so it lines up with the others.
const LetterIcon = ({ letters }: { letters: string }) => (
  <svg width={SIZE} height={SIZE} viewBox="0 0 24 24" fill="currentColor" direction="ltr" className="overflow-visible">
    <text x="12" y="18.5" textAnchor="middle" fontSize={letters.length > 1 ? 18 : 20} fontWeight={500}>{letters}</text>
  </svg>
);

const ICONS: Record<ManualIconKey, () => React.ReactElement> = {
  fill: () => <LuPaintBucket size={SIZE} />,
  border: () => <BorderColorIcon size={SIZE} />,
  font: () => <FontColorIcon size={SIZE} />,
  clear: () => <LuEraser size={SIZE} />,
  "clear-all": () => <ClearWorkspaceColorIcon size={SIZE} />,
  boxes: () => <WordBoxesIcon size={SIZE} />,
  uniform: () => <UniformWidthIcon size={SIZE} />,
  "indent-add": () => <IndentIcon action="add" size={SIZE} />,
  "indent-remove": () => <IndentIcon action="remove" size={SIZE} />,
  gloss: () => <EditGlossIcon size={SIZE} />,
  "line-new": () => <StructureIcon level="line" action="new" size={SIZE} />,
  "line-prev": () => <StructureIcon level="line" action="prev" size={SIZE} />,
  "line-next": () => <StructureIcon level="line" action="next" size={SIZE} />,
  "strophe-new": () => <StructureIcon level="strophe" action="new" size={SIZE} />,
  "strophe-prev": () => <StructureIcon level="strophe" action="prev" size={SIZE} />,
  "strophe-next": () => <StructureIcon level="strophe" action="next" size={SIZE} />,
  "stanza-new": () => <StructureIcon level="stanza" action="new" size={SIZE} />,
  "stanza-prev": () => <StructureIcon level="stanza" action="prev" size={SIZE} />,
  "stanza-next": () => <StructureIcon level="stanza" action="next" size={SIZE} />,
  "stanza-side": () => <StanzaLayoutIcon stacked={false} size={SIZE} />,
  "stanza-stack": () => <StanzaLayoutIcon stacked size={SIZE} />,
  undo: () => <LuUndo2 size={SIZE} />,
  redo: () => <LuRedo2 size={SIZE} />,
  wrap: () => <LuWrapText size={SIZE} />,
  // The language buttons are letters.
  "lang-hebrew": () => <LetterIcon letters="א" />,
  "lang-both": () => <LetterIcon letters="אA" />,
  "lang-english": () => <LetterIcon letters="A" />,
  "lang-arrow": () => <LuChevronDown size="0.9em" />,
  heading: () => <StropheHeadingIcon size={SIZE} />,
  select: () => <LuTextSelect size={SIZE} />,
  collapse: () => <LuChevronDown size={SIZE} />,
  trash: () => <LuTrash2 size={SIZE} />,
  plus: () => <LuPlus size={SIZE} />,
  info: () => <LuInfo size={SIZE} />,
  play: () => <LuCirclePlay size={SIZE} />,
};

/**
 * One manual icon. `boxed` draws it as a small button chip, the way it is
 * used inline in a sentence ("Click [icon] New line"), so it reads as
 * something to click.
 */
const ManualIcon = ({ name, boxed = false }: { name: ManualIconKey; boxed?: boolean }) => {
  const Icon = ICONS[name];
  if (!Icon) return null;
  return (
    <span
      aria-hidden="true"
      data-manual-icon={name}
      className={
        boxed
          ? "mx-0.5 inline-flex h-[1.6em] w-[1.6em] translate-y-[0.3em] items-center justify-center rounded border border-stroke bg-gray-2 align-baseline text-black dark:border-strokedark dark:bg-meta-4 dark:text-white"
          : "inline-flex items-center justify-center text-primary"
      }
    >
      <Icon />
    </span>
  );
};

export default ManualIcon;
