import type { StropheProps } from "./data";

/** The verses these strophes cover: "4", "10–12" or, across chapters, "1:31–2:3". */
export const verseRange = (strophes: Pick<StropheProps, "lines">[]): string => {
  const words = strophes.flatMap(({ lines }) => lines.flatMap((line) => line.words));
  const first = words[0];
  const last = words.at(-1);
  if (!first || !last) return "";
  if (first.chapter !== last.chapter) return `${first.chapter}:${first.verse}–${last.chapter}:${last.verse}`;
  return first.verse === last.verse ? `${first.verse}` : `${first.verse}–${last.verse}`;
};
