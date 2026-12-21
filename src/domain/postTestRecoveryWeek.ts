import type { DayTemplate, SeedSet, TemplateSlot } from '../data/templates';
import type { CanonicalTemplateDay } from '../types/session';

/**
 * Post-test recovery week, 21–27 Dec 2026. Only these dates.
 * Mon 21 and Tue 22 replace the letter for that date. Wed 23–Sun 27 are
 * Christmas rest for every letter. Logged sessions are not rewritten.
 */
export const POST_TEST_RECOVERY_WEEK_START = '2026-12-21';
export const POST_TEST_RECOVERY_DAY1 = '2026-12-21';
export const POST_TEST_RECOVERY_DAY2 = '2026-12-22';
export const POST_TEST_RECOVERY_WEEK_END = '2026-12-27';

export const POST_TEST_RECOVERY_EASY = 'All easy, RPE 5–6.';
export const POST_TEST_RECOVERY_CHRISTMAS = 'Christmas rest.';

const LETTER: Record<string, CanonicalTemplateDay | 'rest'> = {
  [POST_TEST_RECOVERY_DAY1]: 'A',
  [POST_TEST_RECOVERY_DAY2]: 'B',
  '2026-12-23': 'rest',
  '2026-12-24': 'rest',
  '2026-12-25': 'rest',
  '2026-12-26': 'rest',
  '2026-12-27': 'rest',
};

const T1_REST = 180;
const ACC_REST = 90;
const CORE_REST = 60;
const EASY_RPE = '5–6';

export function isPostTestRecoveryWeek(asOf: string): boolean {
  const day = asOf.slice(0, 10);
  return day >= POST_TEST_RECOVERY_WEEK_START && day <= POST_TEST_RECOVERY_WEEK_END;
}

export function isPostTestRecoveryLoadDay(asOf: string): boolean {
  const day = asOf.slice(0, 10);
  return day === POST_TEST_RECOVERY_DAY1 || day === POST_TEST_RECOVERY_DAY2;
}

export function isPostTestRecoveryRestDate(asOf: string): boolean {
  return LETTER[asOf.slice(0, 10)] === 'rest';
}

/** True when this date should replace that letter. Other letters stay on their own table. */
export function isPostTestRecoveryWeekDay(asOf: string, day: CanonicalTemplateDay): boolean {
  const role = LETTER[asOf.slice(0, 10)];
  if (!role) return false;
  if (role === 'rest') return true;
  return role === day;
}

export function postTestRecoveryWeekTemplate(template: DayTemplate, asOf: string): DayTemplate {
  const role = LETTER[asOf.slice(0, 10)];
  if (role === 'A') return day1(template);
  if (role === 'B') return day2(template);
  return restDay(template);
}

/** Home callout. Empty when this date and letter are not the recovery plan. */
export function postTestRecoveryCalloutLines(date: string, day: CanonicalTemplateDay): string[] {
  const ymd = date.slice(0, 10);
  if (isPostTestRecoveryRestDate(ymd)) return [POST_TEST_RECOVERY_CHRISTMAS];
  if (isPostTestRecoveryLoadDay(ymd) && isPostTestRecoveryWeekDay(ymd, day)) {
    return [POST_TEST_RECOVERY_EASY];
  }
  return [];
}

