import React, { useContext, useState } from "react";

import { UndoBtn, RedoBtn, ColorActionBtn, ClearFormatBtn, 
  IndentBtn, UniformWidthBtn, StructureUpdateBtn, CloneStudyBtn, 
  ClearAllFormatBtn, EditWordBtn, BoxlessBtn,
  StanzaLayoutBtn, WrapTextBtn} from "./Buttons";
import ScaleDropDown from "./ScaleDropDown";
import { ScrollRow } from "./ScrollRow";
import { FormatContext } from '../index';
import { ColorActionType, StructureUpdateType, BoxDisplayConfig, LanguageMode } from "@/lib/types";
import { StudyData } from '@/lib/data';

import LanguageSwitcher from "../Header/LanguageSwitcher";
import ButtonInfoModal, { InfoModalSection } from "@/components/Modals/Toolbar/ButtonInfoModal";

/*
  One group of toolbar buttons. Every group has the same two rows, so all
  the icons sit on one line: a heading row (the group's name and its ⓘ) and a
  row of buttons, each the same square, evenly spaced. Groups are divided by a
  thin line. Laptop screens get tighter spacing, so they all still fit;
  narrower ones scroll the row (ScrollRow).
*/
const Group = ({
  section,
  tour,
  info,
  last = false,
  children,
}: {
  section: InfoModalSection;
  tour?: string;
  info: { activeSection: InfoModalSection | null; setActiveSection: (s: InfoModalSection | null) => void };
  last?: boolean;
  children: React.ReactNode;
}) => (
  <div className={`flex flex-col items-center px-2 max-[1420px]:px-1 border-stroke ${last ? "" : "border-r"}`} data-tour={tour}>
    <div className="flex h-4 w-full items-center">
      <ButtonInfoModal section={section} activeSection={info.activeSection} setActiveSection={info.setActiveSection} />
    </div>
    <div className="flex h-10 flex-row items-center gap-1 max-[1420px]:gap-0">{children}</div>
  </div>
);

// How the passage is shown, apart from the tools that edit it: wrapping, stanza
// layout and language, in the same order whether editing or viewing.
const ViewButtons = () => (
  <>
    <WrapTextBtn />
    <StanzaLayoutBtn />
    <span className="mx-1 h-5 w-px shrink-0 bg-stroke" aria-hidden="true" />
    <LanguageSwitcher />
  </>
);

const Toolbar = ({
  study,
  setScaleValue,
  //color functions
  setColorAction,
  setSelectedColor,
  setBoxStyle,
  setCloneStudyOpen
}: {
  study: StudyData;
  setScaleValue: (arg: number) => void;
  //color functions
  setColorAction: (arg: number) => void,
  setSelectedColor: (arg: string) => void;
  setBoxStyle: (arg: BoxDisplayConfig) => void,
  setCloneStudyOpen: (arg: boolean) => void;
}) => {

  const { ctxInViewMode, ctxLanguageMode } = useContext(FormatContext);
  const [activeInfoSection, setActiveInfoSection] = useState<InfoModalSection | null>(null);

  const isHebrew = (ctxLanguageMode == LanguageMode.Hebrew);
  const info = { activeSection: activeInfoSection, setActiveSection: setActiveInfoSection };

  /* TODO: may need to refactor this part after more features are added to view mode*/
  return (
    <ScrollRow className="px-6 max-[1420px]:px-3 py-2 bg-white hbFontExemption">

      { // only show zoom in/out & uniform width buttons in view only mode
        ctxInViewMode ?
          (
            <div className="flex flex-row items-center justify-between space-x-4">
              <div className="flex h-8 items-center gap-1">
                <ScaleDropDown setScaleValue={setScaleValue} />
                <ViewButtons />
                <UniformWidthBtn setBoxStyle={setBoxStyle} />
              </div>
              <div className="flex h-8 items-center justify-end gap-3">
                {
                  (study.model || study.scriptura) &&
                  (
                    <CloneStudyBtn setCloneStudyOpen={setCloneStudyOpen} />
                  )
                }
              </div>
            </div>
          )
        : (
            <div className="flex">
              <Group section="History" info={info}>
                <UndoBtn />
                <RedoBtn />
              </Group>
              <Group section="Zoom" info={info}>
                <ScaleDropDown setScaleValue={setScaleValue} />
              </Group>
              <Group section="View" tour="group-view" info={info}>
                <ViewButtons />
              </Group>
              <Group section="Color" tour="group-format" info={info}>
                <ColorActionBtn colorAction={ColorActionType.colorFill} setColorAction={setColorAction} setSelectedColor={setSelectedColor} />
                <ColorActionBtn colorAction={ColorActionType.borderColor} setColorAction={setColorAction} setSelectedColor={setSelectedColor} />
                <ColorActionBtn colorAction={ColorActionType.textColor} setColorAction={setColorAction} setSelectedColor={setSelectedColor} />
                <ClearFormatBtn setColorAction={setColorAction} />
                <ClearAllFormatBtn setColorAction={setColorAction} />
              </Group>
              <Group section="Word Box" tour="group-word" info={info}>
                <BoxlessBtn setBoxStyle={setBoxStyle}/>
                <UniformWidthBtn setBoxStyle={setBoxStyle} />
                <IndentBtn leftIndent={true} />
                <IndentBtn leftIndent={false} />
                <EditWordBtn />
              </Group>
              <Group section="Line" tour="group-line" info={info}>
                <StructureUpdateBtn updateType={StructureUpdateType.newLine} toolTip="New line" />
                <StructureUpdateBtn updateType={StructureUpdateType.mergeWithPrevLine} toolTip="Merge with previous line" />
                <StructureUpdateBtn updateType={StructureUpdateType.mergeWithNextLine} toolTip="Merge with next line" />
              </Group>
              <Group section="Strophe" tour="group-strophe" info={info}>
                <StructureUpdateBtn updateType={StructureUpdateType.newStrophe} toolTip="New strophe" />
                <StructureUpdateBtn updateType={StructureUpdateType.mergeWithPrevStrophe} toolTip="Merge with previous strophe" />
                <StructureUpdateBtn updateType={StructureUpdateType.mergeWithNextStrophe} toolTip="Merge with next strophe" />
              </Group>
              <Group section="Stanza" tour="group-stanza" info={info} last>
                <StructureUpdateBtn updateType={StructureUpdateType.newStanza} toolTip="New stanza" />
                <StructureUpdateBtn updateType={isHebrew ? StructureUpdateType.mergeWithNextStanza : StructureUpdateType.mergeWithPrevStanza} toolTip={isHebrew ? "Merge with next stanza" : "Merge with previous stanza"} />
                <StructureUpdateBtn updateType={isHebrew ? StructureUpdateType.mergeWithPrevStanza : StructureUpdateType.mergeWithNextStanza} toolTip={isHebrew ? "Merge with previous stanza" : "Merge with next stanza"} />
              </Group>
            </div>
            )
      }
    </ScrollRow>
  );
};


export default Toolbar;
