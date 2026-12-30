import { useCallback, useContext, useId, useEffect, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { isPracticeMode } from "@/lib/practiceMode";
import { headingsOf, saveStudyNotes, withStropheHeading } from "@/lib/stropheHeadings";
import { FormatContext } from "..";
import { StropheAlignContext, useHeadingDraft, useHeadingDraftHeight } from "./stropheAlign";

/*
  Strophe headings. A heading is the `title` of the strophe's entry in the
  study notes, per layer (layerStrophes[layerId][stropheId]); layer 0 falls
  back to the legacy root `strophes` array. Strophe notes are gone (layer
  notes cover them): the old note body (`text`) is dropped on save, and the
  server keeps only the heading (see sanitizeStudyNotes).
*/

// Returns a function that sets a strophe's heading in the active layer and saves it.
export const useSaveStropheHeading = (stropheId: number, firstWordId: number, lastWordId: number) => {
  const { ctxStudyId, ctxStudyNotes, ctxSetStudyNotes, ctxActiveLayerId, ctxPracticeMode, ctxInViewMode,
    ctxStudyMetadata, ctxAddToHistory } = useContext(FormatContext);

  return useCallback(
    (title: string) => {
      if (ctxInViewMode) return;
      const payload = withStropheHeading(
        ctxStudyNotes,
        ctxActiveLayerId ?? 0,
        stropheId,
        title,
        firstWordId,
        lastWordId,
      );
      if (payload === ctxStudyNotes) return;
      // One undo step per heading edit.
      ctxAddToHistory(ctxStudyMetadata, { headings: headingsOf(payload) });
      ctxSetStudyNotes(payload);
      // Practice studies are never saved.
      saveStudyNotes(ctxStudyId, payload, ctxPracticeMode || isPracticeMode());
    },
    [ctxInViewMode, ctxStudyNotes, ctxActiveLayerId, stropheId, firstWordId, lastWordId, ctxSetStudyNotes, ctxStudyId, ctxPracticeMode, ctxStudyMetadata, ctxAddToHistory],
  );
};

// The text box a heading is typed in. Enter keeps it, Escape drops the edit.
export const StropheHeadingEditor = ({
  value,
  onChange,
  onCommit,
  onCancel,
  stropheId,
  color,
  textClassName,
}: {
  value: string;
  onChange: (value: string) => void;
  onCommit: () => void;
  onCancel: () => void;
  stropheId: number;
  color: string;
  textClassName: string;
}) => {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  // Escape (or a commit from Enter) unmounts the box, which also blurs it;
  // that blur must not commit a second time.
  const doneRef = useRef(false);

  const owner = useId();
  const headingDrafts = useContext(StropheAlignContext)?.headingDrafts;

  // Grow with the text, so a long heading wraps instead of scrolling (the
  // placeholder never wraps, so an empty box is always one row), and tell
  // the other columns, so they open the same space before the next paint.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
    headingDrafts?.publish({ owner, stropheId, text: value, height: el.offsetHeight });
  }, [value, headingDrafts, owner, stropheId]);

  useLayoutEffect(() => () => headingDrafts?.clear(owner), [headingDrafts, owner]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, []);

  // Clicking anywhere else closes the box. The passage cancels mousedown for
  // drag-to-select, so the browser doesn't move focus off the box there; do it
  // here. On click rather than mousedown, so the rows don't move from under the
  // pointer mid-click, and flushed so whatever was clicked sees the saved heading.
  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      const el = ref.current;
      const target = event.target;
      if (!el || !(target instanceof Element) || el.contains(target)) return;
      // The tutorial's bubble isn't the page, and this strophe's own heading
      // button closes the box itself (closing here first would reopen it).
      if (target.closest("[data-tour-ui]")) return;
      const headingButton = target.closest('[data-tour="strophe-heading-btn"]');
      if (headingButton && el.closest("[data-strophe-block]")?.contains(headingButton)) return;
      flushSync(() => el.blur());
    };
    document.addEventListener("click", closeOnOutsideClick, true);
    return () => document.removeEventListener("click", closeOnOutsideClick, true);
  }, []);

  const finish = (commit: boolean) => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (commit) onCommit();
    else onCancel();
  };

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          finish(true);
        } else if (e.key === "Escape") {
          e.preventDefault();
          finish(false);
        }
      }}
      onBlur={() => finish(true)}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      data-tour="strophe-heading"
      data-strophe-id={stropheId}
      aria-label="Strophe heading"
      placeholder="Add strophe heading..."
      dir="auto"
      className={`block w-full resize-none overflow-hidden rounded border border-primary bg-transparent px-1 py-0.5 text-base font-semibold outline-none placeholder-shown:whitespace-nowrap placeholder:font-normal placeholder:italic placeholder:opacity-60 ${textClassName}`}
      style={{ color }}
    />
  );
};

// The heading as it is being typed in the other language column: same text,
// and exactly the text box's height, so the rows below stay level across columns.
export const StropheHeadingMirror = ({
  stropheId,
  color,
  textClassName,
}: {
  stropheId: number;
  color: string;
  textClassName: string;
}) => {
  const height = useHeadingDraftHeight(stropheId) ?? 0;
  const text = useHeadingDraft(useContext(StropheAlignContext)?.headingDrafts, (draft) => draft?.text ?? "");
  return (
    <div
      data-heading-mirror={stropheId}
      aria-hidden="true"
      dir="auto"
      className={`w-full overflow-hidden whitespace-normal break-words px-1 py-0.5 text-base font-semibold ${textClassName}`}
      style={{ color, height }}
    >
      {text}
    </div>
  );
};