function day1(template: DayTemplate): DayTemplate {
  return {
    ...template,
    title: 'Recovery Day 1',
    focus: 'Recovery week',
    slots: [
      lift({
        slot_id: 'rw-a-squat',
        role: 'T1',
        exercise_id: 'squat_low_bar',
        displayName: 'Squat',
        note: 'Drop to 50 kg if warm-ups feel sluggish. Smooth technique work.',
        sets: workSets(3, 52.5, 5, T1_REST),
      }),
      lift({
        slot_id: 'rw-a-bench',
        role: 'T1',
        exercise_id: 'bench_paused',
        displayName: 'Tempo paused bench',
        note: '3 s lowering, 1 s pause on lower chest, forearms vertical.',
        skipWarmup: true,
        sets: workSets(3, 37.5, 5, T1_REST),
      }),
      easySlot({
        slot_id: 'rw-a-pull',
        role: 'accessory',
        exercise_id: 'lat_pulldown_band',
        displayName: 'Pulldowns',
        alternatives: ['pull_up', 'pull_up_cable'],
        note: 'Easy. Enter the load.',
        reps: 8,
        rest_sec: ACC_REST,
        open_load: true,
      }),
      easySlot({
        slot_id: 'rw-a-bird',
        role: 'core',
        exercise_id: 'bird_dog',
        displayName: 'Bird dogs',
        note: 'Easy. Bodyweight.',
        reps: 8,
        rest_sec: CORE_REST,
      }),
    ],
  };
}

function day2(template: DayTemplate): DayTemplate {
  return {
    ...template,
    title: 'Recovery Day 2',
    focus: 'Recovery week',
    slots: [
      lift({
        slot_id: 'rw-b-rdl',
        role: 'T1',
        exercise_id: 'rdl',
        displayName: 'RDL',
        note: 'Gentle on lower back.',
        skipWarmup: true,
        sets: workSets(3, 45, 8, T1_REST),
      }),
      easySlot({
        slot_id: 'rw-b-press',
        role: 'accessory',
        exercise_id: 'overhead_press',
        displayName: 'Light dumbbell bench or overhead press',
        alternatives: ['press_db_seated_single', 'bench_db_single'],
        note: 'Light. Enter the load.',
        reps: 8,
        sets: 3,
        rest_sec: ACC_REST,
        open_load: true,
        plan_label: '3 × 8',
      }),
      easySlot({
        slot_id: 'rw-b-row',
        role: 'accessory',
        exercise_id: 'row_db',
        displayName: 'Cable rows or face pulls',
        alternatives: ['face_pull_band', 'row_barbell'],
        note: 'Easy. Enter the load.',
        reps: 10,
        rest_sec: ACC_REST,
        open_load: true,
      }),
    ],
  };
}

function restDay(template: DayTemplate): DayTemplate {
  return { ...template, title: 'Rest', focus: 'Recovery week', slots: [] };
}

function workSets(count: number, weight_kg: number, reps: number, rest_sec: number): SeedSet[] {
  return Array.from({ length: count }, () => ({
    weight_kg,
    reps,
    rpe: 6,
    rpe_label: EASY_RPE,
    rest_sec,
  }));
}

function lift(options: {
  slot_id: string;
  role: TemplateSlot['role'];
  exercise_id: TemplateSlot['exercise_id'];
  displayName: string;
  note: string;
  sets: SeedSet[];
  skipWarmup?: boolean;
}): TemplateSlot {
  return {
    slot_id: options.slot_id,
    role: options.role,
    exercise_id: options.exercise_id,
    alternatives: [],
    displayName: options.displayName,
    note: options.note,
    ...(options.skipWarmup ? { skipWarmup: true } : {}),
    sets: options.sets,
  };
}

function easySlot(options: {
  slot_id: string;
  role: TemplateSlot['role'];
  exercise_id: TemplateSlot['exercise_id'];
  displayName: string;
  note: string;
  reps: number;
  rest_sec: number;
  alternatives?: TemplateSlot['alternatives'];
  open_load?: boolean;
  sets?: number;
  plan_label?: string;
}): TemplateSlot {
  const count = options.sets ?? 3;
  return {
    slot_id: options.slot_id,
    role: options.role,
    exercise_id: options.exercise_id,
    alternatives: options.alternatives ?? [],
    displayName: options.displayName,
    note: options.note,
    skipWarmup: true,
    plan_label: options.plan_label ?? '2–3 easy sets',
    counts_toward_tm: false,
    sets: workSets(count, 0, options.reps, options.rest_sec).map((set) =>
      options.open_load ? { ...set, open_load: true } : set,
    ),
  };
}
