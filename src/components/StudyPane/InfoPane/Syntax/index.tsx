import React, { useContext, useMemo, useState } from "react";

import { partsOfSpeechPalette, verbConjugationPalette, verbalStemPalette } from "@/lib/smartHighlightPalettes";
import { ColorData, PassageProps, WordProps } from "@/lib/data";
import { SyntaxType } from "@/lib/types";
import { DEFAULT_COLOR_FILL } from "@/lib/colors";
import { deriveUniformWordPalette, deriveUniformFill } from "@/lib/utils";

import { FormatContext } from "../..";
import AccordionToggleIcon from "../common/AccordionToggleIcon";
import SyntaxLabel, { LabelPalette } from "./SyntaxLabel";
import SyntaxSmartHighlight from "./SmartHighlight";
import { HighlightGroup, useHighlightManager } from "../useHighlightManager";
import { PRESERVE_CUSTOM_COLORS_ON_SMART_HIGHLIGHT } from "@/lib/featureFlags";
import PgnAffixes from "./PgnAffixes";
import PersonGenderNumber from "./PersonGenderNumber";
import VerbConjugationsInfo from "./VerbConjugationsInfo";
import { decideSmartHighlight, isClearHighlightState } from "../smartHighlight";
import { usePanelSection } from "../common/usePanelSection";
import { ManualInfoButton } from "@/components/Help/ManualInfoDialog";

const PartsOfSpeechInfo = () => (
  <ManualInfoButton sectionId="parts-of-speech" label="About parts of speech" title="Parts of Speech" />
);
const VerbalStemsInfo = () => (
  <ManualInfoButton sectionId="verbal-stems" label="About verbal stems" title="Verbal Stems" />
);

export type MorphFeatures = {
  tokens: Set<string>;
  orderedTokens: string[];
  normalizedSegments: string[];
};

type SyntaxLabelDefinition = {
  id: string;
  label: string;
  palette?: LabelPalette;
  predicate: (features: MorphFeatures) => boolean;
  highlightable?: boolean;
  /**
   * False keeps the chip out of the whole-section Smart Highlight; it is still
   * selectable and is coloured when selected before pressing Smart Highlight.
   */
  inDefaultHighlight?: boolean;
};

type SyntaxSectionDefinition = {
  id: string;
  type: SyntaxType;
  title: string;
  labels: SyntaxLabelDefinition[];
  highlightable?: boolean;
  /** Optional info button shown beside the section title. */
  Info?: React.ComponentType;
};

const derivedMorphTokenPatterns = [
  "CONJ",
  "IMPERF",
  "IMPERFECT",
  "PERF",
  "PERFECT",
  "PART",
  "PARTICIPLE",
  "COHORT",
  "COHORTATIVE",
  "JUS",
  "JUSSIVE",
  "IMPERATIVE",
  "QAL",
  "NIPHAL",
  "PIEL",
  "PUAL",
  "HIFIL",
  "HIPHIL",
  "HOFAL",
  "HITPAEL",
  "HITHPAEL",
];

const shouldSkipDerivedPattern = (token: string, pattern: string): boolean => {
  if ((pattern === "PERF" || pattern === "PERFECT") && token.includes("IMPERF")) {
    return true;
  }
  return false;
};

const addDerivedTokens = (token: string, target: Set<string>) => {
  derivedMorphTokenPatterns.forEach((pattern) => {
    if (token.includes(pattern) && !shouldSkipDerivedPattern(token, pattern)) {
      target.add(pattern);
    }
  });
};

const PROPER_PATTERNS = [/PROPER/, /PROPN/, /^NP/, /NOUNPROP/];

const isProperNoun = (features: MorphFeatures): boolean => {

  const hasProperToken = Array.from(features.tokens).some((token) =>
    PROPER_PATTERNS.some((pattern) => pattern.test(token)),
  );

  if (hasProperToken) {
    return true;
  }

  return features.normalizedSegments.some((segment) =>
    PROPER_PATTERNS.some((pattern) => pattern.test(segment)),
  );
};

const hasPrepositionComponent = (features: MorphFeatures): boolean => {
  if (!features.tokens.has("PREP")) {
    return false;
  }

  const firstPrepIndex = features.orderedTokens.findIndex((token) => token === "PREP");
  if (firstPrepIndex === -1) {
    return false;
  }

  const firstProperIndex = features.orderedTokens.findIndex((token) =>
    PROPER_PATTERNS.some((pattern) => pattern.test(token)),
  );

  if (firstProperIndex === -1) {
    return true;
  }

  return firstPrepIndex < firstProperIndex;
};

