import type { DayTemplate, SeedSet, TemplateSlot } from '../data/templates';
import type { CanonicalTemplateDay } from '../types/session';

/**
 * Holiday Bridge Week, 28 Dec 2026–3 Jan 2027. Only these dates.
 * Mon 28 and Tue 29 replace the letter for that date. Wed 30 Dec–Sun 3 Jan
 * are rest for every letter. 2027 Block 1 is not added here.
 * Logged sessions are not rewritten.
 */
export const HOLIDAY_BRIDGE_WEEK_START = '2026-12-28';
export const HOLIDAY_BRIDGE_DAY1 = '2026-12-28';
export const HOLIDAY_BRIDGE_DAY2 = '2026-12-29';
export const HOLIDAY_BRIDGE_WEEK_END = '2027-01-03';

export const HOLIDAY_BRIDGE_EASY = 'All easy, ~RPE 6.';
export const HOLIDAY_BRIDGE_REST = 'Holiday rest.';

const LETTER: Record<string, CanonicalTemplateDay | 'rest'> = {
  [HOLIDAY_BRIDGE_DAY1]: 'A',
  [HOLIDAY_BRIDGE_DAY2]: 'B',
  '2026-12-30': 'rest',
  '2026-12-31': 'rest',
  '2027-01-01': 'rest',
  '2027-01-02': 'rest',
  '2027-01-03': 'rest',
};

const T1_REST = 180;
const ACC_REST = 90;
const CORE_REST = 60;
const EASY_RPE = '~6';

export function isHolidayBridgeWeek(asOf: string): boolean {
  const day = asOf.slice(0, 10);
  return day >= HOLIDAY_BRIDGE_WEEK_START && day <= HOLIDAY_BRIDGE_WEEK_END;
}

export function isHolidayBridgeLoadDay(asOf: string): boolean {
  const day = asOf.slice(0, 10);
  return day === HOLIDAY_BRIDGE_DAY1 || day === HOLIDAY_BRIDGE_DAY2;
}

export function isHolidayBridgeRestDate(asOf: string): boolean {
  return LETTER[asOf.slice(0, 10)] === 'rest';
}

/** True when this date should replace that letter. Other letters stay on their own table. */
export function isHolidayBridgeWeekDay(asOf: string, day: CanonicalTemplateDay): boolean {
  const role = LETTER[asOf.slice(0, 10)];
  if (!role) return false;
  if (role === 'rest') return true;
  return role === day;
}

export function holidayBridgeWeekTemplate(template: DayTemplate, asOf: string): DayTemplate {
  const role = LETTER[asOf.slice(0, 10)];
  if (role === 'A') return day1(template);
  if (role === 'B') return day2(template);
  return restDay(template);
}

/** Home callout. Empty when this date and letter are not the bridge plan. */
export function holidayBridgeCalloutLines(date: string, day: CanonicalTemplateDay): string[] {
  const ymd = date.slice(0, 10);
  if (isHolidayBridgeRestDate(ymd)) return [HOLIDAY_BRIDGE_REST];
  if (isHolidayBridgeLoadDay(ymd) && isHolidayBridgeWeekDay(ymd, day)) {
    return [HOLIDAY_BRIDGE_EASY];
  }
  return [];
}

function day1(template: DayTemplate): DayTemplate {
  return {
    ...template,
    title: 'Bridge Day 1',
    focus: 'Holiday Bridge Week',
    slots: [
      lift({
        slot_id: 'hb-a-squat',
        role: 'T1',
        exercise_id: 'squat_low_bar',
        displayName: 'Squat',
        note: 'Smooth technique work. Plate depth cue.',
        sets: workSets(3, 55, 5, T1_REST),
      }),
      lift({
        slot_id: 'hb-a-bench',
        role: 'T1',
        exercise_id: 'bench_paused',
        displayName: 'Tempo paused bench',
        note: '37.5–40 kg. 3 s lowering, 1 s pause on lower chest, forearms vertical.',
        skipWarmup: true,
        sets: workSets(3, 37.5, 5, T1_REST),
      }),
      easySlot({
        slot_id: 'hb-a-pull',
        role: 'accessory',
        exercise_id: 'lat_pulldown_band',
        displayName: 'Pulldowns',
        alternatives: ['pull_up', 'pull_up_cable'],
        note: 'Easy. RPE 6. Enter the load.',
        reps: 8,
        rest_sec: ACC_REST,
        open_load: true,
      }),
      easySlot({
        slot_id: 'hb-a-bird',
        role: 'core',
        exercise_id: 'bird_dog',
        displayName: 'Bird dogs',
        note: 'Easy. Bodyweight. RPE 6.',
        reps: 8,
        rest_sec: CORE_REST,
      }),
    ],
  };
}

function day2(template: DayTemplate): DayTemplate {
  return {
    ...template,
    title: 'Bridge Day 2',
    focus: 'Holiday Bridge Week',
    slots: [
      lift({
        slot_id: 'hb-b-dl',
        role: 'T1',
        exercise_id: 'deadlift_conventional',
        displayName: 'Dead-stop deadlift',
        note: 'Neutral back. Or swap to RDL 45–50 kg 3×8 if you want it gentler on the lower back.',
        alternatives: ['rdl'],
        sets: workSets(2, 65, 5, T1_REST),
      }),
      easySlot({
        slot_id: 'hb-b-press',
        role: 'accessory',
        exercise_id: 'overhead_press',
        displayName: 'Light dumbbell bench or overhead press',
        alternatives: ['press_db_seated_single', 'bench_db_single'],
        note: 'Easy, RPE 6. Enter the load.',
        reps: 8,
        sets: 3,
        rest_sec: ACC_REST,
        open_load: true,
        plan_label: '3 × 8',
      }),
      easySlot({
        slot_id: 'hb-b-row',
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
  return { ...template, title: 'Rest', focus: 'Holiday Bridge Week', slots: [] };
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
  alternatives?: TemplateSlot['alternatives'];
}): TemplateSlot {
  return {
    slot_id: options.slot_id,
    role: options.role,
    exercise_id: options.exercise_id,
    alternatives: options.alternatives ?? [],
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
