import { useContext, useMemo, useState } from "react";
import { LuEye, LuEyeOff, LuPlus, LuTag, LuTrash2 } from "react-icons/lu";

import { FormatContext } from "./index";
import type { ColourKeySettings, LabelTarget, PlaceLabels, StudyMetadata } from "@/lib/data";
import { kindName, withKeySettings, withPlaces, type KeyEntry } from "@/lib/colourKey";
import { addLabel, nextLabel, passageIndex, removeLabel, shownLabels, updateLabel, type ShownLabel } from "@/lib/labels";

/*
  The legend's Labels section: the study's own sigla (A, B′, "Inclusio") on
  words, lines, strophes or stanzas, and colours whose places are labelled
  one by one (A, A′, A″ …). Labels are made from the selection here, or by
  clicking in an export's preview, and show as tags on the passage.
*/

const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";
const ICON_BUTTON = `shrink-0 rounded-md p-1 text-body hover:bg-gray-2 hover:text-black dark:text-bodydark dark:hover:bg-meta-4 dark:hover:text-white ${FOCUS}`;
const TAG_INPUT = "w-14 shrink-0 rounded-md bg-[#1C2434] px-1.5 py-0.5 text-center text-xs font-semibold text-white outline-none focus:ring-2 focus:ring-primary/50";
const ON_NAME: Record<LabelTarget, string> = { words: "Words", line: "Line", strophe: "Strophe", stanza: "Stanza" };

type Props = {
  entries: KeyEntry[];
  settings: ColourKeySettings;
  editable: boolean;
  commit: (next: StudyMetadata, text?: string) => void;
  onSpot: (words: number[] | null, strophe?: number) => void;
};

