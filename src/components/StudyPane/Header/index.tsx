'use client';

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FaBible } from "react-icons/fa";

import { StudyData } from '@/lib/data';

import Tabs from "./Tabs";
import SettingsMenu from "./SettingsMenu";
import Title from "./Title";
import Toolbar from "../Toolbar";
import dynamic from "next/dynamic";

// The export window (and its PowerPoint and Word code) loads only when it is opened.
const ExportDialog = dynamic(() => import("../Export/ExportDialog"), { ssr: false });
import { BoxDisplayConfig, InfoPaneActionType } from "@/lib/types";

const Header = ({
  study,
  setInfoPaneAction,
  infoPaneAction,
  setScaleValue,
  //color functions
  setColorAction,
  setSelectedColor,
  setBoxStyle,
  setCloneStudyOpen,
  isDemo = false
}: {
  study: StudyData;
  setInfoPaneAction: (arg: InfoPaneActionType) => void;
  infoPaneAction: InfoPaneActionType;
  setScaleValue: (arg: number) => void;
  //color functions
  setColorAction: (arg: number) => void,
  setSelectedColor: (arg: string) => void;
  setBoxStyle: (arg: BoxDisplayConfig) => void;
  setCloneStudyOpen: (arg: boolean) => void;
  isDemo?: boolean;
}) => {

  const [exportOpen, setExportOpen] = useState(false);
  const capitalizedBook = study.book.charAt(0).toUpperCase() + study.book.slice(1);

  return (
    <header id="selaHeader" className="fixed top-0 left-0 w-full z-50 bg-white drop-shadow-2 z-9999 dark:bg-boxdark dark:drop-shadow-none">
      <div className="flex justify-between items-center px-6 py-4 border-b-2" style={{borderColor: 'rgb(203 213 225)'}}>
        <div className="flex-1 justify-left">        
          <div className="flex items-center">
            <Link className="block flex-shrink-0" href="/">
              <Image
                width={46}
                height={46}
                src={"/images/logo/logo-icon.svg"}
                alt="Logo"
              />
            </Link>
            <div className="text-primary font-bold ml-6 pr-6">
              <Title study={study} />
            </div>
          </div>
        </div>
        <div className="flex-1">
          <div className="flex justify-center items-center gap-4 sm:gap-4 px-4">
            <FaBible fontSize="1.5em" />
            <div className="text-black text-md md:text-lg dark:text-white">{capitalizedBook} {study.passage}</div>
          </div>
        </div>
        <div className="flex-1">
          <div className="flex justify-end items-center sm:gap-1 md:gap-2 lg:gap-4">
              <Tabs setInfoPaneAction={setInfoPaneAction} infoPaneAction={infoPaneAction} />

              {/* <LanguageSwitcher /> */}

              {/* <!-- Dark Mode Toggler --> */}
              {/*<DarkModeSwitcher />*/}
              {/* <!-- Dark Mode Toggler --> */}

              {isDemo && (
                <Link
                  href="/sign-up"
                  className="whitespace-nowrap rounded-lg bg-[#FFBF00] py-2 px-4 text-center text-sm text-white hover:bg-opacity-90 lg:px-6"
                >
                  Sign Up
                </Link>
              )}

              {/* Settings (Hebrew font, export, account) — replaces the Clerk avatar */}
              <SettingsMenu onExport={() => setExportOpen(true)} />
              {exportOpen && <ExportDialog study={study} onClose={() => setExportOpen(false)} />}
          </div>
        </div>
      </div>

      <div className="flex justify-between items-center">
        <div className="flex-1">
          <Toolbar
            study={study}
            setScaleValue={setScaleValue}
            //color functions
            setColorAction={setColorAction}
            setSelectedColor={setSelectedColor}
            setBoxStyle={setBoxStyle}
            setCloneStudyOpen={setCloneStudyOpen}
          />        
        </div>
      </div>
    </header>
  );
};

export default Header;
