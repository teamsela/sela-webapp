import React, { useContext, useEffect, useState } from 'react';
import { chipBorderColor } from "@/lib/colors";

import { WordProps } from '@/lib/data';
import { ColorActionType, LanguageMode } from "@/lib/types";
import { DEFAULT_BORDER_COLOR, DEFAULT_COLOR_FILL, DEFAULT_TEXT_COLOR, FormatContext } from '../../index';
import { deriveUniformWordPalette } from '@/lib/utils';
import { applyVocalization } from '@/lib/vocalization';

export const IdenticalWordBlock = ({
  id, count, identicalWords, label, gloss, word
}: {
  id: number,
  count: number,
  identicalWords: WordProps[],
  label: string,
  gloss: string,
  word?: string
}) => {

  const { ctxColorAction, ctxSelectedColor,
    ctxSelectedWords, ctxSetNumSelectedWords, ctxSetSelectedWords, ctxLanguageMode, ctxWordsColorMap, ctxStudyMetadata, ctxVocalization } = useContext(FormatContext)

  const uniformPalette = deriveUniformWordPalette(identicalWords, {
    colorMap: ctxWordsColorMap,
    metadataMap: ctxStudyMetadata.words,
  });

  const [colorFillLocal, setColorFillLocal] = useState(uniformPalette?.fill ?? DEFAULT_COLOR_FILL);
  const [textColorLocal, setTextColorLocal] = useState(uniformPalette?.text ?? DEFAULT_TEXT_COLOR);
  const [borderColorLocal, setBorderColorLocal] = useState(uniformPalette?.border ?? DEFAULT_BORDER_COLOR);

  const [selected, setSelected] = useState(false);

  const isHebrew = (ctxLanguageMode == LanguageMode.Hebrew);

  // select the block if all identicalWords words are selected in the studyPane, otherwise unselect it
  useEffect(() => {
    const allSelected = identicalWords.every(word => ctxSelectedWords.some(w => w.wordId === word.wordId));
    setSelected(allSelected);
  }, [ctxSelectedWords, identicalWords]);

  useEffect(() => {
    if (uniformPalette) {
      setColorFillLocal(uniformPalette.fill ?? DEFAULT_COLOR_FILL);
      setTextColorLocal(uniformPalette.text ?? DEFAULT_TEXT_COLOR);
      setBorderColorLocal(uniformPalette.border ?? DEFAULT_BORDER_COLOR);
    } else {
      setColorFillLocal(DEFAULT_COLOR_FILL);
      setTextColorLocal(DEFAULT_TEXT_COLOR);
      setBorderColorLocal(DEFAULT_BORDER_COLOR);
    }
  }, [uniformPalette]);

;

  const handleClick = (e: React.MouseEvent) => {
      const idsToToggle = new Set(identicalWords.map((word) => word.wordId));
      const allSelected = identicalWords.every((word) => ctxSelectedWords.some(w => w.wordId === word.wordId));
      let updatedSelection = [...ctxSelectedWords];

      if (allSelected) {
        updatedSelection = updatedSelection.filter((word) => !idsToToggle.has(word.wordId));
      } else {
        const existingIds = new Set(updatedSelection.map((word) => word.wordId));
        identicalWords.forEach((word) => {
          if (!existingIds.has(word.wordId)) {
            updatedSelection.push(word);
            existingIds.add(word.wordId);
          }
        });
      }

      ctxSetSelectedWords(updatedSelection);
      ctxSetNumSelectedWords(updatedSelection.length);
  };

  return (
    <div className="flex my-1" data-tour-content>
      <div
        id={id.toString()}
        key={id}
        className={`wordBlock mx-1 ClickBlock ${selected ? 'rounded border outline outline-offset-1 outline-[3px] outline-[#FFC300] drop-shadow-md' : 'rounded border outline-offset-[-4px]'}`}
        data-clicktype="clickable"
        style={
          {
            background: `${colorFillLocal}`,
            border: `2px solid ${chipBorderColor(colorFillLocal, borderColorLocal)}`,
            color: `${textColorLocal}`,
          }
        }>
        <span
          className="flex mx-1 my-1"
          onClick={handleClick}
          data-tour="motif-chip"
          data-strong={identicalWords[0].strongNumber}
        >
          <span
            className={`flex select-none px-2 py-1 items-center justify-center text-center hover:opacity-60 leading-none text-lg`}
            // tooltip: a pointed word from the root's family and its sense ("יָשַׁב · sit");
            // in English mode, the Hebrew root and that word
            // (chip labels keep their own pointing: vowels there only tell apart roots with the same letters)
            title={(() => {
              const shownWord = word ? applyVocalization(word, ctxVocalization) : word;
              return isHebrew ? (shownWord ? `${shownWord} · ${gloss}` : gloss) : (shownWord && word !== label ? `${label} · ${shownWord}` : label);
            })()}
          >
            {isHebrew ? label : gloss}</span>
          <span className="flex h-6.5 w-full min-w-6.5 max-w-6.5 items-center justify-center rounded-full bg-[#EFEFEF] text-black text-sm">{count}</span>
        </span>
      </div>
    </div>
  );

}
