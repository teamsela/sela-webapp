import { eq } from "drizzle-orm";

import { db } from "../db";
import { sampleStudy, study } from "../schema";
import { DEFAULT_SAMPLE_STUDY } from "./data";

/*
  Which study opens as the sample study (/demo), called the Guest Study in the share
  dialog, where a sys_admin picks it. Server only, and not server actions: callers
  check who is asking.
*/

/** The one row there can be. */
const ONLY_ROW = "current";

/** The study picked, or the default while none is, or when the one picked no longer exists. */
export const getSampleStudy = async (): Promise<{ id: string; name: string }> => {
  try {
    const [row] = await db
      .select({ id: study.id, name: study.name })
      .from(sampleStudy)
      .innerJoin(study, eq(study.id, sampleStudy.studyId))
      .where(eq(sampleStudy.id, ONLY_ROW))
      .limit(1);
    if (row) return { id: row.id, name: row.name ?? "" };
  } catch (error) {
    // Table not created yet (scripts/create-sample-study-table.js), or a transient error.
    console.error("Sample study lookup failed:", (error as Error).message);
  }
  return DEFAULT_SAMPLE_STUDY;
};

/** Makes this the sample study, in place of the one before. */
export const setSampleStudy = async (studyId: string, chosenBy: string) => {
  const choice = { studyId, chosenBy, updatedAt: new Date().toISOString() };
  await db
    .insert(sampleStudy)
    .values({ id: ONLY_ROW, ...choice })
    .onConflictDoUpdate({ target: sampleStudy.id, set: choice });
};
