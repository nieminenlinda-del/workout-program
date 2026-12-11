import type { DayTemplate, SeedSet, TemplateSlot } from '../data/templates';
import type { CanonicalTemplateDay } from '../types/session';

/**
 * Taper and 1RM test, 14–19 Dec 2026. Only these dates.
 * Mon 14 and Tue 15 replace the letter for that date. Wed 16 and Thu 17 are
 * rest for every letter. Fri 18 and the Sat 19 backup replace every letter
 * with the test, the same way the 20 Nov test day does.
 * Logged sessions are not rewritten.
 */
export const TAPER_WEEK_START = '2026-12-14';
export const TAPER_DAY1 = '2026-12-14';
export const TAPER_DAY2 = '2026-12-15';
export const TAPER_REST_WED = '2026-12-16';
export const TAPER_REST_THU = '2026-12-17';
export const TAPER_TEST_DATE = '2026-12-18';
export const TAPER_BACKUP_DATE = '2026-12-19';

export const TAPER_STOP_RULE = 'Stop any lift if pain goes above 2/10.';
export const TAPER_NO_CUT = 'No weight cut.';
export const TAPER_ATTEMPT_REST = '3–5 min rest between attempts.';
export const TAPER_BACKUP_NOTE = 'Sat 19 Dec is the backup.';

const LETTER: Record<string, CanonicalTemplateDay | 'rest' | 'test' | 'backup'> = {
  [TAPER_DAY1]: 'A',
  [TAPER_DAY2]: 'B',
  [TAPER_REST_WED]: 'rest',
  [TAPER_REST_THU]: 'rest',
  [TAPER_TEST_DATE]: 'test',
  [TAPER_BACKUP_DATE]: 'backup',
};

const T1_REST = 180;
const WARM_REST = 60;

export function isTaperWeek(asOf: string): boolean {
  const day = asOf.slice(0, 10);
  return day >= TAPER_DAY1 && day <= TAPER_BACKUP_DATE;
}

export function isTaperLoadDay(asOf: string): boolean {
  const day = asOf.slice(0, 10);
  return day === TAPER_DAY1 || day === TAPER_DAY2;
}

export function isTaperRestDate(asOf: string): boolean {
  const day = asOf.slice(0, 10);
  return day === TAPER_REST_WED || day === TAPER_REST_THU;
}

/** True when this date should replace that letter. Other letters stay on their own table. */
export function isTaperWeekDay(asOf: string, day: CanonicalTemplateDay): boolean {
  const role = LETTER[asOf.slice(0, 10)];
  if (!role) return false;
  if (role === 'rest' || role === 'test' || role === 'backup') return true;
  return role === day;
}

export function taperWeekTemplate(template: DayTemplate, asOf: string): DayTemplate {
  const role = LETTER[asOf.slice(0, 10)];
  if (role === 'A') return day1(template);
  if (role === 'B') return day2(template);
  if (role === 'rest') return restDay(template);
  if (role === 'backup') return testDay(template, true);
  return testDay(template, false);
}

/** Home callout. Empty when this date and letter are not the taper plan. */
export function taperCalloutLines(date: string, day: CanonicalTemplateDay): string[] {
  const ymd = date.slice(0, 10);
  if (ymd === TAPER_TEST_DATE) {
    return [TAPER_STOP_RULE, TAPER_ATTEMPT_REST, `${TAPER_NO_CUT} ${TAPER_BACKUP_NOTE}`];
  }
  if (ymd === TAPER_BACKUP_DATE) {
    return ['Backup for Fri 18 Dec. Same attempts.', TAPER_STOP_RULE, TAPER_ATTEMPT_REST, TAPER_NO_CUT];
  }
  if (isTaperRestDate(ymd)) return ['Rest day.', TAPER_NO_CUT];
  if (isTaperLoadDay(ymd) && isTaperWeekDay(ymd, day)) {
    return ['About RPE 6. No accessories.', TAPER_NO_CUT];
  }
  return [];
}

function day1(template: DayTemplate): DayTemplate {
  return {
    ...template,
    title: 'Squat + paused bench',
    focus: 'Taper week',
    slots: [
      lift({
        slot_id: 'tp-a-squat',
        exercise_id: 'squat_low_bar',
        displayName: 'Low-bar squat',
        note: 'Belt, knee sleeves, plate depth cue. Warm-ups 20×5, 30×4, 40×3, 47.5×2.',
        sets: [warm(20, 5), warm(30, 4), warm(40, 3), warm(47.5, 2), work(52.5, 3), work(52.5, 3)],
      }),
      lift({
        slot_id: 'tp-a-bench',
        exercise_id: 'bench_paused',
        displayName: 'Paused bench',
        note: 'Same slightly wider grip. Safety pins in.',
        sets: [work(45, 1), work(42.5, 2), work(42.5, 2)],
      }),
    ],
  };
}