const LegendLabels = ({ entries, settings, editable, commit, onSpot }: Props) => {
  const {
    ctxStudyMetadata, ctxActiveLayerId, ctxPassageProps, ctxSelectedWords, ctxSelectedStrophes, ctxShowLabels, ctxSetShowLabels,
  } = useContext(FormatContext);
  const layerId = ctxActiveLayerId;
  const idx = useMemo(() => passageIndex(ctxPassageProps), [ctxPassageProps]);
  const shown = useMemo(() => shownLabels(ctxStudyMetadata, layerId, ctxPassageProps, entries), [ctxStudyMetadata, layerId, ctxPassageProps, entries]);
  const own = shown.filter((l) => !l.place);
  const placed = entries.filter((e) => settings.places?.[e.id]);
  const [choosing, setChoosing] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const words = [...ctxSelectedWords].map((w) => w.wordId).filter((w) => idx.order.has(w)).sort((a, b) => idx.order.get(a)! - idx.order.get(b)!);
  const strophes = ctxSelectedStrophes.map((s) => s.stropheId);
  const canLabel = editable && (words.length > 0 || strophes.length > 0);
  const used = () => shown.map((l) => l.text);

  const add = (on: LabelTarget) => {
    setChoosing(false);
    let m = ctxStudyMetadata;
    const taken = used();
    if (strophes.length && !words.length) {
      // One label for each selected strophe (or its stanza), lettered in turn.
      const firsts = strophes.map((s) => idx.stropheWords.get(s)?.[0]).filter((w): w is number => w !== undefined);
      const seen = new Set<number>();
      firsts.forEach((w) => {
        const key = on === "stanza" ? idx.stanza.get(w)! : w;
        if (seen.has(key)) return;
        seen.add(key);
        const text = nextLabel(taken);
        taken.push(text);
        m = addLabel(m, layerId, on, [w], text).metadata;
      });
    } else {
      m = addLabel(m, layerId, on, on === "words" ? words : [words[0]], nextLabel(taken)).metadata;
    }
    commit(m, "Added a label");
  };

  const draftOf = (id: string, value: string) => (id in drafts ? drafts[id] : value);
  const typing = (id: string, value: string) => setDrafts((d) => ({ ...d, [id]: value }));
  const settle = (id: string, save: (value: string) => void, current: string) => {
    if (!(id in drafts)) return;
    const value = drafts[id];
    setDrafts(({ [id]: _, ...rest }) => rest);
    if (value !== current) save(value);
  };

  const ownLabel = (id: string) => ctxStudyMetadata.labels?.[String(layerId)]?.find((l) => l.id === id);
  const setPlaces = (e: KeyEntry, p: PlaceLabels | null, text?: string) =>
    commit(withKeySettings(ctxStudyMetadata, layerId, withPlaces(settings, e.id, p)), text);

  const spotLabel = (l: ShownLabel) => onSpot(l.words, l.on === "strophe" ? l.at : undefined);

  if (!own.length && !placed.length && !editable) return null;

  return (
    <div className="mt-1 border-t border-stroke pt-1.5 dark:border-strokedark">
      <div className="flex items-center gap-1.5 px-1.5 pb-1">
        <LuTag className="text-body dark:text-bodydark" />
        <span className="flex-1 text-xs font-semibold uppercase tracking-wider text-body dark:text-bodydark">Labels</span>
        {(own.length > 0 || placed.length > 0) && (
          <button type="button" className={ICON_BUTTON} aria-pressed={ctxShowLabels} title={ctxShowLabels ? "Hide labels on the passage" : "Show labels on the passage"} aria-label={ctxShowLabels ? "Hide labels on the passage" : "Show labels on the passage"} onClick={() => ctxSetShowLabels(!ctxShowLabels)}>
            {ctxShowLabels ? <LuEye /> : <LuEyeOff />}
          </button>
        )}
        {editable && (
          <div className="relative">
            <button
              type="button"
              disabled={!canLabel}
              aria-expanded={choosing}
              title={canLabel ? "Label what's selected" : "Select words or strophes to label them"}
              onClick={() => (strophes.length && !words.length ? setChoosing((c) => !c) : setChoosing((c) => !c))}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${canLabel ? "text-primary hover:bg-primary/10" : "cursor-not-allowed text-body/60 dark:text-bodydark/60"} ${FOCUS}`}
            >
              <LuPlus /> Label selection
            </button>
            {choosing && canLabel && (
              <div role="menu" className="absolute right-0 top-full z-10 mt-1 w-44 rounded-lg bg-white p-1 text-sm shadow-[0_12px_24px_-6px_rgba(16,24,40,0.2)] ring-1 ring-stroke dark:bg-boxdark dark:ring-strokedark" onMouseLeave={() => setChoosing(false)}>
                {(words.length ? (["words", "line", "strophe", "stanza"] as LabelTarget[]) : (["strophe", "stanza"] as LabelTarget[])).map((on) => (
                  <button key={on} type="button" role="menuitem" className="block w-full rounded-md px-2.5 py-1.5 text-left text-black hover:bg-gray-2 dark:text-white dark:hover:bg-meta-4" onClick={() => add(on)}>
                    {on === "words" ? (words.length > 1 ? "These words" : "This word") : words.length ? `Its ${on}` : strophes.length > 1 && on === "strophe" ? "Each strophe" : on === "strophe" ? "This strophe" : "Its stanza"}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {!own.length && !placed.length && (
        <p className="px-1.5 pb-1 text-xs text-body dark:text-bodydark">Select words or strophes and label them (A, B′, Inclusio), or label each place of a colour from its ⋯ menu.</p>
      )}

      <ul className="flex flex-col gap-0.5">
        {own.map((l) => {
          const stored = ownLabel(l.id);
          return (
            <li key={l.id} className="group flex items-center gap-1.5 rounded-lg px-1.5 py-1 hover:bg-gray-2 dark:hover:bg-meta-4" onMouseEnter={() => spotLabel(l)} onMouseLeave={() => onSpot(null)}>
              <input
                aria-label="Label"
                className={TAG_INPUT}
                readOnly={!editable}
                value={draftOf(l.id, stored?.text ?? l.text)}
                onChange={(ev) => typing(l.id, ev.target.value)}
                onBlur={() => settle(l.id, (v) => commit(v.trim() ? updateLabel(ctxStudyMetadata, layerId, l.id, { text: v.trim() }) : removeLabel(ctxStudyMetadata, layerId, l.id), v.trim() ? undefined : "Removed a label"), stored?.text ?? l.text)}
                onKeyDown={(ev) => ev.key === "Enter" && (ev.target as HTMLInputElement).blur()}
              />
              <input
                aria-label="What it marks"
                placeholder={`${ON_NAME[l.on]}: what it marks`}
                className="min-w-0 flex-1 rounded-md bg-transparent px-1 py-0.5 text-sm text-black placeholder:text-body/70 outline-none focus:bg-white focus:ring-1 focus:ring-primary/40 dark:text-white dark:focus:bg-boxdark"
                readOnly={!editable}
                value={draftOf(l.id + "#note", stored?.note ?? "")}
                onChange={(ev) => typing(l.id + "#note", ev.target.value)}
                onBlur={() => settle(l.id + "#note", (v) => commit(updateLabel(ctxStudyMetadata, layerId, l.id, { note: v.trim() || undefined })), stored?.note ?? "")}
                onKeyDown={(ev) => ev.key === "Enter" && (ev.target as HTMLInputElement).blur()}
              />
              {editable && (
                <button type="button" aria-label={`Remove label ${l.text}`} title="Remove" className={`${ICON_BUTTON} opacity-0 group-hover:opacity-100 focus:opacity-100 [@media(hover:none)]:opacity-100`} onClick={() => commit(removeLabel(ctxStudyMetadata, layerId, l.id), `Removed label ${l.text}`)}>
                  <LuTrash2 />
                </button>
              )}
            </li>
          );
        })}

        {placed.map((e) => {
          const p = settings.places![e.id];
          const its = shown.filter((l) => l.place?.entry === e.id);
          return (
            <li key={e.id} className="rounded-lg px-1.5 py-1 hover:bg-gray-2 dark:hover:bg-meta-4" onMouseEnter={() => onSpot([...e.words], undefined)} onMouseLeave={() => onSpot(null)}>
              <div className="flex items-center gap-1.5">
                <input
                  aria-label={`Label for each place of ${e.label || kindName(e)}`}
                  className={TAG_INPUT}
                  readOnly={!editable}
                  value={draftOf(e.id + "#base", p.base)}
                  onChange={(ev) => typing(e.id + "#base", ev.target.value)}
                  onBlur={() => settle(e.id + "#base", (v) => v.trim() && setPlaces(e, { ...p, base: v.trim() }), p.base)}
                  onKeyDown={(ev) => ev.key === "Enter" && (ev.target as HTMLInputElement).blur()}
                />
                <span className="min-w-0 flex-1 truncate text-sm text-black dark:text-white">{e.label || kindName(e)}</span>
                {editable && (
                  <>
                    <span className="flex shrink-0 rounded-md bg-gray-2 p-0.5 text-[11px] dark:bg-meta-4" role="radiogroup" aria-label="How repeats are marked">
                      {(["prime", "sub"] as const).map((s) => (
                        <button key={s} type="button" role="radio" aria-checked={p.style === s} title={s === "prime" ? "A, A′, A″" : "A₁, A₂, A₃"} onClick={() => p.style !== s && setPlaces(e, { ...p, style: s })} className={`rounded px-1.5 py-0.5 ${p.style === s ? "bg-white font-semibold text-black shadow-sm dark:bg-boxdark dark:text-white" : "text-body dark:text-bodydark"}`}>
                          {s === "prime" ? `${p.base}′` : `${p.base}₁`}
                        </button>
                      ))}
                    </span>
                    <button type="button" aria-label="Stop labelling each place" title="Stop labelling each place" className={ICON_BUTTON} onClick={() => setPlaces(e, null, `Stopped labelling ${e.label || kindName(e)}`)}>
                      <LuTrash2 />
                    </button>
                  </>
                )}
              </div>
              <div className="mt-1 flex flex-wrap gap-1 pl-1">
                {its.map((l) => {
                  const key = String(l.place!.first);
                  return (
                    <input
                      key={l.id}
                      aria-label={`Label for this place`}
                      title="Type to relabel this place; clear it to go back to the default"
                      className="w-12 rounded-full border border-stroke bg-white px-1.5 text-center text-xs text-black outline-none focus:ring-2 focus:ring-primary/40 dark:border-strokedark dark:bg-boxdark dark:text-white"
                      readOnly={!editable}
                      value={draftOf(l.id, l.text)}
                      onMouseEnter={(ev) => { ev.stopPropagation(); spotLabel(l); }}
                      onChange={(ev) => typing(l.id, ev.target.value)}
                      onBlur={() =>
                        settle(l.id, (v) => {
                          const edits = { ...(p.edits ?? {}) };
                          if (v.trim()) edits[key] = v.trim();
                          else delete edits[key];
                          setPlaces(e, { ...p, edits: Object.keys(edits).length ? edits : undefined });
                        }, l.text)
                      }
                      onKeyDown={(ev) => ev.key === "Enter" && (ev.target as HTMLInputElement).blur()}
                    />
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default LegendLabels;