const isObjectMarker = (features: MorphFeatures): boolean => {
  const hasSegmentMatch = features.normalizedSegments.some((segment) =>
    segment.includes("DIROBJ"),
  );

  if (hasSegmentMatch) {
    return true;
  }

  const patterns = [/DIROBJ/, /OBJMK/, /OBJECTMARK/];
  return Array.from(features.tokens).some((token) =>
    patterns.some((pattern) => pattern.test(token)),
  );
};

const partsOfSpeechLabels: SyntaxLabelDefinition[] = [
  {
    id: "pos-verb",
    label: "Verb",
    palette: partsOfSpeechPalette["pos-verb"],
    predicate: (features) => features.tokens.has("V"),
    highlightable: true,
  },
  {
    id: "pos-noun",
    label: "Noun",
    palette: partsOfSpeechPalette["pos-noun"],
    predicate: (features) => features.tokens.has("N") && !isProperNoun(features),
    highlightable: true,
  },
  {
    id: "pos-adjective",
    label: "Adjective",
    palette: partsOfSpeechPalette["pos-adjective"],
    predicate: (features) => features.tokens.has("ADJ"),
    highlightable: true,
  },
  {
    id: "pos-negative-particle",
    label: "Negative Particle",
    palette: partsOfSpeechPalette["pos-negative-particle"],
    predicate: (features) =>
      features.tokens.has("ADV") &&
      features.tokens.has("NEGPRT") &&
      features.normalizedSegments.some((segment) => segment === "ADV-NEGPRT"),
    highlightable: true,
  },
  {
    id: "pos-adverb",
    label: "Adverb",
    palette: partsOfSpeechPalette["pos-adverb"],
    predicate: (features) =>
      features.tokens.has("ADV") &&
      !features.normalizedSegments.some((segment) => segment === "ADV-NEGPRT"),
    highlightable: true,
  },
  {
    id: "pos-object-marker",
    label: "Object Marker",
    palette: partsOfSpeechPalette["pos-object-marker"],
    predicate: (features) => isObjectMarker(features),
    highlightable: true,
  },
  {
    id: "pos-pronoun",
    label: "Pronoun",
    palette: partsOfSpeechPalette["pos-pronoun"],
    predicate: (features) =>
      ["PRO", "PRON", "PRONOUN", "PRONOMINAL"].some((token) =>
        features.tokens.has(token),
      ),
    highlightable: true,
  },
  {
    id: "pos-interrogative",
    label: "Interrogative",
    palette: partsOfSpeechPalette["pos-interrogative"],
    predicate: (features) =>
      features.tokens.has("INTERROG") || features.tokens.has("INTERROGATIVE"),
    highlightable: true,
  },
  {
    id: "pos-interjection",
    label: "Interjection",
    palette: partsOfSpeechPalette["pos-interjection"],
    predicate: (features) =>
      features.tokens.has("INTERJECTION") || features.tokens.has("INTERJ"),
    highlightable: true,
  },
  {
    id: "pos-conjunction",
    label: "Conjunction",
    palette: partsOfSpeechPalette["pos-conjunction"],
    predicate: (features) =>
      features.tokens.has("CONJ") || features.tokens.has("CONSEC"),
    highlightable: false,
  },
  {
    id: "pos-proper-noun",
    label: "Proper Noun",
    palette: partsOfSpeechPalette["pos-proper-noun"],
    predicate: (features) => isProperNoun(features),
    highlightable: true,
  },
  {
    id: "pos-preposition",
    label: "Preposition",
    palette: partsOfSpeechPalette["pos-preposition"],
    predicate: (features) => hasPrepositionComponent(features),
    highlightable: true,
  },
];

const isCohortative = ({ tokens }: MorphFeatures) =>
  tokens.has("COHORT") || tokens.has("COHORTATIVE");

const getVerbConjugation = ({ tokens }: MorphFeatures) => {
  if (tokens.has("CONSECIMPERF")) return "consecutive-imperfect";
  if (tokens.has("CONJPERF")) return "consecutive-perfect";
  if (tokens.has("IMPERF")) return "imperfect";
  if (tokens.has("PERF") || tokens.has("PERFECT")) return "perfect";
};

