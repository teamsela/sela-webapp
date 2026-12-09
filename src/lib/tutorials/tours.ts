import { ORIENTATION_TOUR } from "./orientationTour";
import type { TourDefinition } from "./tour";

/*
  Which guided tour a tutorial study runs. There is one tutorial now, the
  Psalm 1 orientation ("Orienting to the Interface"), so every tutorial study
  runs it. If more tutorials are added, choose here by the study's passage
  (each tutorial is a different passage; see scripts/create-interface-tutorial.mts).
*/
export const tourForStudy = (study: { book?: string; passage?: string }): TourDefinition => {
  void study;
  return ORIENTATION_TOUR;
};
