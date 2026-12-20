import { BoxDisplayConfig, LanguageMode, NonEnglishDisplayMode } from "@/lib/types"
import type { PersonGenderNumberCode } from "@/lib/personGenderNumber";
import type { RootRef } from "@/lib/roots";

// The /demo route opens this real, shared study (also at
// /study/guest_psalm1_template/view). Visitors can mark it up, but their
// changes are never saved; only the study's owner can update the template.
export const DEMO_STUDY_ID = "rec_guest_psalm1_template";

export type ColorSource = "syntax" | "motif" | "structure" | "pausal";

export type ColorData = {
    fill?: string;
    border?: string;
    text?: string;
    source?: ColorSource;
}

export type WordMetadata = {
    indent?: number;
    lineBreak?: boolean;
    ignoreNewLine?: boolean; // ignore the new line in default Bible data
    stanzaDiv?: boolean;
    stanzaMd?: StanzaMetadata;
    stropheDiv?: boolean;
    stropheMd?: StropheMetadata;
    color?: ColorData;
    glossOverride?: string; // optional custom English text
}

export type WordMap = {
    [id: number]: WordMetadata
}

export type StropheMetadata = {
    expanded?: boolean;
    color?: ColorData;
    notes?: string;
}

export type StropheMap = {
    [id: number]: StropheMetadata;
}

export type StanzaMetadata = {
    expanded?: boolean;
    title?: string;
}

export type StanzaMap = {
    [id: number]: StanzaMetadata
}

export type LayerDef = {
    id: number;
    name: string;
    fill: string;
    border: string;
    text: string;
};

export type StudyMetadata = {
    words: WordMap;
    scaleValue?: number;
    boxStyle?: BoxDisplayConfig;
    lang?: LanguageMode;
    nonEnglishDisplayMode?: NonEnglishDisplayMode;
    layerDefs?: LayerDef[];
    layerWordMaps?: Record<string, WordMap>;
    activeLayerId?: number;
    personGenderNumberHighlights?: Record<string, PersonGenderNumberCode[]>;
    /**
      Names for the colours a study uses, shown in the key of print and slide
      exports. Keyed by layer id, or "highlights" for Smart Highlight colours;
      within that by colour key ("fill|#E3E6F7", "sborder|#3C50E0", see
      lib/export/study).
    */
    colorLabels?: Record<string, Record<string, string>>;
    /**
      How the colours make up the key (the legend), by layer id: colours left
      out or kept in, colours combined into one entry, and colours kept from
      being combined automatically. See lib/colourKey.
    */
    colorKey?: Record<string, ColourKeySettings>;
    /**
      The study's own labels (sigla such as A, B′, "Inclusio"), by layer id.
      See lib/labels.
    */
    labels?: Record<string, StudyLabel[]>;
}

/** What a label is on: a run of words, or the line, strophe or stanza holding its first word. */
export type LabelTarget = "words" | "line" | "strophe" | "stanza";

export type StudyLabel = {
    id: string;
    /** The label itself: "A", "B′", "X", "Inclusio". */
    text: string;
    /** What it stands for, for the key ("Blessed is the man"). */
    note?: string;
    on: LabelTarget;
    /** The words labelled (a run, in order); for a line, strophe or stanza, its first word. */
    words: number[];
}

/** A layer's legend settings. Colours are named "scope/key" ("0/fill|#E3E6F7", "highlights/syntax:fill|#F8BBD0"). */
export type ColourKeySettings = {
    /** Left out of the key by the user. */
    out?: string[];
    /** Kept in by the user, though the legend would leave them out (neutral colours). */
    keep?: string[];
    /** Combined by the user into one entry; the first colour holds the entry's name. */
    groups?: string[][];
    /** Never combined automatically (the user split them). */
    apart?: string[];
    /**
      Entries whose places are labelled one by one (A, A′, A″ …), by entry
      id: the base label, how repeats are marked, a note for the key, and
      labels the user typed for particular places (by the place's first word).
    */
    places?: Record<string, PlaceLabels>;
}

export type PlaceLabels = {
    base: string;
    style: "prime" | "sub";
    note?: string;
    edits?: Record<string, string>;
}

export interface StudyProps {
    studyId: string;
    name: string;
    owner: string | undefined;
    passage: string;
    public: boolean;
    starred?: boolean;
    lastUpdated?: string;
    metadata: StudyMetadata;
}

export type LexiconData = {
    strongCode: string;
    lemma: string;
    gloss: string;
}

export type MotifData = {
    /** Dictionary form (BDB) for words without a root; legacy lexicon lemma otherwise. */
    lemma: string;
    /** English gloss of `lemma`, for words without a root. */
    lemmaGloss?: string;
    categories: string[];
    /** English qualifier for lemmaGloss, used only to tell apart chips that share a label. */
    lemmaQualifier?: string;
    /** Root group (see src/lib/roots). Undefined for particles and unrooted words. */
    root?: RootRef;
    /** Proper name: left out of Repeated Roots (God's names are root groups instead). */
    isName?: boolean;
    /** Later part of a word written as several words (אַל־תַּשְׁחֵת): same occurrence as the part before it. */
    compoundPart?: boolean;
    /** This word's own form and English label within its root family (see src/lib/roots). */
    member?: { word: string; label: string };
}

