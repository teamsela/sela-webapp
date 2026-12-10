"use client";

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { IconRoute } from "@tabler/icons-react";
import { LuLayoutDashboard, LuListChecks, LuMousePointerClick, LuPlus } from "react-icons/lu";

import { FormatContext } from "@/components/StudyPane";
import { InfoPaneActionType, LanguageMode } from "@/lib/types";
import NewStudyModal from "@/components/Modals/NewStudy";
import { useLayout } from "@/components/StudyPane/Responsive/layout";
import { announceTourStep } from "@/lib/tutorials/tourEvents";
import {
  buildTourSnapshot,
  forLayout,
  withPanelOpen,
  isActionStep,
  advanceChecks,
  stepChecks,
  type CheckProgress,
  resolveAction,
  resolveBody,
  resolveBubbleOver,
  resolveCallout,
  resolveMissGlow,
  resolvePlacement,
  resolveKeepClear,
  resolveLabel,
  resolveShow,
  resolveTitle,
  resolveDoneText,
  resolveResult,
  resolveTarget,
  type TourDefinition,
  type TourLanguage,
  type TourSnapshot,
  type TourStep,
} from "@/lib/tutorials/tour";
import type { PracticeControls, PracticeState } from "@/lib/tutorials/practiceState";
import TourOverlay, { tourOutlineButton, tourPrimaryButton, tourSecondaryButton } from "./TourOverlay";
import { useTourTick } from "./tourTicker";
import { FinishTile } from "./FinishTile";
import { REVIEW_BUTTON_ROOM, ReviewCorner, ReviewList } from "./ReviewPicker";
import { withControlChips } from "./controlChips";

/*
  Runs a tutorial's guided tour (see lib/tutorials/tours.ts) while a tutorial study is in practice mode.

  Every time the study is opened the tour starts from the beginning, on a
  fresh practice copy: nothing from an earlier attempt is kept (practice
  changes are never saved, and the tour's place isn't either). A step the
  user has to do is checked a few times a second against what the study
  screen shows; once it is done the bubble confirms it and the button
  becomes Continue, and the tour waits for the user. Steps can compare
  against a snapshot taken when they began (for "make two more strophes" or
  "merge two stanzas"). A small pill above the footer says this is a
  practice copy and reopens the tour.

  Checkpoints: the study state is captured (in memory, for this visit only)
  at the start of every step, so Back puts the previous step's starting
  state back and the passage always matches the step being shown.
*/

type TourProgress = { step: number; open: boolean };

/** The target plus what a step also shows (TourStep.show); undefined when there is nothing extra. */
const withShown = (target: string | undefined, shown: string | undefined) =>
  shown ? [target, shown].filter(Boolean).join(", ") : undefined;

type Checkpoints = Record<string, PracticeState>;

/** Keep checkpoints up to and including `step`; later ones are out of date. */
const keepUpTo = (checkpoints: Checkpoints, step: number): Checkpoints =>
  Object.fromEntries(Object.entries(checkpoints).filter(([k]) => Number(k) <= step));

/** Run a step's start-up tidying (see TourStep.onStart). */
const tidyFor = (steps: TourStep[], index: number, practice: PracticeControls) => {
  const onStart = steps[index]?.onStart;
  if (onStart?.clearSelection) practice.clearSelection();
  if (onStart?.closeInfoPane) practice.closeInfoPane();
};