function day2(template: DayTemplate): DayTemplate {
  return {
    ...template,
    title: 'Deadlift + paused bench',
    focus: 'Taper week',
    slots: [
      lift({
        slot_id: 'tp-b-dl',
        exercise_id: 'deadlift_conventional',
        displayName: 'Conventional deadlift',
        note: 'Dead-stop. Belt optional. Warm-ups 20×5, 40×3, 50×2.',
        sets: [warm(20, 5), warm(40, 3), warm(50, 2), work(60, 3), work(60, 3)],
      }),
      lift({
        slot_id: 'tp-b-bench',
        exercise_id: 'bench_paused',
        displayName: 'Paused bench',
        note: 'Same grip. Safety pins in.',
        plan_label: '42.5 kg × 1',
        sets: [work(42.5, 1)],
      }),
    ],
  };
}

function restDay(template: DayTemplate): DayTemplate {
  return { ...template, title: 'Rest', focus: 'Taper week', slots: [] };
}

function testDay(template: DayTemplate, backup: boolean): DayTemplate {
  return {
    ...template,
    title: backup ? '3-lift 1RM · backup' : '3-lift 1RM',
    focus: backup ? '1RM test backup' : '1RM test',
    slots: [
      lift({
        slot_id: 'tp-test-squat',
        exercise_id: 'squat_low_bar',
        displayName: 'Low-bar squat',
        note: 'Belt, knee sleeves, plate depth cue. Warm-ups 20×5, 30×4, 40×3, 50×2, 55×1.',
        plan_label: '60 / 65–67.5 / 70–72.5 kg',
        sets: [
          warm(20, 5),
          warm(30, 4),
          warm(40, 3),
          warm(50, 2),
          warm(55, 1),
          attempt(60),
          attempt(65, '65–67.5'),
          attempt(70, '70–72.5'),
        ],
      }),
      lift({
        slot_id: 'tp-test-bench',
        exercise_id: 'bench_paused',
        displayName: 'Paused bench',
        note: 'Paused. Same slightly wider grip. Safety pins in. Warm-ups 20×8, 30×5, 40×3, 45×1, 47.5×1.',
        plan_label: '52.5 / 55–57.5 / 57.5–60 kg',
        sets: [
          warm(20, 8),
          warm(30, 5),
          warm(40, 3),
          warm(45, 1),
          warm(47.5, 1),
          attempt(52.5),
          attempt(55, '55–57.5'),
          attempt(57.5, '57.5–60'),
        ],
      }),
      lift({
        slot_id: 'tp-test-dl',
        exercise_id: 'deadlift_conventional',
        displayName: 'Conventional deadlift',
        note: 'Warm-ups 20×5, 40×3, 50×2, 60×1, 65×1. Attempt 3 only if Attempt 2 stays neutral and pain-free.',
        plan_label: '70 / 75–77.5 / 80–85 kg',
        sets: [
          warm(20, 5),
          warm(40, 3),
          warm(50, 2),
          warm(60, 1),
          warm(65, 1),
          attempt(70),
          attempt(75, '75–77.5'),
          attempt(80, '80–85'),
        ],
      }),
    ],
  };
}

function warm(weight_kg: number, reps: number): SeedSet {
  return { weight_kg, reps, rpe: 5, rpe_label: '', warmup: true, rest_sec: WARM_REST };
}

function work(weight_kg: number, reps: number): SeedSet {
  return { weight_kg, reps, rpe: 6, rest_sec: T1_REST };
}

function attempt(weight_kg: number, weight_label?: string): SeedSet {
  return {
    weight_kg,
    reps: 1,
    rpe: 8,
    rpe_label: '',
    rest_sec: T1_REST,
    ...(weight_label ? { weight_label } : {}),
  };
}

function lift(options: {
  slot_id: string;
  exercise_id: TemplateSlot['exercise_id'];
  displayName: string;
  note: string;
  sets: SeedSet[];
  plan_label?: string;
}): TemplateSlot {
  return {
    slot_id: options.slot_id,
    role: 'T1',
    exercise_id: options.exercise_id,
    alternatives: [],
    displayName: options.displayName,
    note: options.note,
    skipWarmup: true,
    ...(options.plan_label ? { plan_label: options.plan_label } : {}),
    sets: options.sets,
  };
}
