import { ORIENTATION_TOUR_ID } from "./orientationTour";
import { tourForStudy } from "./tours";

/*
  What the dashboard's Tutorials page says about each tutorial: a one-line
  summary for its card, then on its own page a description, how long it
  takes and what it covers. Keyed by the tour the tutorial study runs (see
  tourForStudy), since the study itself only stores a name and a passage.
*/
export type TutorialInfo = {
  title: string;
  /** The passage it works through, shown under the title. */
  passage: string;
  /** One line, for the card in the list. */
  summary: string;
  description: string;
  /** How long it takes, e.g. "About 15 minutes". */
  duration: string;
  /** What it covers, in the order the tutorial takes it: a topic and a short line on it. */
  covers: { topic: string; detail: string }[];
};

const CATALOG: Record<string, TutorialInfo> = {
  [ORIENTATION_TOUR_ID]: {
    title: "Orientation",
    passage: "Psalm 1",
    summary: "A hands-on tour of Sela’s workspace and its core tools.",
    description:
      "A hands-on introduction to Sela’s workspace. Working through Psalm 1, you’ll use each core tool yourself, guided one step at a time. It runs in a practice copy, so nothing you do changes your own studies.",
    duration: "About 10 minutes",
    covers: [
      // In the order the tutorial takes them.
      { topic: "Word boxes", detail: "how the text is laid out, one Hebrew word per box" },
      { topic: "Strophes and stanzas", detail: "dividing a text into its literary units" },
      { topic: "Headings", detail: "naming strophes and stanzas so the structure reads like an outline" },
      { topic: "Color tools", detail: "marking repeated words with fill, border and font color" },
      { topic: "Smart Tools", detail: "tracing motifs and literary patterns" },
      { topic: "Layers", detail: "keeping each set of notes and markings on its own layer" },
    ],
  },
};

/** What to show for a tutorial study (falls back to its own name). */
export const tutorialInfo = (study: { name: string; book?: string; passage?: string }): TutorialInfo =>
  CATALOG[tourForStudy(study).id] ?? {
    title: study.name,
    passage: "",
    summary: "",
    description: "",
    duration: "",
    covers: [],
  };
