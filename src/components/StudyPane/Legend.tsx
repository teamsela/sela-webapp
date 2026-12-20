import { Fragment, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LuChevronDown, LuEye, LuEyeOff, LuGripVertical, LuEllipsis, LuLink2, LuX } from "react-icons/lu";

import { FormatContext } from "./index";
import type { StudyMetadata } from "@/lib/data";
import { updateMetadataInDb } from "@/lib/studyPersistence";
import {
  bringBack, buildKey, colourUsage, combine, keySettings, kindName, leaveOut, split, withKeySettings, withLabel, withPlaces,
  type KeyEntry,
} from "@/lib/colourKey";
import { Swatch } from "./Export/ColourNames";
import LegendLabels from "./LegendLabels";
import { nextLabel } from "@/lib/labels";
import { suggestNames } from "@/lib/legendSuggest";

/*
  The legend: what the study's colours mean, for the layer open. Each entry
  is one or more colours with one name. Colours that always go together are
  combined automatically and neutral colours (black or grey text, grey
  outlines) are left out; the user can name, combine, split, leave out and
  bring back entries, and their choices are saved with the study and used
  by every export. Hovering an entry lights up what it marks in the passage.
*/

/** Where the legend was left (this browser). */
const POS_KEY = "sela-legend-position";

const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

/** An entry's colours, small and overlapping a little, so several fit beside a name. */
const Swatches = ({ e }: { e: KeyEntry }) => (
  <span className="flex shrink-0 items-center -space-x-1.5">
    {e.members.map((m) => (
      <span key={m.id} className="flex scale-[0.8]">
        <Swatch c={m} />
      </span>
    ))}
  </span>
);

// Row buttons show on hover or focus (always, on touch screens), leaving room for the name.
const ROW_BUTTON = `shrink-0 rounded-md p-1 text-body opacity-0 transition-opacity hover:bg-gray-2 hover:text-black group-hover:opacity-100 focus:opacity-100 [@media(hover:none)]:opacity-100 dark:text-bodydark dark:hover:bg-meta-4 ${FOCUS}`;

/** Lights up, in the passage, the words or strophes an entry marks; dims the rest. */
const spotCss = (e: KeyEntry | null) => {
  if (!e) return "";
  const ring = "opacity:1!important;box-shadow:0 0 0 2px #FFC300,0 0 0 5px rgba(255,195,0,.35);border-radius:6px;";
  let css = "#selaPassage [data-word-id],#selaPassage [data-strophe-block]{transition:opacity .15s,box-shadow .15s}";
  if (e.words.size) {
    css += "#selaPassage [data-word-id]{opacity:.28}";
    // A selected strophe's yellow outline fades too (the strophe itself stays, so the lit words in it stay clear).
    if (!e.strophes.size) css += "#selaPassage [data-strophe-block]{outline-color:rgba(255,195,0,.2)!important;filter:none!important;transition:outline-color .15s}";
    css += [...e.words].map((id) => `#selaPassage [data-word-id="${id}"]`).join(",") + `{${ring}}`;
  }
  if (e.strophes.size) {
    css += "#selaPassage [data-strophe-block]{opacity:.35}";
    css += [...e.strophes].map((id) => `#selaPassage [data-strophe-block="${id}"]`).join(",") + `{${ring}}`;
  }
  return css;
};

