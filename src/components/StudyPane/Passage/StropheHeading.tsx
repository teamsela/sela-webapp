import { useCallback, useContext, useLayoutEffect, useRef } from "react";
import { isPracticeMode } from "@/lib/practiceMode";
import { withStropheHeading } from "@/lib/stropheHeadings";
import { FormatContext } from "..";

/*
  Strophe headings. A heading is the `title` of the strophe's entry in the
  study notes, per layer (layerStrophes[layerId][stropheId]); layer 0 falls
  back to the legacy root `strophes` array. Strophe notes are gone (layer
  notes cover them): the old note body (`text`) is dropped on save, and the
  server keeps only the heading (see sanitizeStudyNotes).
*/

// Returns a function that sets a strophe's heading in the active layer and saves it.
export const useSaveStropheHeading = (stropheId: number, firstWordId: number, lastWordId: number) => {
  const { ctxStudyId, ctxStudyNotes, ctxSetStudyNotes, ctxActiveLayerId, ctxPracticeMode, ctxInViewMode } =
    useContext(FormatContext);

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
      ctxSetStudyNotes(payload);
      // Practice studies are never saved.
      if (!ctxStudyId || ctxPracticeMode || isPracticeMode()) return;
      fetch("/api/noteSync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studyId: ctxStudyId, text: payload }),
        keepalive: true,
      })
        .then((res) => {
          if (!res.ok) throw new Error("Save failed");
        })
        .catch((err) => console.error("Strophe heading save error:", err));
    },
    [ctxInViewMode, ctxStudyNotes, ctxActiveLayerId, stropheId, firstWordId, lastWordId, ctxSetStudyNotes, ctxStudyId, ctxPracticeMode],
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

  // Grow with the text, so a long heading wraps instead of scrolling.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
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
      className={`block w-full resize-none overflow-hidden rounded border border-primary bg-transparent px-1 py-0.5 text-base font-semibold outline-none placeholder:font-normal placeholder:italic placeholder:opacity-60 ${textClassName}`}
      style={{ color }}
    />
  );
};
