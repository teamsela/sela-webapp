import type { WordMap, WordProps } from "./data";

/**
  The structure a new study starts with: each chapter after the first starts its
  own stanza. Written as ordinary stanza breaks, so they can be merged, moved and
  undone like the user's own, and studies that already exist stay as they are.
*/
export const chapterStanzas = (bibleData: Pick<WordProps, "wordId" | "chapter">[]): WordMap => {
  const words: WordMap = {};
  bibleData.forEach((word, i) => {
    if (i > 0 && word.chapter !== bibleData[i - 1].chapter) words[word.wordId] = { stanzaDiv: true, stropheDiv: true };
  });
  return words;
};