const Legend = ({ right, onClose }: { right: number; onClose: () => void }) => {
  const {
    ctxPassageProps, ctxActiveLayerId, ctxWordsColorMap, ctxStudyMetadata, ctxSetStudyMetadata, ctxAddToHistory,
    ctxStudyId, ctxInViewMode, ctxLayers,
  } = useContext(FormatContext);
  const editable = !ctxInViewMode;
  const layerId = ctxActiveLayerId;
  const settings = keySettings(ctxStudyMetadata, layerId);
  const entries = useMemo(
    () => buildKey(colourUsage(ctxPassageProps, layerId, ctxWordsColorMap), ctxStudyMetadata.colorKey?.[String(layerId)], ctxStudyMetadata.colorLabels),
    [ctxPassageProps, layerId, ctxWordsColorMap, ctxStudyMetadata.colorKey, ctxStudyMetadata.colorLabels]
  );
  const inKey = entries.filter((e) => !e.out);
  // Names Sela can suggest for unnamed word colours (motif categories, or the one word they all are).
  const suggested = useMemo(() => new Map(entries.filter((e) => !e.out && !e.label).map((e) => [e.id, suggestNames(e, ctxPassageProps)])), [entries, ctxPassageProps]);
  const outOfKey = entries.filter((e) => e.out);

  const [collapsed, setCollapsed] = useState(false);

  // Where the legend sits, once dragged by its header: its top-left corner in the passage area, kept
  // inside it and remembered (in this browser). Until then, the bottom-right corner. Double-click resets.
  const panel = useRef<HTMLElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(POS_KEY) ?? "null");
      return saved && typeof saved.x === "number" && typeof saved.y === "number" ? saved : null;
    } catch {
      return null;
    }
  });
  const clamp = (p: { x: number; y: number }) => {
    const el = panel.current;
    const box = el?.offsetParent as HTMLElement | null;
    if (!el || !box) return p;
    // The area's padding is where the header, toolbar and footer sit over it.
    const cs = getComputedStyle(box);
    // The fixed header (with the toolbar) can reach further down than the padding.
    const header = document.getElementById("selaHeader")?.getBoundingClientRect().bottom ?? 0;
    const top = Math.max(parseFloat(cs.paddingTop) || 0, header - box.getBoundingClientRect().top);
    const bottom = parseFloat(cs.paddingBottom) || 0;
    return {
      x: Math.max(8, Math.min(p.x, box.clientWidth - el.offsetWidth - 8)),
      y: Math.max(top + 8, Math.min(p.y, box.clientHeight - bottom - Math.min(el.offsetHeight, 120) - 8)),
    };
  };
  const remember = (p: { x: number; y: number } | null) => {
    try {
      if (p) window.localStorage.setItem(POS_KEY, JSON.stringify(p));
      else window.localStorage.removeItem(POS_KEY);
    } catch {
      // not remembered; it still moves
    }
  };
  // Kept in view when the window (or the side panel) changes size.
  useEffect(() => {
    const fit = () => setPos((p) => (p ? clamp(p) : p));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [right]);
  const startDrag = (ev: React.PointerEvent<HTMLElement>) => {
    if (ev.button !== 0 || (ev.target as Element).closest("button, input")) return;
    const el = panel.current;
    if (!el) return;
    ev.preventDefault();
    const from = { x: ev.clientX, y: ev.clientY, left: el.offsetLeft, top: el.offsetTop };
    let last = { x: from.left, y: from.top };
    const move = (m: PointerEvent) => {
      last = clamp({ x: from.left + m.clientX - from.x, y: from.top + m.clientY - from.y });
      setPos(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      remember(last);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  // With the keyboard: arrow keys on the header move it.
  const nudge = (ev: React.KeyboardEvent<HTMLElement>) => {
    const step = ev.shiftKey ? 48 : 16;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
    if (!d || (ev.target as Element).closest("button, input")) return;
    ev.preventDefault();
    const el = panel.current;
    if (!el) return;
    const next = clamp({ x: el.offsetLeft + d[0], y: el.offsetTop + d[1] });
    setPos(next);
    remember(next);
  };
  const [showOut, setShowOut] = useState(false);
  const [spot, setSpot] = useState<KeyEntry | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [menu, setMenu] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  // The last change, to undo from here (the toolbar's undo works too).
  const [undo, setUndo] = useState<{ text: string; prev: Pick<StudyMetadata, "colorKey" | "colorLabels" | "labels"> } | null>(null);
  const undoTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(undoTimer.current), []);
  // A spotlit entry that changed or went away is dropped.
  useEffect(() => setSpot((s) => (s && entries.some((e) => e.id === s.id) ? entries.find((e) => e.id === s.id)! : null)), [entries]);

  /** Saves a change: in the study, its undo history and (for owners) the database. */
  const commit = (next: StudyMetadata, text?: string) => {
    const prev = { colorKey: ctxStudyMetadata.colorKey, colorLabels: ctxStudyMetadata.colorLabels, labels: ctxStudyMetadata.labels };
    ctxSetStudyMetadata(next);
    ctxAddToHistory(next);
    if (editable) updateMetadataInDb(ctxStudyId, next);
    if (text) {
      setUndo({ text, prev });
      window.clearTimeout(undoTimer.current);
      undoTimer.current = window.setTimeout(() => setUndo(null), 6000);
    }
  };
  const change = (s: typeof settings, text: string) => commit(withKeySettings(ctxStudyMetadata, layerId, s), text);
  const nameOf = (e: KeyEntry) => e.label || kindName(e);

  const saveName = (e: KeyEntry) => {
    if (!(e.id in drafts)) return;
    const value = drafts[e.id];
    setDrafts(({ [e.id]: _, ...rest }) => rest);
    if (value.trim() !== e.label) commit(withLabel(ctxStudyMetadata, e, value));
  };

  const doCombine = (into: KeyEntry, from: KeyEntry) => {
    if (into.id === from.id) return;
    change(combine(settings, into, from), `Combined ${nameOf(from)} into ${nameOf(into)}`);
  };

  const layerName = ctxLayers.length > 1 ? ctxLayers.find((l) => l.id === layerId)?.name : undefined;

  return (
    <>
      <style>{spotCss(spot)}</style>
      <section
        ref={panel}
        aria-label="Legend"
        className="absolute bottom-4 z-[60] flex max-h-[60%] w-[320px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl bg-white shadow-[0_12px_32px_-8px_rgba(16,24,40,0.25)] ring-1 ring-black/5 dark:bg-boxdark dark:ring-strokedark"
        style={pos ? { left: pos.x, top: pos.y, bottom: "auto" } : { right: right + 16 }}
        onMouseLeave={() => !focused && setSpot(null)}
      >
        <header
          className="flex cursor-grab touch-none select-none items-center gap-2 border-b border-stroke px-3 py-2.5 active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 dark:border-strokedark"
          title="Drag to move (double-click to put back)"
          tabIndex={0}
          aria-label="Legend: drag or use the arrow keys to move"
          onPointerDown={startDrag}
          onKeyDown={nudge}
          onDoubleClick={(ev) => {
            if ((ev.target as Element).closest("button, input")) return;
            setPos(null);
            remember(null);
          }}
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-black dark:text-white">Legend</span>
            {layerName && <span className="block truncate text-xs text-body dark:text-bodydark">{layerName}</span>}
          </span>
          <button type="button" aria-label={collapsed ? "Expand legend" : "Collapse legend"} aria-expanded={!collapsed} onClick={() => setCollapsed((c) => !c)} className={`rounded-md p-1.5 text-body hover:bg-gray-2 hover:text-black dark:text-bodydark dark:hover:bg-meta-4 ${FOCUS}`}>
            <LuChevronDown className={`transition-transform ${collapsed ? "rotate-180" : ""}`} />
          </button>
          <button type="button" aria-label="Close legend" onClick={onClose} className={`rounded-md p-1.5 text-body hover:bg-gray-2 hover:text-black dark:text-bodydark dark:hover:bg-meta-4 ${FOCUS}`}>
            <LuX />
          </button>
        </header>

        {!collapsed && (
          <div className="flex min-h-0 flex-col overflow-y-auto p-2">
            {editable && inKey.length > 1 && (
              <p className="px-1.5 pb-1.5 text-xs text-body dark:text-bodydark">Name what each colour means. Drag one onto another to combine them.</p>
            )}
            {!entries.length && <p className="px-2 py-3 text-sm text-body dark:text-bodydark">No colours yet. Colour words or strophes and they&rsquo;ll appear here to name.</p>}

            <ul className="flex flex-col gap-0.5">
              {inKey.map((e) => (<Fragment key={e.id}>
                <li
                  key={e.id}
                  className={`group relative flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors ${over === e.id && drag && drag !== e.id ? "bg-primary/10 ring-1 ring-primary/40" : spot?.id === e.id ? "bg-gray-2 dark:bg-meta-4" : ""}`}
                  onMouseEnter={() => !focused && setSpot(e)}
                  draggable={editable}
                  onDragStart={(ev) => {
                    setDrag(e.id);
                    ev.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={() => {
                    setDrag(null);
                    setOver(null);
                  }}
                  onDragOver={(ev) => {
                    if (!drag || drag === e.id) return;
                    ev.preventDefault();
                    setOver(e.id);
                  }}
                  onDragLeave={() => setOver((o) => (o === e.id ? null : o))}
                  onDrop={(ev) => {
                    ev.preventDefault();
                    const from = inKey.find((x) => x.id === drag);
                    if (from) doCombine(e, from);
                    setDrag(null);
                    setOver(null);
                  }}
                >
                  {editable && <LuGripVertical aria-hidden="true" className="-mx-0.5 shrink-0 cursor-grab text-bodydark2 opacity-0 transition-opacity group-hover:opacity-100" />}
                  <Swatches e={e} />
                  {editable ? (
                    <input
                      type="text"
                      value={drafts[e.id] ?? e.label}
                      placeholder={kindName(e)}
                      aria-label={`Name for ${e.label || kindName(e).toLowerCase()}`}
                      onChange={(ev) => setDrafts((d) => ({ ...d, [e.id]: ev.target.value }))}
                      onFocus={() => {
                        setFocused(e.id);
                        setSpot(e);
                      }}
                      onBlur={() => {
                        saveName(e);
                        setFocused(null);
                        setSpot(null);
                      }}
                      onKeyDown={(ev) => ev.key === "Enter" && (ev.target as HTMLInputElement).blur()}
                      className="h-7 min-w-0 flex-1 rounded-md bg-transparent px-1.5 text-sm text-black outline-none ring-inset placeholder:text-bodydark2 hover:ring-1 hover:ring-stroke focus:bg-white focus:ring-2 focus:ring-primary/50 dark:text-white dark:focus:bg-form-input"
                    />
                  ) : (
                    <span className={`min-w-0 flex-1 truncate px-1.5 text-sm ${e.label ? "text-black dark:text-white" : "text-bodydark2"}`}>{nameOf(e)}</span>
                  )}
                  {e.made !== "single" && (
                    <LuLink2
                      aria-label={e.made === "auto" ? "Combined automatically: these colours always go together" : "Combined by you"}
                      title={e.made === "auto" ? "Combined automatically: these colours always go together" : "Combined by you"}
                      className={`shrink-0 ${e.made === "auto" ? "text-bodydark2" : "text-primary"}`}
                    />
                  )}
                  {editable && (
                    <>
                      <button type="button" aria-label={`Leave ${nameOf(e)} out of the legend`} title="Leave out" onClick={() => change(leaveOut(settings, e), `Left out ${nameOf(e)}`)} className={ROW_BUTTON}>
                        <LuEye />
                      </button>
                      <button type="button" aria-label={`More for ${nameOf(e)}`} aria-expanded={menu === e.id} onClick={() => setMenu(menu === e.id ? null : e.id)} className={`${ROW_BUTTON} ${menu === e.id ? "opacity-100" : ""}`}>
                        <LuEllipsis />
                      </button>
                    </>
                  )}
                  {menu === e.id && (
                    <div role="menu" className="absolute right-1 top-full z-10 mt-1 w-56 rounded-lg bg-white p-1 text-sm shadow-[0_12px_24px_-6px_rgba(16,24,40,0.2)] ring-1 ring-stroke dark:bg-boxdark dark:ring-strokedark" onMouseLeave={() => setMenu(null)}>
                      <button
                        type="button"
                        role="menuitem"
                        className="block w-full rounded-md px-2.5 py-1.5 text-left text-black hover:bg-gray-2 dark:text-white dark:hover:bg-meta-4"
                        onClick={() => {
                          setMenu(null);
                          const used = Object.values(settings.places ?? {}).map((p) => p.base).concat((ctxStudyMetadata.labels?.[String(layerId)] ?? []).map((l) => l.text));
                          change(withPlaces(settings, e.id, settings.places?.[e.id] ? null : { base: nextLabel(used), style: "prime" }), settings.places?.[e.id] ? `Stopped labelling ${nameOf(e)}` : `Labelled each place of ${nameOf(e)}`);
                        }}
                      >
                        {settings.places?.[e.id] ? "Stop labelling each place" : "Label each place (A, A′, A″…)"}
                      </button>
                      {e.members.length > 1 && (
                        <button type="button" role="menuitem" className="block w-full rounded-md px-2.5 py-1.5 text-left text-black hover:bg-gray-2 dark:text-white dark:hover:bg-meta-4" onClick={() => { setMenu(null); change(split(settings, e), `Split ${nameOf(e)}`); }}>
                          Split into its colours
                        </button>
                      )}
                      {inKey.length > 1 && <span className="block px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-body dark:text-bodydark">Combine with</span>}
                      {inKey.filter((x) => x.id !== e.id).map((x) => (
                        <button key={x.id} type="button" role="menuitem" className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-black hover:bg-gray-2 dark:text-white dark:hover:bg-meta-4" onClick={() => { setMenu(null); doCombine(e, x); }}>
                          <Swatches e={x} />
                          <span className="truncate">{nameOf(x)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </li>
                {editable && !e.label && !(e.id in drafts) && (spot?.id === e.id || focused === e.id) && (suggested.get(e.id)?.length ?? 0) > 0 && (
                  <li className="-mt-0.5 flex flex-wrap items-center gap-1 pb-1 pl-10 pr-1.5" onMouseEnter={() => !focused && setSpot(e)}>
                    <span className="text-[11px] text-body dark:text-bodydark">Name it</span>
                    {suggested.get(e.id)!.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onMouseDown={(ev) => ev.preventDefault()}
                        onClick={() => commit(withLabel(ctxStudyMetadata, e, name), `Named ${kindName(e).toLowerCase()} “${name}”`)}
                        title="From the Motif panel's categories and the words themselves"
                        className={`rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/20 ${FOCUS}`}
                      >
                        {name}
                      </button>
                    ))}
                  </li>
                )}
                </Fragment>
              ))}
            </ul>

            {outOfKey.length > 0 && (
              <div className="mt-1 border-t border-stroke pt-1 dark:border-strokedark">
                <button type="button" aria-expanded={showOut} onClick={() => setShowOut((v) => !v)} className={`flex w-full items-center gap-1.5 rounded-md px-1.5 py-1.5 text-xs font-medium text-body hover:text-black dark:text-bodydark dark:hover:text-white ${FOCUS}`}>
                  <LuChevronDown className={`transition-transform ${showOut ? "" : "-rotate-90"}`} />
                  Not in legend ({outOfKey.length})
                </button>
                {showOut && (
                  <ul className="flex flex-col gap-0.5">
                    {outOfKey.map((e) => (
                      <li key={e.id} className="flex items-center gap-2 rounded-lg px-1.5 py-1 opacity-70 hover:opacity-100" onMouseEnter={() => setSpot(e)}>
                        <Swatches e={e} />
                        <span className="min-w-0 flex-1 truncate text-sm text-black dark:text-white">{nameOf(e)}</span>
                        <span className="shrink-0 text-[11px] text-body dark:text-bodydark">{e.out === "neutral" ? "plain colour" : "left out"}</span>
                        {editable && (
                          <button type="button" aria-label={`Put ${nameOf(e)} back in the legend`} title="Put back" onClick={() => change(bringBack(settings, e), `Put back ${nameOf(e)}`)} className={`shrink-0 rounded-md p-1 text-body hover:bg-gray-2 hover:text-black dark:text-bodydark dark:hover:bg-meta-4 ${FOCUS}`}>
                            <LuEyeOff />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <LegendLabels
              entries={inKey}
              settings={settings}
              editable={editable}
              commit={commit}
              onSpot={(words, strophe) =>
                setSpot(words ? ({ id: "label", words: new Set(strophe === undefined ? words : []), strophes: new Set(strophe === undefined ? [] : [strophe]) } as unknown as KeyEntry) : null)
              }
            />
          </div>
        )}

        {!collapsed && (undo || (editable && Object.keys(settings).length > 0)) && (
          <footer className="flex items-center gap-2 border-t border-stroke px-3 py-2 text-xs dark:border-strokedark">
            {undo ? (
              <>
                <span role="status" className="min-w-0 flex-1 truncate text-body dark:text-bodydark">{undo.text}</span>
                <button type="button" className="font-semibold text-primary hover:underline" onClick={() => { commit({ ...ctxStudyMetadata, ...undo.prev }); setUndo(null); }}>
                  Undo
                </button>
              </>
            ) : (
              <button type="button" className="ml-auto text-body hover:text-black hover:underline dark:text-bodydark dark:hover:text-white" onClick={() => change(settings.places ? { places: settings.places } : {}, "Reset the legend")} title="Put every colour back as Sela groups it (names stay)">
                Reset legend
              </button>
            )}
          </footer>
        )}
        {ctxInViewMode && !collapsed && <p className="border-t border-stroke px-3 py-2 text-xs text-body dark:border-strokedark dark:text-bodydark">Only the study&rsquo;s owner can change the legend.</p>}
      </section>
    </>
  );
};

export default Legend;
