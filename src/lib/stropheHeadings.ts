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