const InterfaceTour = ({
  tour,
  infoPaneAction,
  setCloneStudyOpen,
  practice,
  initialStep = 0,
}: {
  tour: TourDefinition;
  /** The study the tour runs on (progress isn't stored, so it isn't needed now). */
  studyId: string;
  infoPaneAction: InfoPaneActionType;
  setCloneStudyOpen: (open: boolean) => void;
  practice: PracticeControls;
  /** Where the tour begins (tests only; a real visit always starts at the welcome card). */
  initialStep?: number;
}) => {
  const practiceRef = useRef(practice);
  practiceRef.current = practice;
  const ctx = useContext(FormatContext);
  // Each step as it runs at this screen size (phone menus, touch wording).
  const { mode } = useLayout();
  const steps = useMemo(() => tour.steps.map((st) => forLayout(st, mode)), [tour.steps, mode]);
  const touch = mode === "phone" || mode === "tablet";
  // This visit's step checkpoints (see the note at the top); never stored.
  const checkpointsRef = useRef<Checkpoints>({});
  const actionStepIds = useMemo(() => steps.filter(isActionStep).map((s) => s.id), [steps]);
  const [newStudyOpen, setNewStudyOpen] = useState(false);
  // Reviewing: after the end, a task picked to try again (see ReviewPicker).
  // Every step's checkpoint from the first run is kept, so any task can be
  // gone to, in any order, and starts as it did the first time.
  const [reviewing, setReviewing] = useState(false);
  const reviewingRef = useRef(false);
  reviewingRef.current = reviewing;
  // The closing card showing the list of tasks; the corner list opened.
  const [picking, setPicking] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  // The language chosen for the passage (Continue in English / Hebrew), put
  // back after a checkpoint from before a new choice is restored.
  const languageRef = useRef<TourLanguage | null>(null);

  const [progress, setProgress] = useState<TourProgress | null>(null);
  const [snapshot, setSnapshot] = useState<TourSnapshot | null>(null);
  const [start, setStart] = useState<TourSnapshot | null>(null);
  const startRef = useRef(start);
  startRef.current = start;
  // Which step `start` (and so `snapshot`) belongs to. Until the new step's
  // start snapshot is in, the screen readings are the previous step's.
  const [startStepId, setStartStepId] = useState<string | null>(null);

  // Latest screen state for the polling check (metadata is sometimes mutated
  // in place, so it is read fresh on every tick rather than via React deps).
  const live = useRef({ ctx, infoPaneAction });
  live.current = { ctx, infoPaneAction };

  const takeSnapshot = useCallback((): TourSnapshot => {
    const { ctx: c, infoPaneAction: pane } = live.current;
    return buildTourSnapshot({
      languageMode: c.ctxLanguageMode,
      nonEnglishDisplayMode: c.ctxNonEnglishDisplayMode,
      passageProps: c.ctxPassageProps,
      selectedWords: c.ctxSelectedWords,
      studyMetadata: c.ctxStudyMetadata,
      boxStyle: c.ctxBoxDisplayConfig?.style,
      notesOn: !!c.ctxStropheNoteBtnOn,
      studyNotes: c.ctxStudyNotes,
      layers: c.ctxLayers,
      activeLayerId: c.ctxActiveLayerId,
      selectedStropheIds: (c.ctxSelectedStrophes ?? []).map((sp: { stropheId: number }) => sp.stropheId),
      colorAction: c.ctxColorAction,
      infoPaneAction: pane,
      esvOpen: !!document.querySelector('[data-tour="esv-popover"][data-open="true"]'),
      wordInfoOpen:
        document.querySelector('[data-tour="word-info"]')?.getAttribute("aria-expanded") === "true",
      // Notes shown on screen (with the notes button on, every strophe's note is
      // rendered and the closed ones hidden with display: none).
      openNoteStropheIds: Array.from(document.querySelectorAll('[data-tour="strophe-note"]')).flatMap((el) => {
        if (el.getClientRects().length === 0) return [];
        const id = el.closest("[data-strophe-block]")?.getAttribute("data-strophe-block");
        return id == null ? [] : [Number(id)];
      }),
      openSyntaxSections: Array.from(
        document.querySelectorAll('[data-tour="syntax-section"][aria-expanded="true"]')
      ).map((el) => el.getAttribute("data-section-id") ?? ""),
      activeHighlights: { ...(c.ctxActiveHighlightIds ?? {}) },
      stanzaTitleDraft:
        document.querySelector<HTMLTextAreaElement>('textarea[data-tour="stanza-title"]')?.value ?? null,
      newLayerDraft: document.querySelector<HTMLInputElement>('input[data-tour="new-layer-name"]')?.value ?? null,
    });
  }, []);

  // Start the tour from scratch when the study opens. (`steps` also changes
  // when the screen changes size; the tour then carries on where it is.)
  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const first = Math.min(Math.max(initialStep, 0), steps.length - 1);
    checkpointsRef.current = { "0": practiceRef.current.capture() };
    if (first > 0) checkpointsRef.current[String(first)] = practiceRef.current.capture();
    tidyFor(steps, first, practiceRef.current);
    setProgress({ step: first, open: true });
  }, [steps, initialStep]);

  const update = useCallback((next: TourProgress) => setProgress(next), []);

  // A panel step whose panel isn't open points at the panel's tab instead.
  const step = progress && steps[progress.step] ? withPanelOpen(steps[progress.step], snapshot, mode) : undefined;
  const isLast = !!progress && progress.step === steps.length - 1;

  // A fresh "start" snapshot whenever a step begins. Taken a moment later, so
  // a just-restored passage has finished laying out. Reopening the tour on
  // the same step (Resume) keeps the step's start and its ticks: what was done
  // while the tour was closed still counts, and a step that compares with its
  // start (a layer added since) still knows what it began with.
  const startedStepRef = useRef<number | null>(null);
  useEffect(() => {
    if (!progress?.open) return;
    const stepId = steps[progress.step]?.id ?? null;
    if (startedStepRef.current === progress.step) {
      const st = steps[progress.step];
      const now = takeSnapshot();
      setSnapshot(now);
      if (st) announceTourStep(resolveTarget(withPanelOpen(st, now, mode), now, startRef.current ?? now));
      return;
    }
    startedStepRef.current = progress.step;
    setStartStepId(null);
    const id = window.setTimeout(() => {
      const now = takeSnapshot();
      setStart(now);
      setSnapshot(now);
      setStartStepId(stepId);
      // Let tucked-away controls (ribbon groups, the phone's menus) show this step's target.
      const st = steps[progress.step];
      if (st) announceTourStep(resolveTarget(withPanelOpen(st, now, mode), now, now));
    }, 150);
    return () => window.clearTimeout(id);
  }, [progress?.step, progress?.open, steps, takeSnapshot, mode]);

  // Watch the screen a few times a second while an action step is showing.
  // (Panel steps are watched too: their target changes once the panel opens.)
  useTourTick(
    () => setSnapshot(takeSnapshot()),
    !!progress?.open && !!step && (isActionStep(step) || step.panel !== undefined),
    [step, takeSnapshot],
    false
  );

  const goTo = useCallback(
    (index: number) => {
      const current = progress?.step ?? 0;
      let checkpoints = checkpointsRef.current;
      if (reviewingRef.current) {
        // Reviewing: every step starts from its first-run checkpoint, and
        // none is dropped (a task can be picked again, in any order).
        const saved = checkpoints[String(index)];
        if (index !== current && saved) {
          practiceRef.current.restore(saved);
          // A step after the language choice: the passage in the language chosen.
          const choiceAt = steps.findIndex((st) => st.choices);
          if (languageRef.current && choiceAt >= 0 && index > choiceAt) practiceRef.current.setLanguage(languageRef.current);
        } else if (!saved) {
          checkpoints = { ...checkpoints, [String(index)]: practiceRef.current.capture() };
        }
      } else if (index > current) {
        // Moving on: remember how the passage looks as the new step begins.
        checkpoints = { ...keepUpTo(checkpoints, current), [String(index)]: practiceRef.current.capture() };
      } else if (index < current) {
        // Going back: put the passage back as it was when that step began.
        const saved = checkpoints[String(index)];
        if (saved) practiceRef.current.restore(saved);
        checkpoints = keepUpTo(checkpoints, index);
      }
      checkpointsRef.current = checkpoints;
      if (index !== current) {
        tidyFor(steps, index, practiceRef.current);
        // A note left open (task 5) hides its strophe's words, and its
        // button is out of reach on other steps: every step starts with them closed.
        practiceRef.current.closeNotes();
      }
      // A step gone to (even the same one, by Restart) takes a new start.
      startedStepRef.current = null;
      // A step returned to starts over: its screen is back to how it began,
      // so it isn't done until the user does it again.
      setDoneStepId(null);
      checkRef.current = null;
      setTicked(null);
      setPicking(false);
      setReviewOpen(false);
      update({ step: index, open: true });
    },
    [progress?.step, steps, update]
  );

  // A step's checklist ticks item by item (see advanceChecks): an item only
  // once it has been seen not done, so nothing is ticked before anything
  // was clicked, and in order. The step is done when every item is ticked.
  // If the user then undoes the last item (turns Smart Highlight back on
  // after clearing it), it is no longer done, so Continue never moves on
  // from a screen the next step can't build on. (Two readings in a row, so
  // a passing glitch doesn't count.)
  const checkRef = useRef<{ stepId: string; progress: CheckProgress } | null>(null);
  const [ticked, setTicked] = useState<{ stepId: string; items: boolean[] } | null>(null);
  const [doneStepId, setDoneStepId] = useState<string | null>(null);
  const current = !!step && startStepId === step.id && !!snapshot && !!start;
  // A step's starting screen is taken a moment after it begins. Until then,
  // read the step against the screen as it is now, not the previous step's
  // start: a target worked out from that (the second strophe, before there
  // was one) can come out empty and flash a centred card between tasks.
  const stepStart = current ? start : snapshot;
  const undoneReadsRef = useRef(0);
  useEffect(() => {
    if (!current || !step || !snapshot || !start) return;
    const checks = stepChecks(step);
    if (!checks.length) return;
    const prev = checkRef.current?.stepId === step.id ? checkRef.current.progress : undefined;
    const { progress: next, ticked: items } = advanceChecks(checks, snapshot, start, prev);
    checkRef.current = { stepId: step.id, progress: next };
    setTicked((old) =>
      old?.stepId === step.id && old.items.length === items.length && old.items.every((t, i) => t === items[i])
        ? old
        : { stepId: step.id, items }
    );
    if (!items.every(Boolean)) {
      undoneReadsRef.current += 1;
      if (doneStepId === step.id && undoneReadsRef.current >= 2) setDoneStepId(null);
    } else {
      undoneReadsRef.current = 0;
      setDoneStepId(step.id);
    }
  }, [current, step, snapshot, start, doneStepId]);

  // Steps that move on by themselves once done (closing a color picker).
  const autoAdvance = !!step?.advanceWhenDone && !!progress && doneStepId === step.id && progress.step < steps.length - 1;
  useEffect(() => {
    if (autoAdvance && progress) goTo(progress.step + 1);
  }, [autoAdvance, progress, goTo]);

  if (!progress || !step) return null;

  const done = doneStepId === step.id;
  // A color step: once the colors are on, a click off the picker closes it
  // (and lets go of the selection), as it does outside the tutorial.
  const tickedNow = ticked?.stepId === step.id ? ticked.items : [];
  const pickerClickOff =
    !!step.clickOffClosesPicker &&
    !!snapshot?.colorPickerOpen &&
    stepChecks(step).slice(0, -1).every((_, i) => tickedNow[i]);
  const resultTarget = done ? resolveResult(step, snapshot, start) : undefined;
  const showResult = !!resultTarget;
  const close = () => update({ ...progress, open: false });
  const restart = () => {
    reviewingRef.current = false;
    setReviewing(false);
    goTo(0);
  };
  // Go to a task picked from the review list.
  const review = (index: number) => {
    reviewingRef.current = true;
    setReviewing(true);
    goTo(index);
  };
  const reviewItems = steps.flatMap((st, index) =>
    isActionStep(st) ? [{ index, label: st.reviewLabel ?? resolveTitle(st, snapshot, snapshot) }] : []
  );
  const actionIndex = actionStepIds.indexOf(step.id);

  const checks = stepChecks(step);
  const checklist = checks.length
    ? checks.map((c, i) => ({ label: resolveLabel(c, snapshot, stepStart), done: done || (current && !!tickedNow[i]) }))
    : undefined;

  const actions = isLast && tour.finish === "next" && picking ? (
    <div className="w-full">
      <ReviewList items={reviewItems} onPick={review} />
      <div className="mt-4 flex items-center justify-end gap-3">
        <button type="button" className={tourSecondaryButton} onClick={() => setPicking(false)}>
          Back
        </button>
        <button type="button" className={tourOutlineButton} onClick={restart}>
          Start over
        </button>
      </div>
    </div>
  ) : isLast && tour.finish === "next" ? (
    // Four ways on, as tiles: the main one first, in color.
    <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
      <FinishTile
        primary
        icon={<LuPlus size={20} />}
        title="Start a study"
        detail="Begin a study of your own"
        onClick={() => {
          close();
          setNewStudyOpen(true);
        }}
      />
      <FinishTile icon={<LuMousePointerClick size={20} />} title="Keep exploring" detail="Click around this practice copy" onClick={close} />
      <FinishTile icon={<LuLayoutDashboard size={20} />} title="Back to dashboard" detail="Your studies and tutorials" href="/dashboard/home" />
      <FinishTile icon={<LuListChecks size={20} />} title="Review orientation" detail="Pick a task to try again" onClick={() => setPicking(true)} />
    </div>
  ) : isLast ? (
    <>
      <button type="button" className={tourSecondaryButton} onClick={restart}>
        Restart
      </button>
      <button type="button" className={tourSecondaryButton} onClick={close}>
        Keep exploring
      </button>
      <button
        type="button"
        className={tourPrimaryButton}
        onClick={() => {
          close();
          setCloneStudyOpen(true);
        }}
      >
        Copy to My Studies
      </button>
    </>
  ) : (
    <>
      {progress.step > 0 && (
        <button type="button" className={tourSecondaryButton} onClick={() => goTo(progress.step - 1)}>
          Back
        </button>
      )}
      {/* No Skip: a task's result is what the next task builds on, so the way
          forward appears once the task is done. */}
      {step.choices
        ? step.choices.map((c, i) => (
            <button
              key={c.label}
              type="button"
              // Side by side, alike: neither is the default.
              className={i === step.choices!.length - 1 ? tourPrimaryButton : tourOutlineButton}
              onClick={() => {
                languageRef.current = c.language;
                practiceRef.current.setLanguage(c.language);
                goTo(progress.step + 1);
              }}
            >
              {c.label}
            </button>
          ))
        : (!isActionStep(step) || done) && (
        <button type="button" className={tourPrimaryButton} onClick={() => goTo(progress.step + 1)}>
          {progress.step === 0 ? "Start" : !isActionStep(step) ? "Next" : "Continue"}
        </button>
      )}
    </>
  );

  const progressLabel =
    actionIndex >= 0
      ? `${step.section} · Task ${actionIndex + 1} of ${actionStepIds.length}`
      : progress.step > 0 && !isLast
        ? step.section
        : undefined;

  return (
    <>
      {progress.open && (
        <TourOverlay
          target={resolveTarget(step, snapshot, stepStart)}
          highlight={showResult ? resultTarget : withShown(resolveTarget(step, snapshot, stepStart), resolveShow(step, snapshot, stepStart))}
          tone={showResult ? "result" : "target"}
          allow={step.allow}
          interactive={isActionStep(step)}
          title={isLast && picking ? "Review the orientation" : done && step.doneTitle ? step.doneTitle : resolveTitle(step, snapshot, stepStart)}
          body={isLast && picking ? "Pick a task to try it again. Each one starts the way it did the first time." : resolveBody(step, snapshot, stepStart)}
          action={resolveAction(step, snapshot, stepStart)}
          checklist={checklist}
          progress={progressLabel}
          done={done}
          doneText={done ? resolveDoneText(step, snapshot, start) : undefined}
          clearance={step.clearance}
          dim={step.dim}
          placement={resolvePlacement(step, snapshot, stepStart, done)}
          callout={done ? undefined : resolveCallout(step, snapshot, stepStart)}
          missGlow={done ? undefined : resolveMissGlow(step, snapshot, stepStart)}
          lead={step.lead}
          // The Hebrew reads right to left, its lines starting at the right:
          // the bubble prefers the left, the passage's open side.
          rtl={snapshot?.languageMode === LanguageMode.Hebrew}
          // Clear of the review button above the footer, while reviewing.
          reserveBottom={reviewing && !isLast ? REVIEW_BUTTON_ROOM : 0}
          over={resolveBubbleOver(step, snapshot, stepStart)}
          keepClear={resolveKeepClear(step, snapshot, stepStart)}
          keepTextWhenDone={step.keepTextWhenDone}
          onBlockedClick={pickerClickOff ? () => practiceRef.current.clearSelection() : undefined}
          docked={mode === "phone"}
          // Control names drawn as the controls (same icons and labels).
          formatText={(text) => withControlChips(text, mode)}
          touch={touch}
          onClose={close}
          actions={actions}
        />
      )}

      {/* Reviewing: the task list, folded into the bottom right corner, to go
          to another task (or the end) without working through the rest. */}
      {progress.open && reviewing && !isLast && (
        <ReviewCorner
          items={reviewItems}
          current={progress.step}
          open={reviewOpen}
          onToggle={() => setReviewOpen((o) => !o)}
          onPick={review}
          onEnd={() => review(steps.length - 1)}
          phone={mode === "phone"}
        />
      )}

      {!progress.open && (
        <div
          className={`fixed z-50 flex items-center gap-3 rounded-full border border-primary/40 bg-white py-1.5 pl-4 pr-1.5 text-sm text-body shadow-default dark:bg-boxdark dark:text-bodydark ${
            // Phones: under the header, clear of the bottom bar.
            mode === "phone" ? "left-1/2 -translate-x-1/2 whitespace-nowrap" : "bottom-20 left-4"
          }`}
          style={mode === "phone" ? { top: (document.getElementById("selaHeader")?.getBoundingClientRect().bottom ?? 112) + 8 } : undefined}
        >
          <span>{mode === "phone" ? "Practice copy" : <>Practice copy: changes aren&rsquo;t saved</>}</span>
          <button
            type="button"
            // Resume carries on where the step left off (see the start snapshot).
            // At the end (after Keep exploring): the list of tasks to review.
            onClick={() => {
              if (isLast) setPicking(true);
              update({ ...progress, open: true });
            }}
            className="flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 font-medium text-primary transition hover:bg-primary hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <IconRoute size={16} stroke={2.2} />
            {isLast ? "Review orientation" : "Resume orientation"}
          </button>
        </div>
      )}
      {tour.finish === "next" && <NewStudyModal open={newStudyOpen} setOpen={setNewStudyOpen} />}
    </>
  );
};

export default InterfaceTour;
