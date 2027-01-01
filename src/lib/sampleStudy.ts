import type { StudyMetadata } from "./data";

/*
  How the sample study (/demo) opens: on its first layer, the overview, whichever
  layer its owner last had open, and zoomed out as far as it takes to see the whole
  of the first open stanza (see useFitFirstStanza).
*/

/** The same study, with its first layer showing. */
export const openOnFirstLayer = (metadata: StudyMetadata): StudyMetadata => {
  const first = metadata.layerDefs?.[0]?.id;
  const active = metadata.activeLayerId ?? 0;
  if (first === undefined || first === active) return metadata;
  // The words on show are the active layer's latest, so they go back to it first.
  const layerWordMaps = { ...metadata.layerWordMaps, [String(active)]: metadata.words ?? {} };
  return { ...metadata, layerWordMaps, words: layerWordMaps[String(first)] ?? {}, activeLayerId: first };
};

/** Below this the words are too small to read, so the visitor scrolls instead. */
const SMALLEST_SCALE = 0.5;
/** Kept clear below and beside the stanza. */
const MARGIN = 8;

/**
 * The zoom at which a stanza is fully in view, never more than the current one.
 * `right` and `bottom` are its far corner now, measured from the corner of the
 * passage area; `width` and `height` are that area's.
 */
export const scaleToShow = (
  scale: number,
  stanza: { right: number; bottom: number },
  area: { width: number; height: number },
): number => {
  const ratio = Math.min(1, area.width / (stanza.right + MARGIN), area.height / (stanza.bottom + MARGIN));
  if (ratio === 1) return scale;
  return Math.min(scale, Math.max(SMALLEST_SCALE, Math.floor(scale * ratio * 100) / 100));
};
