import { useContext, useEffect, useRef, useState } from "react";

import { FormatContext } from "../index";
import type { StudyMetadata } from "@/lib/data";
import { updateMetadataInDb } from "@/lib/studyPersistence";
import { COLOUR_KIND_NAMES, type ColourMark } from "@/lib/export/letters";

/*
  Names for the colours in use, for the key: one box per colour, grouped by
  layer (then Smart Highlights). Names are saved with the study when a box
  loses focus, so every export (and every output) uses them.
*/

export type Drafts = Record<string, string>;

/** The study's colour names with the ones being typed laid over them. */
export const withDrafts = (metadata: StudyMetadata, drafts: Drafts): StudyMetadata => {
  if (!Object.keys(drafts).length) return metadata;
  const labels = { ...(metadata.colorLabels ?? {}) };
  Object.entries(drafts).forEach(([id, value]) => {
    const [scope, key] = id.split("/");
    labels[scope] = { ...(labels[scope] ?? {}), [key]: value };
  });
  return { ...metadata, colorLabels: labels };
};

/** A sample of a colour: a shaded box, an outlined box, or "Aa" in the text colour. */
export const Swatch = ({ c }: { c: Pick<ColourMark, "kind" | "hex"> }) =>
  c.kind === "text" ? (
    <span aria-hidden="true" className="w-7 shrink-0 text-center text-xs font-bold" style={{ color: c.hex }}>Aa</span>
  ) : c.kind === "border" || c.kind === "sborder" ? (
    <span aria-hidden="true" className="h-4 w-7 shrink-0 rounded-sm bg-white" style={{ border: `2px solid ${c.hex}` }} />
  ) : (
    <span aria-hidden="true" className="h-4 w-7 shrink-0 rounded-sm border border-bodydark2" style={{ background: c.hex }} />
  );

const ColourNames = ({ colours, drafts, setDrafts, onSpot }: {
  /** The colours to name; `letter` shows beside the colour when colours are letters. */
  colours: (ColourMark & { letter?: string; members?: Pick<ColourMark, "kind" | "hex">[] })[];
  drafts: Drafts;
  setDrafts: (f: (d: Drafts) => Drafts) => void;
  /** The colour being named (hovered or typed into), as "scope/key", so the preview can light it up; null when none. */
  onSpot?: (id: string | null) => void;
}) => {
  // The colour lit up in the preview: the one whose box has focus (it stays lit while it is named,
  // wherever the pointer goes), else the row under the pointer. Worked out from both after each
  // change, so the order the browser sends focus and pointer events in doesn't matter.
  const [focused, setFocused] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const lit = focused ?? hovered;
  const spotRef = useRef(onSpot);
  spotRef.current = onSpot;
  useEffect(() => spotRef.current?.(lit), [lit]);
  // Nothing stays lit once the names are closed.
  useEffect(() => () => spotRef.current?.(null), []);
  const { ctxStudyMetadata, ctxSetStudyMetadata, ctxAddToHistory, ctxLayers, ctxStudyId, ctxInViewMode } = useContext(FormatContext);
  const idOf = (c: ColourMark) => `${c.scope}/${c.key}`;
  const labelOf = (c: ColourMark) => drafts[idOf(c)] ?? ctxStudyMetadata.colorLabels?.[c.scope]?.[c.key] ?? "";

  const save = (c: ColourMark) => {
    const id = idOf(c);
    if (!(id in drafts)) return;
    const value = drafts[id].trim();
    setDrafts(({ [id]: _, ...rest }) => rest);
    if (value === (ctxStudyMetadata.colorLabels?.[c.scope]?.[c.key] ?? "")) return;
    const labels = { ...(ctxStudyMetadata.colorLabels ?? {}) };
    const scoped = { ...(labels[c.scope] ?? {}) };
    if (value) scoped[c.key] = value;
    else delete scoped[c.key];
    labels[c.scope] = scoped;
    const next = { ...ctxStudyMetadata, colorLabels: labels };
    ctxSetStudyMetadata(next);
    // Like naming it in the Legend: the toolbar's Undo takes it back.
    ctxAddToHistory(next);
    if (!ctxInViewMode) updateMetadataInDb(ctxStudyId, next);
  };

  const byScope = new Map<string, typeof colours>();
  colours.forEach((c) => byScope.set(c.scope, [...(byScope.get(c.scope) ?? []), c]));
  const name = (scope: string) => (scope === "highlights" ? "Smart Highlights" : ctxLayers.find((l) => String(l.id) === scope)?.name ?? "Layer");
  const groups = [...byScope.entries()].sort(([a], [b]) => (a === "highlights" ? 1 : b === "highlights" ? -1 : 0));

  if (!colours.length) return <span className="text-xs text-body dark:text-bodydark">No colours here yet.</span>;
  return (
    <div className="flex flex-col gap-1.5">
      {groups.map(([scope, cs]) => (
        <div key={scope} className="flex flex-col gap-1.5">
          {groups.length > 1 && <span className="pt-1 text-xs font-semibold text-black dark:text-white">{name(scope)}</span>}
          {cs.map((c) => (
            <div
              key={c.key}
              className="flex items-center gap-2"
              onMouseEnter={() => setHovered(idOf(c))}
              onMouseLeave={() => setHovered((h) => (h === idOf(c) ? null : h))}
            >
              {c.letter && <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gray-2 text-xs font-bold text-black ring-1 ring-inset ring-stroke dark:bg-meta-4 dark:text-white dark:ring-strokedark">{c.letter}</span>}
              {/* A combined legend entry shows each of its colours. */}
              <span className="flex shrink-0 gap-1">
                {(c.members ?? [c]).map((m, i) => (
                  <Swatch key={i} c={m} />
                ))}
              </span>
              <input
                type="text"
                value={labelOf(c)}
                placeholder={`${COLOUR_KIND_NAMES[c.kind]} colour`}
                aria-label={`Name for the ${COLOUR_KIND_NAMES[c.kind].toLowerCase()} colour ${c.hex} (${name(scope)})`}
                readOnly={ctxInViewMode}
                onChange={(e) => setDrafts((d) => ({ ...d, [idOf(c)]: e.target.value }))}
                onFocus={() => setFocused(idOf(c))}
                onBlur={() => {
                  save(c);
                  setFocused((f) => (f === idOf(c) ? null : f));
                }}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                className="h-8 min-w-0 flex-1 rounded-md bg-white px-2.5 text-sm text-black outline-none ring-1 ring-inset ring-stroke transition placeholder:text-bodydark2 focus:ring-2 focus:ring-primary/50 dark:bg-form-input dark:text-white dark:ring-form-strokedark"
              />
            </div>
          ))}
        </div>
      ))}
      <span className="text-xs text-body dark:text-bodydark">Name a colour to put it in the key. The preview lights up what you are naming. Combine or leave out colours in the study&rsquo;s Legend.</span>
      {ctxInViewMode && <span className="text-xs text-body dark:text-bodydark">Only the study’s owner can name colours.</span>}
    </div>
  );
};

export default ColourNames;
