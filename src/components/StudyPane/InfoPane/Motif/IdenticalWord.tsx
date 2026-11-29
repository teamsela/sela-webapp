import { useContext, useMemo } from 'react';

import { WordProps } from "@/lib/data";
import { disambiguateGroupLabels, extractIdenticalWordsFromPassage, groupLabel, groupOccurrences } from "@/lib/utils";

import { FormatContext } from '../../index';
import { IdenticalWordBlock } from "./IdenticalWordBlock";

import SmartHighlight from '@/components/StudyPane/InfoPane/Motif/SmartHighlight';

export type IdenticalWordProps = {
    wordId: number,
    count: number,
    identicalWords: WordProps[],
    /** Hebrew chip text, unpointed: the root letters (ישׁב), or the word's letters (כי) */
    label: string,
    /** English chip text: the root's sense, or the word's gloss */
    gloss: string,
    /** A pointed word from the group (יָשַׁב) for the tooltip */
    word?: string,
};

const IdenticalWord = () => {
    const { ctxPassageProps } = useContext(FormatContext)

    // chips depend only on the passage, not on selection or colour changes
    const identicalWordPropsArray = useMemo<IdenticalWordProps[]>(() => {
        // map of root group (or Strong's number for exact-match words) to the passage's words in it;
        // a word written as several words (אַל־תַּשְׁחֵת) counts once
        const repeated = Array.from(extractIdenticalWordsFromPassage(ctxPassageProps).entries())
            .map(([groupKey, words]) => ({ groupKey, words, count: groupOccurrences(words) }))
            .filter((g) => g.count > 1);
        const labels = disambiguateGroupLabels(repeated.map((g) => groupLabel(g.groupKey, g.words)));
        return repeated
            .map((g, i) => ({
                wordId: g.words[0].wordId,
                count: g.count,
                identicalWords: g.words,
                label: labels[i].hebrew,
                gloss: labels[i].english,
                word: labels[i].word,
            }))
            .sort((a, b) => b.count - a.count);
    }, [ctxPassageProps]);

    return (
        <div className="flex flex-col h-full">
            <div
                style={{ height: 'fit-content' }}
                className=" gap-4 pb-8 overflow-y-auto">
                <div className ="flex flex-wrap">
                    {identicalWordPropsArray.map((idWordProps, index) => (
                        <IdenticalWordBlock key={index} id={idWordProps.wordId}
                            count={idWordProps.count} identicalWords={idWordProps.identicalWords}
                            label={idWordProps.label} gloss={idWordProps.gloss} word={idWordProps.word}/>
                    ))
                    }
                </div>
            </div>
            <div className="w-full bottom-0 left-0 flex justify-center mt-3">
                <SmartHighlight identicalWords={identicalWordPropsArray} />
            </div>
        </div>
    );
};
export default IdenticalWord;