export const verbConjugationLabels: SyntaxLabelDefinition[] = [
  {
    id: "vc-perfect",
    label: "Perfect",
    palette: verbConjugationPalette["vc-perfect"],
    predicate: (features) => getVerbConjugation(features) === "perfect",
  },
  {
    id: "vc-imperfect",
    label: "Imperfect",
    palette: verbConjugationPalette["vc-imperfect"],
    // Cohortatives have their own chip (their ה ending can appear on almost any
    // first-person verb), so they are not counted as imperfects here.
    predicate: (features) =>
      getVerbConjugation(features) === "imperfect" && !isCohortative(features),
  },
  {
    id: "vc-consecutive-imperfect",
    label: "Consecutive Imperfect",
    palette: verbConjugationPalette["vc-perfect"],
    predicate: (features) => getVerbConjugation(features) === "consecutive-imperfect",
  },
  {
    id: "vc-consecutive-perfect",
    label: "Consecutive Perfect",
    palette: verbConjugationPalette["vc-imperfect"],
    predicate: (features) => getVerbConjugation(features) === "consecutive-perfect",
  },
  {
    id: "vc-participle",
    label: "Participle",
    palette: verbConjugationPalette["vc-participle"],
    predicate: (features) =>
      features.tokens.has("PRTCPL") || features.tokens.has("PARTICIPLE"),
  },
  {
    id: "vc-infinitive",
    label: "Infinitive",
    palette: verbConjugationPalette["vc-infinitive"],
    predicate: (features) =>
      features.tokens.has("INF") || features.tokens.has("INFINITIVE"),
  },
  {
    id: "vc-imperative",
    label: "Imperative",
    palette: verbConjugationPalette["vc-imperative"],
    predicate: (features) => features.tokens.has("IMP"),
  },
  {
    id: "vc-cohortative",
    label: "Cohortative",
    palette: verbConjugationPalette["vc-cohortative"],
    predicate: (features) => isCohortative(features),
  },
  {
    id: "vc-jussive",
    label: "Jussive",
    palette: verbConjugationPalette["vc-jussive"],
    predicate: (features) =>
      features.tokens.has("JUS") || features.tokens.has("JUSSIVE"),
    // The jussive tag marks a shortened form that only some verbs have (mostly
    // Hifil and weak verbs), not the mood, so tagged words stay in the Imperfect
    // chain by default. Select this chip to colour them with the volitives.
    inDefaultHighlight: false,
  },
];

const verbalStemLabels: SyntaxLabelDefinition[] = [
  {
    id: "vs-qal",
    label: "Qal",
    palette: verbalStemPalette["vs-qal"],
    predicate: (features) => features.tokens.has("QAL"),
  },
  {
    id: "vs-niphal",
    label: "Niphal",
    palette: verbalStemPalette["vs-niphal"],
    predicate: (features) =>
      features.tokens.has("NIPHAL") || features.tokens.has("NIFAL"),
  },
  {
    id: "vs-piel",
    label: "Piel",
    palette: verbalStemPalette["vs-piel"],
    predicate: (features) => features.tokens.has("PIEL"),
  },
  {
    id: "vs-pual",
    label: "Pual",
    palette: verbalStemPalette["vs-pual"],
    predicate: (features) => features.tokens.has("PUAL"),
  },
  {
    id: "vs-hifil",
    label: "Hifil",
    palette: verbalStemPalette["vs-hifil"],
    predicate: (features) =>
      features.tokens.has("HIFIL") || features.tokens.has("HIPHIL"),
  },
  {
    id: "vs-hofal",
    label: "Hofal",
    palette: verbalStemPalette["vs-hofal"],
    predicate: (features) => features.tokens.has("HOFAL"),
  },
  {
    id: "vs-hitpael",
    label: "Hitpael",
    palette: verbalStemPalette["vs-hitpael"],
    predicate: (features) =>
      features.tokens.has("HITPAEL") || features.tokens.has("HITHPAEL"),
  },
];