export type WordInformation = {
    hebrew: string;
    transliteration: string;
    gloss: string;
    morphology: string;
    strongsNumber: string;
    meaning: string;
};

export interface WordProps {
    wordId: number;
    stanzaId: number;
    stropheId: number;
    lineId: number;
    chapter: number;
    verse: number;
    strongNumber: number;
    wlcWord: string;
    passageTransliteration?: string;
    gloss: string;
    ETCBCgloss: string | undefined;
    morphology?: string;
    metadata: WordMetadata;
    newLine: boolean;
    BSBnewLine: boolean;
    newVerse: boolean;
    BSBstanzaBreak?: boolean;
    showVerseNum: boolean;
    firstWordInStrophe: boolean;
    firstStropheInStanza: boolean;
    lastStropheInStanza: boolean;
    motifData: MotifData;
    wordInformation?: WordInformation;
}

export interface LineProps {
    lineId: number; // line id
    words: WordProps[];
    paragraphBreakBefore?: boolean;
}

export interface StropheProps {
    stropheId: number; // strophe id
    stanzaId?: number; // located in which stanza
    metadata: StropheMetadata;
    lines: LineProps[];
    firstStropheInStanza?: boolean;
    lastStropheInStanza?: boolean;    
}

export interface StanzaProps {
    stanzaId: number; // stanza id
    metadata: StanzaMetadata;
    strophes: StropheProps[]
}

export type PassageProps = {
    stanzaProps: StanzaProps[];
    stanzaCount: number;
    stropheCount: number;
}

export type LayerData = {
    order: number;
    name: string;
    color: ColorData;
    notes: string;
    metadata: StudyMetadata;
}

export interface StudyData {
    id: string;
    name: string;
    owner: string | undefined;
    ownerDisplayName?: string;
    ownerAvatarUrl?: string;
    book: string;
    passage: string;
    public: boolean;
    starred?: boolean;
    model?: boolean;
    scriptura?: boolean;
    tutorial?: boolean;
    lastUpdated?: Date;
    createdAt?: Date;
    metadata: StudyMetadata; // to be deprecated
    //layers: LayerData[];
    notes: string;
}

export type PassageStaticData = {
    study: StudyData;
    bibleData: WordProps[];
}

export type FetchStudiesResult = {
    records: StudyData[];
    totalPages: number;
}

// TO BE DEPRECATED - START
export type HebWord = {
    id: number;
    book: string;
    chapter: number;
    verse: number;
    strongNumber: number;
    wlcWord: string;
    gloss: string;
    ETCBCgloss: string | undefined;
    morphology?: string;
    colorFill: string;
    borderColor: string;
    textColor: string;
    numIndent: number;
    lineId: number | undefined;
    showVerseNum: boolean;
    lineBreak?: boolean;
    stropheId: number | undefined;
    stropheDiv?: boolean;
    lastLineInStrophe: boolean;
    firstWordInStrophe: boolean;
    stanzaId: number | undefined;
    stanzaDiv?: boolean;
    firstStropheInStanza: boolean;
    lastStropheInStanza: boolean;
    lemma: string | undefined;
    categories: string[];
}

export type LineData = {
    id: number; // line id
    words: HebWord[];
}

export type StropheData = {
    id: number; // strophe id
    colorFill?: string;
    borderColor?: string;
    expanded?: boolean;
    lines: LineData[];
    firstStropheInStanza?: boolean;
    lastStropheInStanza?: boolean;    
}

export type StanzaData = {
    id: number; // stanza id
    expanded?: boolean;
    strophes: StropheData[]
}

export type PassageData = {
    studyId: string; // study id
    stanzas: StanzaData[];
}
// TO BE DEPRECATED - END

export type ClassroomRole = 'member' | 'admin';

export type ClassroomSummary = {
    id: string;
    name: string;
    canManage: boolean; // viewer is a sys_admin or an admin of this classroom
}

export type MyClassroomsResult = {
    isClassAdmin: boolean; // may create classrooms (class_admin or sys_admin)
    isSysAdmin: boolean;
    classrooms: ClassroomSummary[];
}

export type ClassroomMemberInfo = {
    email: string;
    role: ClassroomRole;
    displayName?: string;
    hasAccount: boolean;
}

export type ClassroomDetails = {
    id: string;
    name: string;
    canManage: boolean;       // rename, invite and remove members
    canManageAdmins: boolean; // grant/revoke classroom admin (sys_admin only)
    members: ClassroomMemberInfo[]; // only populated when canManage
}

export type ClassroomOverview = {
    id: string;
    name: string;
    createdAt?: string;
    admins: string[]; // emails
    memberCount: number;
    studyCount: number;
}

export type ShareTarget = ClassroomSummary & {
    shared: boolean;
}

// Everything the share dialog shows for one of the viewer's studies.
export type StudySharing = {
    isSysAdmin: boolean;
    public: boolean;
    model: boolean;      // listed under Pre-Marked Studies (sys_admin only)
    scriptura: boolean;  // listed under Scriptura Studies (sys_admin only)
    classrooms: ShareTarget[];
}

export type StudySharingUpdate = {
    public: boolean;
    model?: boolean;
    scriptura?: boolean;
    classroomIds: string[];
}
