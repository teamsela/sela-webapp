import { useContext, useMemo } from "react";

import { FormatContext } from "./index";
import { buildKey, colourUsage } from "@/lib/colourKey";
import { shownLabels, type ShownLabel } from "@/lib/labels";

/*
  The study's labels, drawn on the passage as small dark tags: on a word
  (at the end of the run it labels), at the start of a line, and at the top
  of a strophe or stanza. Drawn with CSS on the passage's own elements (by
  their word, line, strophe and stanza ids), so the passage itself is
  untouched and the tags follow it through every view.
*/

/** Text for a CSS string. */
const cssText = (s: string) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\n\r]+/g, " ");

const TAG =
  "position:absolute;z-index:3;padding:0 5px;border-radius:9999px;background:#1C2434;color:#fff;" +
  "font:600 11px/16px Satoshi,Arial,sans-serif;letter-spacing:.02em;white-space:nowrap;pointer-events:none;direction:ltr;";

export const labelTagsCss = (labels: ShownLabel[]) => {
  const at = new Map<string, string[]>();
  labels.forEach((l) => {
    const sel =
      l.on === "words" ? `#selaPassage [data-word-id="${l.at}"]`
      : l.on === "line" ? `#selaPassage [data-word-id="${l.at}"]`
      : l.on === "strophe" ? `#selaPassage [data-strophe-block="${l.at}"]`
      : `#selaPassage [data-stanza-block="${l.at}"]`;
    at.set(`${l.on}|${sel}`, [...(at.get(`${l.on}|${sel}`) ?? []), l.text]);
  });
  return [...at.entries()]
    .map(([k, texts]) => {
      const [on, sel] = [k.slice(0, k.indexOf("|")), k.slice(k.indexOf("|") + 1)];
      const content = `content:"${cssText(texts.join(" · "))}";`;
      // Word boxes clip what is drawn outside them, so a word's tag sits in its top corner (where the word ends).
      if (on === "words")
        return `${sel}{position:relative}${sel}::after{${TAG}${content}top:-1px;inset-inline-end:-1px;font-size:10px;line-height:14px;padding:0 4px;border-radius:0;border-start-end-radius:4px;border-end-start-radius:6px}`;
      // A line's tag: in the bottom corner of its first word (where the line starts), in slate.
      if (on === "line")
        return `${sel}{position:relative}${sel}::before{${TAG}${content}bottom:-1px;inset-inline-start:-1px;font-size:10px;line-height:14px;padding:0 4px;background:#64748B;border-radius:0;border-end-start-radius:4px;border-start-end-radius:6px}`;
      if (on === "strophe") return `${sel}::after{${TAG}${content}top:-9px;inset-inline-start:14px;background:#3C50E0}`;
      return `${sel}{position:relative}${sel}::before{${TAG}${content}top:-9px;inset-inline-start:10px;background:#3C50E0;font-size:12px}`;
    })
    .join("");
};

const LabelTags = () => {
  const { ctxStudyMetadata, ctxActiveLayerId, ctxPassageProps, ctxWordsColorMap, ctxShowLabels } = useContext(FormatContext);
  const css = useMemo(() => {
    if (!ctxShowLabels) return "";
    const hasPlaces = !!ctxStudyMetadata.colorKey?.[String(ctxActiveLayerId)]?.places;
    const entries = hasPlaces
      ? buildKey(colourUsage(ctxPassageProps, ctxActiveLayerId, ctxWordsColorMap), ctxStudyMetadata.colorKey?.[String(ctxActiveLayerId)], ctxStudyMetadata.colorLabels)
      : [];
    return labelTagsCss(shownLabels(ctxStudyMetadata, ctxActiveLayerId, ctxPassageProps, entries));
  }, [ctxShowLabels, ctxStudyMetadata, ctxActiveLayerId, ctxPassageProps, ctxWordsColorMap]);
  return css ? <style>{css}</style> : null;
};

export default LabelTags;