const syntaxSections: SyntaxSectionDefinition[] = [
  {
    id: "parts-of-speech",
    type: SyntaxType.partsOfSpeech,
    title: "Parts of Speech",
    labels: partsOfSpeechLabels,
    Info: PartsOfSpeechInfo,
    highlightable: true,
  },
  {
    id: "verb-conjugations",
    type: SyntaxType.verbalConjugations,
    title: "Verb Conjugations",
    labels: verbConjugationLabels,
    Info: VerbConjugationsInfo,
    highlightable: true,
  },
  {
    id: "verbal-stems",
    type: SyntaxType.verbalStems,
    title: "Verbal Stems",
    labels: verbalStemLabels,
    Info: VerbalStemsInfo,
    highlightable: true,
  },
];

const allLabelDefinitions: SyntaxLabelDefinition[] = syntaxSections.flatMap((section) =>
  section.labels,
);

const flattenWords = (passageProps?: PassageProps): WordProps[] => {
  if (!passageProps) {
    return [];
  }

  const words: WordProps[] = [];
  passageProps.stanzaProps.forEach((stanza) => {
    stanza.strophes.forEach((strophe) => {
      strophe.lines.forEach((line) => {
        line.words.forEach((word) => {
          words.push(word);
        });
      });
    });
  });

  return words;
};

export const buildMorphFeatures = (morphology?: string | null): MorphFeatures | null => {
  if (!morphology) {
    return null;
  }

  const segments = morphology
    .split("|")
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (!segments.length) {
    return null;
  }

  const tokens = new Set<string>();
  const orderedTokens: string[] = [];
  const normalizedSegments: string[] = [];

  segments.forEach((segment) => {
    const trimmed = segment.trim();
    if (!trimmed) {
      return;
    }

    const normalized = trimmed.replace(/\s+/g, "");
    normalizedSegments.push(normalized.toUpperCase());

    const sanitized = trimmed.replace(/[(),]/g, "");
    const rawTokens = sanitized
      .split(/[-./:\s]+/)
      .map((token) => token.trim())
      .filter(Boolean);

    rawTokens.forEach((token) => {
      const camelSplit = token
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .split(/\s+/)
        .filter(Boolean);
      camelSplit.forEach((part) => {
        const upperPart = part.toUpperCase();
        orderedTokens.push(upperPart);
        tokens.add(upperPart);
        addDerivedTokens(upperPart, tokens);
      });

      const upperToken = token.toUpperCase();
      tokens.add(upperToken);
      addDerivedTokens(upperToken, tokens);
    });
  });

  return {
    tokens,
    orderedTokens,
    normalizedSegments,
  };
};

const getLabelDisplayPalette = (
  words: WordProps[],
  uniformPalette: LabelPalette | undefined,
  colorMap: Map<number, ColorData>,
  metadataMap: Record<number, { color?: LabelPalette }> | Record<string, { color?: LabelPalette }>,
): LabelPalette | undefined => {
  if (uniformPalette) {
    return uniformPalette;
  }

  const uniformFill = deriveUniformFill(words, { colorMap, metadataMap });
  if (uniformFill) {
    return { fill: uniformFill };
  }

  // A chip shows only the colour every one of its words actually has; mixed or
  // partial coverage keeps it blank (same rule as every Smart tool chip).
  return undefined;
};

const fillKey = (fill?: string) => fill?.toUpperCase();

/**
 * A chip never wears another chip's preset: when its words all carry a colour
 * that is some other chip's preset in the section (e.g. a jussive coloured with
 * the imperfects), the chip stays blank. Its own preset, or a hand-picked colour
 * that is no chip's preset, still shows.
 */
const hideOtherChipsPreset = (
  palette: LabelPalette | undefined,
  ownPreset: LabelPalette | undefined,
  otherPresetFills: Set<string>,
): LabelPalette | undefined => {
  const fill = fillKey(palette?.fill);
  if (!fill || fill === fillKey(ownPreset?.fill)) return palette;
  return otherPresetFills.has(fill) ? undefined : palette;
};

