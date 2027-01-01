'use client';

import Image from "next/image";
import Link from "next/link";
import { FaBible } from "react-icons/fa";

import { StudyData } from '@/lib/data';

import Tabs from "./Tabs";
import SettingsMenu from "./SettingsMenu";
import Title from "./Title";
import Toolbar from "../Toolbar";
import { ScrollRow } from "../Toolbar/ScrollRow";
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
  isDemo = false,
  isGuest = false,
  onGuestAuth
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
  isGuest?: boolean;
  onGuestAuth?: () => boolean;
}) => {

  const capitalizedBook = study.book.charAt(0).toUpperCase() + study.book.slice(1);

  const logo = <Image width={40} height={40} src={"/images/logo/logo-icon.svg"} alt="Logo" />;

  return (
    // In the page's flow, so the passage and side panel start right below it,
    // whatever its height. Both rows scroll sideways on a narrow screen (ScrollRow).
    <header id="selaHeader" className="relative w-full shrink-0 select-none overflow-x-clip z-50 bg-white drop-shadow-2 z-9999 dark:bg-boxdark dark:drop-shadow-none">
      <ScrollRow className="flex justify-between min-h-16 items-center gap-4 px-6 max-[1420px]:px-4 py-3">
        <div className="flex-1 sm:min-w-0">
          <div className="flex items-center">
            {isGuest ? (
              // A full page load, so the browser warns before a guest's work is lost.
              // eslint-disable-next-line @next/next/no-html-link-for-pages
              <a className="block flex-shrink-0" href="/">{logo}</a>
            ) : (
              <Link className="block flex-shrink-0" href="/">{logo}</Link>
            )}
            <div className="min-w-0 sm:max-lg:max-w-[22vw] text-primary font-bold ml-3">
              <Title study={study} />
            </div>
          </div>
        </div>
        <div className="shrink-0">
          <div className="flex justify-center items-center gap-2">
            <FaBible fontSize="1.1em" />
            <div className="whitespace-nowrap text-base font-medium text-black dark:text-white">{capitalizedBook} {study.passage}</div>
          </div>
        </div>
        <div className="flex-1">
          <div className="flex justify-end items-center gap-2 lg:gap-3">
              <Tabs setInfoPaneAction={setInfoPaneAction} infoPaneAction={infoPaneAction} />

              {/* <LanguageSwitcher /> */}

              {/* <!-- Dark Mode Toggler --> */}
              {/*<DarkModeSwitcher />*/}
              {/* <!-- Dark Mode Toggler --> */}

              {isDemo && (
                <Link
                  href="/sign-up"
                  className="whitespace-nowrap rounded-lg bg-[#FFBF00] py-1.5 px-4 text-center text-sm text-white hover:bg-opacity-90 lg:px-6"
                >
                  Sign Up
                </Link>
              )}

              {/* Settings (Hebrew font, export, account) — replaces the Clerk avatar.
                  Guests see a "Guest · Not saved" button here instead of the avatar. */}
              <SettingsMenu isGuest={isGuest} onGuestAuth={onGuestAuth} />
          </div>
        </div>
      </ScrollRow>

      <div className="flex justify-between items-center">
        <div className="flex-1 min-w-0 border-t border-stroke">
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
