import { StropheHeading } from "@/lib/types";

// The notes JSON with `title` set as the heading of one strophe in one layer.
export const withStropheHeading = (
  studyNotes: string | undefined,
  layerId: number,
  stropheId: number,
  title: string,
  firstWordId: number,
  lastWordId: number,
): string => {
  let parsed: Record<string, unknown> = { main: "" };
  try {
    if (studyNotes) parsed = JSON.parse(studyNotes) ?? parsed;
  } catch {
    /* malformed: start over */
  }

  const layerKey = String(layerId);
  const layerStrophes = { ...((parsed.layerStrophes as Record<string, StropheHeading[]>) ?? {}) };
  // Seed layer 0 from the root strophes array on first write.
  if (!layerStrophes["0"] && Array.isArray(parsed.strophes)) {
    layerStrophes["0"] = [...(parsed.strophes as StropheHeading[])];
  }
  const list: StropheHeading[] = Array.isArray(layerStrophes[layerKey]) ? [...layerStrophes[layerKey]] : [];
  while (list.length <= stropheId) {
    list.push({ title: "", text: "", firstWordId: -1, lastWordId: -1 });
  }
  list[stropheId] = { title, text: "", firstWordId, lastWordId };
  layerStrophes[layerKey] = list;

  return JSON.stringify({ ...parsed, layerStrophes });
};

/*
  Undo/redo carries strophe headings (not layer notes or the main note: those
  editors have their own undo). `headingsOf` takes just the heading arrays out
  of the notes JSON; `withHeadings` puts them back, leaving every other part of
  the notes as it is.
*/
type HeadingParts = { strophes: StropheHeading[] | null; layerStrophes: Record<string, StropheHeading[]> | null };

const parseNotes = (studyNotes: string | undefined): Record<string, unknown> => {
  try {
    const parsed = studyNotes ? JSON.parse(studyNotes) : null;
    return parsed && typeof parsed === "object" ? parsed : { main: "" };
  } catch {
    return { main: "" };
  }
};

export const headingsOf = (studyNotes: string | undefined): string => {
  const parsed = parseNotes(studyNotes);
  const parts: HeadingParts = {
    strophes: Array.isArray(parsed.strophes) ? (parsed.strophes as StropheHeading[]) : null,
    layerStrophes: (parsed.layerStrophes as Record<string, StropheHeading[]>) ?? null,
  };
  return JSON.stringify(parts);
};

export const withHeadings = (studyNotes: string | undefined, headings: string): string => {
  const parsed = parseNotes(studyNotes);
  let parts: HeadingParts = { strophes: null, layerStrophes: null };
  try {
    parts = JSON.parse(headings) as HeadingParts;
  } catch {
    return studyNotes ?? "";
  }
  const next: Record<string, unknown> = { ...parsed };
  if (parts.strophes) next.strophes = parts.strophes;
  else delete next.strophes;
  if (parts.layerStrophes) next.layerStrophes = parts.layerStrophes;
  else delete next.layerStrophes;
  return JSON.stringify(next);
};

/** Save the notes JSON (headings live there). Practice studies are never saved. */
export const saveStudyNotes = (studyId: string | undefined, payload: string, practice: boolean) => {
  if (!studyId || practice) return;
  fetch("/api/noteSync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ studyId, text: payload }),
    keepalive: true,
  })
    .then((res) => {
      if (!res.ok) throw new Error("Save failed");
    })
    .catch((err) => console.error("Study notes save error:", err));
};
