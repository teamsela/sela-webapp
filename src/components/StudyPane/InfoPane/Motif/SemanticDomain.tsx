import { useContext, useMemo, useState } from "react";
import { WordProps } from "@/lib/data";
import { semanticDomainLabel } from "@/lib/semanticDomains/labels";
import { CategoryBlock } from "./CategoryBlock";
import { FormatContext } from "../..";

/*
  Motif > Semantic Domains: the passage's nouns, verbs and adjectives grouped by their SDBH lexical
  domain (Reinier de Blois, UBS, CC BY-SA 4.0). Same labels and click behaviour as Categories, and
  likewise no Smart Highlight: one word can belong to two domains, so coloring every domain at once
  would make colors fight over words.
*/

type DomainGroup = { strongNumbers: number[]; count: number; wordProps: WordProps[] };

/** Hover text: the domain's place in SDBH's tree, its description, and the words it holds here. */
export function domainTooltip(code: string, words: WordProps[]): string {
  const info = semanticDomainLabel(code);
  const glosses = Array.from(new Set(words.map((w) => w.gloss).filter(Boolean)));
  return [info?.path, info?.description, glosses.length ? `In this passage: ${glosses.join(", ")}` : ""]
    .filter(Boolean)
    .join("\n");
}

const SemanticDomain = () => {
  const { ctxPassageProps } = useContext(FormatContext);
  const [selectedCategory, setSelectedCategory] = useState<String>("");
  const [lastSelectedWords, setLastSelectedWords] = useState<WordProps[]>([]);

  const groups = useMemo(() => {
    const byCode = new Map<string, DomainGroup>();
    ctxPassageProps.stanzaProps.forEach((stanza) =>
      stanza.strophes.forEach((strophe) =>
        strophe.lines.forEach((line) =>
          line.words.forEach((word) => {
            (word.motifData?.semanticDomains ?? []).forEach((code) => {
              const group = byCode.get(code) ?? { strongNumbers: [], count: 0, wordProps: [] };
              if (!group.strongNumbers.includes(word.strongNumber)) {
                group.strongNumbers.push(word.strongNumber);
              }
              group.wordProps.push(word);
              group.count++;
              byCode.set(code, group);
            });
          })
        )
      )
    );
    // like Categories: only domains with two or more different words, most frequent first
    return Array.from(byCode.entries())
      .filter(([code, group]) => group.strongNumbers.length > 1 && semanticDomainLabel(code))
      .sort((a, b) => b[1].count - a[1].count);
  }, [ctxPassageProps]);

  const note = (
    <p className="mb-3 text-xs leading-relaxed text-body dark:text-bodydark">
      From the <span className="font-medium">Semantic Dictionary of Biblical Hebrew</span> by Reinier de Blois (United Bible
      Societies): a scholarly dictionary that classifies every use of a word by its meaning. Words share a label because the
      dictionary puts those senses in the same domain, not because they sound alike or were paired by hand.
    </p>
  );

  if (groups.length === 0) {
    return (
      <div>
        {note}
        <p className="text-sm text-body">No two different words in this passage share a semantic domain.</p>
      </div>
    );
  }

  return (
    <div className="flex-col h-full">
      {note}
      <div style={{ height: "80%" }} className="gap-4 pb-8 overflow-y-auto">
        <div className="flex flex-wrap">
          {groups.map(([code, value], index) => (
            <div key={code}>
              <CategoryBlock
                category={semanticDomainLabel(code)!.label}
                index={index}
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                value={value}
                lastSelectedWords={lastSelectedWords}
                setLastSelectedWords={setLastSelectedWords}
                title={domainTooltip(code, value.wordProps)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SemanticDomain;
