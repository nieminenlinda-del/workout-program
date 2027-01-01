import { EXERCISE_CATALOG, exerciseEquipment, type ExerciseId } from '../types/exercises';
import { isBarbellSquat } from './dashboard';
import type {
  CanonicalTemplateDay,
  LoggedLift,
  SessionDraft,
  SessionLog,
  TemplateDay,
} from '../types/session';
import { DEFAULT_READINESS } from '../types/session';
import { dayTemplateForDate, isC1ReturnWeek, isC2Week, isRecoveryWeek } from './programWeek';
import { testWeekRole } from './testWeek';
import { isTaperLoadDay } from './taperWeek';
import { isPostTestRecoveryLoadDay } from './postTestRecoveryWeek';
import { isHolidayBridgeLoadDay } from './holidayBridgeWeek';
import { isPreopTaper } from './block2027';
import { canonicalTemplateDay, todayIsoDate } from './templateDay';
import { withComputedLight } from './readiness';
import { attachWarmups, warmupKindFor } from './warmupLadder';

/** Mon/Tue of test week. The Friday test day is not included, so the bench 1RM still counts. */
function isTestWeekTrainingDay(date: string): boolean {
  const role = testWeekRole(date);
  return role === 'opener' || role === 'pull';
}

export function newSessionId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `ses_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function liftsFromTemplate(
  day: CanonicalTemplateDay,
  asOf = todayIsoDate(),
  logs: readonly SessionLog[] = [],
): LoggedLift[] {
  const template = dayTemplateForDate(day, asOf, { logs, hold: true });
  return template.slots.map((slot) => {
    const meta = EXERCISE_CATALOG[slot.exercise_id];
    const sets = slot.sets.map((s) => ({
      weight_kg: s.weight_kg,
      reps: s.reps,
      // An empty band means this set has no prescribed RPE.
      ...(s.rpe_label === '' ? {} : { rpe: s.rpe }),
      completed: false,
      amrap: s.amrap,
      warmup: s.warmup,
      target_weight_kg: s.weight_kg,
      target_reps: s.reps,
      ...(s.rpe_label ? { rpe_label: s.rpe_label } : {}),
      ...(s.part_label ? { part_label: s.part_label } : {}),
      ...(s.weight_label ? { weight_label: s.weight_label } : {}),
      ...(s.open_load ? { open_load: true } : {}),
    }));
    const fixedWarmups = Boolean(slot.skipWarmup && slot.sets.some((set) => set.warmup));
    return {
      name: slot.displayName ?? meta.name,
      style: meta.style,
      exercise_id: slot.exercise_id,
      slot_id: slot.slot_id,
      equipment: exerciseEquipment(slot.exercise_id),
      ...(slot.counts_toward_tm === false ? { counts_toward_tm: false as const } : {}),
      ...(fixedWarmups ? { keep_warmups: true as const } : {}),
      ...(isBarbellSquat(slot.exercise_id) ? { bar_position: 'low_bar' as const } : {}),
      sets: slot.skipWarmup ? sets : attachWarmups(sets, warmupKindFor(slot.exercise_id)),
    };
  });
}

export function createDraftSession(
  templateDay: TemplateDay = 'A',
  date = todayIsoDate(),
  logs: readonly SessionLog[] = [],
): SessionDraft {
  const canonical = canonicalTemplateDay(templateDay);
  return {
    session_id: newSessionId(),
    date,
    template_day: canonical,
    readiness: withComputedLight(DEFAULT_READINESS),
    lifts: liftsFromTemplate(canonical, date, logs),
    pain_flag: false,
    pain_note: '',
    notes: '',
    ...(isRecoveryWeek(date) ||
    isC1ReturnWeek(date) ||
    isC2Week(date) ||
    isTestWeekTrainingDay(date) ||
    isTaperLoadDay(date) ||
    isPostTestRecoveryLoadDay(date) ||
    isHolidayBridgeLoadDay(date) ||
    isPreopTaper(date)
      ? { counts_toward_tm: false as const }
      : {}),
    status: 'draft',
    updated_at: new Date().toISOString(),
  };
}

export function swapLiftExercise(draft: SessionDraft, liftIndex: number, exerciseId: LoggedLift['exercise_id']): SessionDraft {
  const meta = EXERCISE_CATALOG[exerciseId];
  const lifts = draft.lifts.map((lift, i) => {
    if (i !== liftIndex) return lift;
    const next: LoggedLift = {
      ...lift,
      exercise_id: exerciseId,
      name: meta.name,
      style: meta.style,
      equipment: exerciseEquipment(exerciseId),
    };
    if (isBarbellSquat(exerciseId)) next.bar_position = lift.bar_position ?? 'low_bar';
    else delete next.bar_position;
    return next;
  });
  return { ...draft, lifts, updated_at: new Date().toISOString() };
}

export function setSquatBarPosition(
  draft: SessionDraft,
  liftIndex: number,
  position: NonNullable<LoggedLift['bar_position']>,
): SessionDraft {
  const lifts = draft.lifts.map((lift, index) =>
    index === liftIndex && isBarbellSquat(lift.exercise_id) ? { ...lift, bar_position: position } : lift,
  );
  return { ...draft, lifts, updated_at: new Date().toISOString() };
}

export function isBarbellSquatId(exerciseId: ExerciseId): boolean {
  return isBarbellSquat(exerciseId);
}

export function completedSetCount(draft: SessionDraft): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const lift of draft.lifts) {
    for (const set of lift.sets) {
      total += 1;
      if (set.completed) done += 1;
    }
  }
  return { done, total };
}

export function toPersistedSession(draft: SessionDraft): SessionDraft {
  return {
    ...draft,
    status: 'complete',
    updated_at: new Date().toISOString(),
  };
}
