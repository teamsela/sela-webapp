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
} from "react-icons/lu";

import LanguageLetters from "@/components/StudyPane/Header/LanguageLetters";
import {
  BorderColorIcon,
  ClearWorkspaceColorIcon,
  FontColorIcon,
  IndentIcon,
  StropheHeadingIcon,
  StanzaLayoutIcon,
  StructureIcon,
  TextWidthIcon,
  EditGlossIcon,
  UniformWidthIcon,
  WordBoxesIcon,
} from "@/components/StudyPane/Toolbar/ToolbarIcons";
import type { ManualIcon as ManualIconKey } from "@/lib/help/manual";

const SIZE = "1.15em";

// The language buttons are letters.
const LetterIcon = ({ letters }: { letters: string }) => (
  <span className="text-[1.15em] leading-none"><LanguageLetters letters={letters} /></span>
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
  "width-compact": () => <TextWidthIcon wide={false} size={SIZE} />,
  "width-full": () => <TextWidthIcon wide size={SIZE} />,
  undo: () => <LuUndo2 size={SIZE} />,
  redo: () => <LuRedo2 size={SIZE} />,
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
 * something to click. The chip itself is centred on the words beside it, whatever
 * is drawn in it, and its negative margin keeps it from pushing the rows apart.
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
          ? "mx-0.5 -my-1 inline-flex h-[1.5em] min-w-[1.5em] px-[0.15em] relative -top-[0.06em] items-center justify-center rounded border border-stroke bg-gray-2 align-middle text-black dark:border-strokedark dark:bg-meta-4 dark:text-white"
          : "inline-flex items-center justify-center text-primary"
      }
    >
      <Icon />
    </span>
  );
};

export default ManualIcon;
