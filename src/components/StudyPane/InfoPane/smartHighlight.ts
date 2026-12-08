// Shared selection rule for every Smart Highlight button in the smart tools.
//
// The set of highlighted chips lives in the highlight id itself, so it survives
// re-renders and undo/redo without a parallel piece of state:
//   • `base`            → every chip of the tool ("highlight all");
//   • `base::k1,k2,...` → only the chips whose keys are listed.
//
// The three-branch decision (see `decideSmartHighlight`):
//   1. Chips selected → merge them into the already-highlighted chips, apply the
//      union as one highlight, then clear the selection.
//   2. Nothing selected, this tool highlighted → clear (restore prior colours).
//   3. Nothing selected, nothing highlighted → highlight every chip (or the
//      tool's `defaultKeys`, when some chips are opt-in only).

export const HIGHLIGHT_SUBSET_SEPARATOR = "::";

/** True when `id` is this tool's highlight (all chips or a subset). */
export const isOwnHighlightId = (id: string | null | undefined, baseId: string): id is string =>
  Boolean(id) && (id === baseId || id!.startsWith(`${baseId}${HIGHLIGHT_SUBSET_SEPARATOR}`));

/**
 * Encode the highlighted keys. A set equal to `allKeys` collapses to the bare
 * `baseId`, so "everything highlighted" always has the same id.
 */
export const encodeHighlightId = (
  baseId: string,
  keys: readonly string[],
  allKeys: readonly string[],
): string => {
  const keySet = new Set(keys);
  const coversAll =
    allKeys.length > 0 &&
    keySet.size === allKeys.length &&
    allKeys.every((key) => keySet.has(key));
  return coversAll ? baseId : `${baseId}${HIGHLIGHT_SUBSET_SEPARATOR}${keys.join(",")}`;
};

/**
 * Recover the highlighted keys from an id, in `allKeys` order. Returns [] when
 * the id belongs to another tool (or nothing is highlighted).
 */
export const decodeHighlightId = <K extends string>(
  id: string | null | undefined,
  baseId: string,
  allKeys: readonly K[],
): K[] => {
  if (!isOwnHighlightId(id, baseId)) {
    return [];
  }
  if (id === baseId) {
    return [...allKeys];
  }
  const parts = new Set(
    id.slice(baseId.length + HIGHLIGHT_SUBSET_SEPARATOR.length).split(",").filter(Boolean),
  );
  return allKeys.filter((key) => parts.has(key));
};

export type SmartHighlightDecision<K extends string> =
  /** Apply a highlight with `id` covering `keys` (then clear any selection). */
  | { kind: "apply"; id: string; keys: K[]; clearSelection: boolean }
  /** The merged set equals what is already highlighted; only clear the selection. */
  | { kind: "keep"; clearSelection: true }
  /** Restore the colours from before the active highlight. */
  | { kind: "clear"; id: string };

export const decideSmartHighlight = <K extends string>({
  baseId,
  allKeys,
  defaultKeys,
  selectedKeys,
  activeHighlightId,
}: {
  baseId: string;
  /** Every chip key of the tool, in display order (used for colour/ordering). */
  allKeys: readonly K[];
  /** Chips covered when nothing is selected; defaults to every chip. */
  defaultKeys?: readonly K[];
  selectedKeys: readonly K[];
  activeHighlightId: string | null;
}): SmartHighlightDecision<K> => {
  const ownActiveId = isOwnHighlightId(activeHighlightId, baseId) ? activeHighlightId : null;

  if (selectedKeys.length > 0) {
    const highlighted = new Set<string>(decodeHighlightId(ownActiveId, baseId, allKeys));
    const selected = new Set<string>(selectedKeys);
    const keys = allKeys.filter((key) => highlighted.has(key) || selected.has(key));
    const id = encodeHighlightId(baseId, keys, allKeys);
    if (id === ownActiveId) {
      return { kind: "keep", clearSelection: true };
    }
    return { kind: "apply", id, keys, clearSelection: true };
  }

  if (ownActiveId) {
    return { kind: "clear", id: ownActiveId };
  }

  const keys = defaultKeys ? allKeys.filter((key) => defaultKeys.includes(key)) : [...allKeys];
  return { kind: "apply", id: encodeHighlightId(baseId, keys, allKeys), keys, clearSelection: false };
};

/** "Clear Highlight" shows only when this tool is highlighted and nothing is selected. */
export const isClearHighlightState = (
  activeHighlightId: string | null,
  baseId: string,
  selectedCount: number,
) => isOwnHighlightId(activeHighlightId, baseId) && selectedCount === 0;