const Syntax = () => {
  const {
    ctxPassageProps,
    ctxStudyMetadata,
    ctxWordsColorMap,
    ctxSelectedWords,
    ctxSetSelectedWords,
    ctxSetNumSelectedWords,
    ctxSetSelectedStrophes,
    ctxSetSelectedPersonGenderNumberCodes,
  } = useContext(FormatContext);
  const { toggleHighlight, activeHighlightId } = useHighlightManager("syntax", {
    preserveCustomColors: PRESERVE_CUSTOM_COLORS_ON_SMART_HIGHLIGHT,
  });

  const [openSection, setOpenSection] = usePanelSection<SyntaxType | null>("syntax", SyntaxType.partsOfSpeech);
  const selectedWordIds = useMemo(() => {
    const ids = new Set<number>();
    ctxSelectedWords.forEach((word) => ids.add(word.wordId));
    return ids;
  }, [ctxSelectedWords]);

  const allWords = useMemo(() => flattenWords(ctxPassageProps), [ctxPassageProps]);

  const labelWordMap = useMemo(() => {
    const map = new Map<string, WordProps[]>();
    allLabelDefinitions.forEach((definition) => {
      map.set(definition.id, []);
    });

    allWords.forEach((word) => {
      const features = buildMorphFeatures(word.morphology);
      if (!features) {
        return;
      }

      allLabelDefinitions.forEach((definition) => {
        if (definition.predicate(features)) {
          map.get(definition.id)?.push(word);
        }
      });
    });

    return map;
  }, [allWords]);

  const toggleSection = (section: SyntaxType) => {
    setOpenSection((prev) => (prev === section ? null : section));
  };

  const handleHighlightToggle = (highlightId: string, groups: HighlightGroup[]) => {
    toggleHighlight(
      highlightId,
      groups.filter((group) => group.words.length > 0),
    );
  };

  const clearSelection = () => {
    ctxSetSelectedWords([]);
    ctxSetNumSelectedWords(0);
    ctxSetSelectedStrophes([]);
    ctxSetSelectedPersonGenderNumberCodes([]);
  };

  // Shared Smart Highlight rule per section (see ../smartHighlight.ts). Chip
  // keys are label ids; the bare section id still means "every label".
  const handleSectionSmartHighlight = (
    sectionId: string,
    allKeys: string[],
    selectedKeys: string[],
    groupsByKey: Map<string, HighlightGroup>,
    defaultKeys: string[],
  ) => {
    const decision = decideSmartHighlight({
      baseId: sectionId,
      allKeys,
      defaultKeys,
      selectedKeys,
      activeHighlightId,
    });
    if (decision.kind === "clear") {
      toggleHighlight(decision.id, []);
      return;
    }
    if (decision.kind === "apply") {
      handleHighlightToggle(
        decision.id,
        decision.keys.map((key) => groupsByKey.get(key)!).filter(Boolean),
      );
    }
    if (decision.clearSelection) {
      clearSelection();
    }
  };

  const handleLabelSelectionToggle = (words: WordProps[]) => {
    if (!words.length) {
      return;
    }

    const idsToToggle = new Set(words.map((word) => word.wordId));
    const allSelected = words.every((word) => selectedWordIds.has(word.wordId));
    let updatedSelection = [...ctxSelectedWords];

    if (allSelected) {
      updatedSelection = updatedSelection.filter((word) => !idsToToggle.has(word.wordId));
    } else {
      const existingIds = new Set(updatedSelection.map((word) => word.wordId));
      words.forEach((word) => {
        if (!existingIds.has(word.wordId)) {
          updatedSelection.push(word);
          existingIds.add(word.wordId);
        }
      });
    }

    ctxSetSelectedWords(updatedSelection);
    ctxSetNumSelectedWords(updatedSelection.length);
    ctxSetSelectedStrophes([]);
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="accordion">
        {syntaxSections.map((section) => {
          const isOpen = openSection === section.type;
          const sectionHighlightLabels = section.labels.filter(
            (label) => label.highlightable !== false,
          );
          const sectionGroupsByKey = new Map<string, HighlightGroup>();
          if (section.highlightable) {
            sectionHighlightLabels.forEach((label) => {
              const words = labelWordMap.get(label.id) || [];
              if (words.length > 0) {
                sectionGroupsByKey.set(label.id, {
                  label: label.label,
                  words,
                  palette: label.palette,
                });
              }
            });
          }
          const sectionGroupsForToggle = Array.from(sectionGroupsByKey.values());
          const sectionKeys = Array.from(sectionGroupsByKey.keys());
          const sectionDefaultKeys = sectionKeys.filter(
            (key) => section.labels.find((label) => label.id === key)?.inDefaultHighlight !== false,
          );
          const selectedSectionKeys = sectionKeys.filter((key) =>
            sectionGroupsByKey.get(key)!.words.every((word) => selectedWordIds.has(word.wordId)),
          );
          return (
            <div
              key={section.id}
              // The whole section, header and chips (the tutorial lights it).
              data-tour="syntax-section-block"
              data-section-id={section.id}
              className="mx-4 border-b border-stroke dark:border-strokedark"
            >
              {section.Info ? (
                <div className="flex items-center gap-2 px-2 py-4">
                  <button
                    type="button"
                    className="ClickBlock flex min-w-0 items-center gap-2 text-left text-sm font-medium md:text-base"
                    onClick={() => toggleSection(section.type)}
                    data-tour="syntax-section"
                    data-section-id={section.id}
                    aria-expanded={isOpen}
                  >
                    <AccordionToggleIcon isOpen={isOpen} />
                    <span className={isOpen ? "text-primary" : "text-black dark:text-white"}>
                      {section.title}
                    </span>
                  </button>
                  <section.Info />
                </div>
              ) : (
                <button
                  type="button"
                  className="ClickBlock flex w-full items-center gap-2 py-4 px-2 text-left text-sm font-medium md:text-base"
                  onClick={() => toggleSection(section.type)}
                  data-tour="syntax-section"
                  data-section-id={section.id}
                  aria-expanded={isOpen}
                >
                  <AccordionToggleIcon isOpen={isOpen} />
                  <span className={isOpen ? "text-primary" : "text-black dark:text-white"}>
                    {section.title}
                  </span>
                </button>
              )}

              {isOpen && (
                <div className="space-y-4 p-4">
                  <div className={section.type === SyntaxType.verbalConjugations
                    ? "grid grid-cols-2 gap-2"
                    : "flex flex-wrap"}>
                    {section.labels.map((label) => {
                      const words = labelWordMap.get(label.id) || [];
                      const otherPresetFills = new Set(
                        sectionHighlightLabels
                          .filter((other) => other.id !== label.id)
                          .map((other) => fillKey(other.palette?.fill))
                          .filter((fill): fill is string => Boolean(fill) && fill !== fillKey(DEFAULT_COLOR_FILL)),
                      );
                      const uniformPalette = deriveUniformWordPalette(words, {
                        colorMap: ctxWordsColorMap,
                        metadataMap: ctxStudyMetadata.words,
                      });
                      const displayPalette = hideOtherChipsPreset(
                        getLabelDisplayPalette(
                          words,
                          uniformPalette,
                          ctxWordsColorMap,
                          ctxStudyMetadata.words,
                        ),
                        label.palette,
                        otherPresetFills,
                      );
                      const highlightId = `${section.id}__${label.id}`;
                      const isSelected =
                        words.length > 0 && words.every((word) => selectedWordIds.has(word.wordId));

                      return (
                        <SyntaxLabel
                          key={label.id}
                          label={label.label}
                          fullWidth={section.type === SyntaxType.verbalConjugations}
                          wordCount={words.length}
                          palette={displayPalette}
                          isActive={activeHighlightId === highlightId}
                          isSelected={isSelected}
                          onToggleSelection={() => handleLabelSelectionToggle(words)}
                        />
                      );
                    })}
                  </div>
                  {section.highlightable && (
                    <div className="flex justify-center pt-2">
                      <SyntaxSmartHighlight
                        highlightId={section.id}
                        groups={sectionGroupsForToggle}
                        activeHighlightId={activeHighlightId}
                        onToggle={handleHighlightToggle}
                        isActive={isClearHighlightState(
                          activeHighlightId,
                          section.id,
                          selectedSectionKeys.length,
                        )}
                        onClick={() =>
                          handleSectionSmartHighlight(
                            section.id,
                            sectionKeys,
                            selectedSectionKeys,
                            sectionGroupsByKey,
                            sectionDefaultKeys,
                          )
                        }
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <PersonGenderNumber
          words={allWords}
          isOpen={openSection === SyntaxType.personsGenderNumber}
          onToggle={() => toggleSection(SyntaxType.personsGenderNumber)}
          activeHighlightId={activeHighlightId}
          onHighlight={handleHighlightToggle}
        />
        <PgnAffixes
          words={allWords}
          isOpen={openSection === SyntaxType.pgnAffixes}
          onToggle={() => toggleSection(SyntaxType.pgnAffixes)}
        />
      </div>
    </div>
  );
};

export default Syntax;
