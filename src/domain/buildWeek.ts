import type { DayTemplate, SeedSet, TemplateSlot } from '../data/templates';
import type { CanonicalTemplateDay } from '../types/session';

/**
 * Build weeks after the transition week. Only these dates, and only the
 * letter that belongs to that date. Logged sessions are not rewritten.
 * 14–18 Dec is the taper week in taperWeek.ts, not this table.
 */
const BUILD_WEEK_OF_30_NOV: Record<string, CanonicalTemplateDay> = {
  '2026-11-30': 'A',
  '2026-12-01': 'B',
  '2026-12-03': 'C',
  '2026-12-04': 'D',
};

const BUILD_WEEK_OF_7_DEC: Record<string, CanonicalTemplateDay> = {
  '2026-12-07': 'A',
  '2026-12-08': 'B',
  '2026-12-10': 'C',
  '2026-12-11': 'D',
};

const T1_REST = 180;
const ACC_REST = 90;
const CORE_REST = 60;

export function isBuildWeekDay(asOf: string, day: CanonicalTemplateDay): boolean {
  const date = asOf.slice(0, 10);
  return BUILD_WEEK_OF_30_NOV[date] === day || BUILD_WEEK_OF_7_DEC[date] === day;
}

export function buildWeekTemplate(template: DayTemplate, asOf: string): DayTemplate {
  if (BUILD_WEEK_OF_7_DEC[asOf.slice(0, 10)] === template.id) return weekOf7Dec(template);
  return weekOf30Nov(template);
}

function weekOf30Nov(template: DayTemplate): DayTemplate {
  if (template.id === 'A') {
    return dayA(template, 55, 'Warm-ups 20×5, 25×5, 35×3, 45×2. Belt on work sets. Knee sleeves.');
  }
  if (template.id === 'B') {
    return dayB(template, 45, undefined, 'Pins a notch or two higher than last week.');
  }
  if (template.id === 'C') {
    return dayC(template, 62.5, 'Warm-ups 20 / 40 / 50 / 60. Belt on the last set or two.');
  }
  return dayD(template);
}

function weekOf7Dec(template: DayTemplate): DayTemplate {
  if (template.id === 'A') {
    return dayA(
      template,
      52.5,
      'Warm-ups 20×5, 25×5, 35×3, 45×2. Belt on work sets. Knee sleeves. Narrower stance; rack if hips lead.',
    );
  }
  if (template.id === 'B') {
    return dayB(template, 47.5, 'Slightly wider grip; safety pins in.', 'Pins ~15–20 cm above chest.');
  }
  if (template.id === 'C') {
    return dayC(
      template,
      65,
      "Warm-ups 20 / 40 / 50 / 60. First set may be beltless, belt on the last set or two. If last week's top set felt > RPE 7, use 62.5.",
    );
  }
  return dayD(template);
}

function dayA(template: DayTemplate, squatKg: number, squatNote: string): DayTemplate {
  return {
    ...template,
    title: 'Squat day',
    focus: 'Build week',
    slots: [
      {
        slot_id: 'bw-a-squat',
        role: 'T1',
        exercise_id: 'squat_low_bar',
        alternatives: [],
        displayName: 'Low-bar squat',
        note: squatNote,
        skipWarmup: true,
        sets: [
          warm(20, 5),
          warm(25, 5),
          warm(35, 3),
          warm(45, 2),
          ...workSets(3, squatKg, 5, T1_REST),
        ],
      },
      slot({
        slot_id: 'bw-a-paused-squat',
        role: 'accessory',
        exercise_id: 'squat_low_bar_paused',
        displayName: 'Paused squat (2 s pause)',
        note: '2 s pause.',
        weight_kg: 45,
        reps: 3,
        sets: 2,
        rest_sec: T1_REST,
        counts_toward_tm: false,
      }),
      slot({
        slot_id: 'bw-a-bench',
        role: 'T1',
        exercise_id: 'bench_regular',
        displayName: 'Bench press',
        weight_kg: 45,
        reps: 4,
        sets: 3,
        rest_sec: T1_REST,
      }),
      slot({
        slot_id: 'bw-a-rollout',
        role: 'core',
        exercise_id: 'ab_rollout',
        displayName: 'Ab rollout from knees',
        plan_label: '3 × 8–10',
        note: 'Bodyweight. 8–10 reps.',
        weight_kg: 0,
        reps: 8,
        sets: 3,
        rest_sec: CORE_REST,
        counts_toward_tm: false,
      }),
    ],
  };
}

function dayB(template: DayTemplate, pinKg: number, benchNote: string | undefined, pinNote: string): DayTemplate {
  return {
    ...template,
    title: 'Bench day',
    focus: 'Build week',
    slots: [
      slot({
        slot_id: 'bw-b-bench',
        role: 'T1',
        exercise_id: 'bench_regular',
        displayName: 'Bench press',
        ...(benchNote ? { note: benchNote } : {}),
        weight_kg: 47.5,
        reps: 4,
        sets: 3,
        rest_sec: T1_REST,
      }),
      slot({
        slot_id: 'bw-b-paused',
        role: 'accessory',
        exercise_id: 'bench_paused',
        displayName: 'Paused bench (2 s pause)',
        note: '2 s pause.',
        weight_kg: 40,
        reps: 3,
        sets: 3,
        rest_sec: T1_REST,
        counts_toward_tm: false,
      }),
      slot({
        slot_id: 'bw-b-pin',
        role: 'accessory',
        exercise_id: 'bench_pin',
        displayName: 'Pin press',
        note: pinNote,
        weight_kg: pinKg,
        reps: 3,
        sets: 3,
        rest_sec: T1_REST,
        counts_toward_tm: false,
      }),
    ],
  };
}

function dayC(template: DayTemplate, deadliftKg: number, deadliftNote: string): DayTemplate {
  return {
    ...template,
    title: 'Deadlift day',
    focus: 'Build week',
    slots: [
      {
        slot_id: 'bw-c-deadlift',
        role: 'T1',
        exercise_id: 'deadlift_conventional',
        alternatives: [],
        displayName: 'Conventional deadlift',
        note: deadliftNote,
        skipWarmup: true,
        sets: [
          warm(20, 5),
          warm(40, 5),
          warm(50, 3),
          warm(60, 2),
          ...workSets(3, deadliftKg, 5, T1_REST),
        ],
      },
      slot({
        slot_id: 'bw-c-thrust',
        role: 'accessory',
        exercise_id: 'hip_thrust',
        displayName: 'Hip thrust',
        weight_kg: 45,
        reps: 12,
        sets: 3,
        rest_sec: ACC_REST,
        counts_toward_tm: false,
      }),
      slot({
        slot_id: 'bw-c-rdl',
        role: 'accessory',
        exercise_id: 'rdl',
        displayName: 'RDL',
        weight_kg: 40,
        reps: 8,
        sets: 3,
        rest_sec: ACC_REST,
        counts_toward_tm: false,
      }),
      slot({
        slot_id: 'bw-c-plank',
        role: 'core',
        exercise_id: 'side_plank',
        displayName: 'Side plank',
        note: 'Bodyweight.',
        weight_kg: 0,
        reps: 20,
        sets: 3,
        rest_sec: CORE_REST,
        counts_toward_tm: false,
      }),
    ],
  };
}

function dayD(template: DayTemplate): DayTemplate {
  return {
    ...template,
    title: 'Bench volume',
    focus: 'Build week',
    slots: [
      slot({
        slot_id: 'bw-d-bench',
        role: 'T1',
        exercise_id: 'bench_regular_volume',
        displayName: 'Bench press',
        weight_kg: 37.5,
        reps: 8,
        sets: 5,
        rest_sec: ACC_REST,
      }),
      slot({
        slot_id: 'bw-d-front',
        role: 'accessory',
        exercise_id: 'front_squat_light',
        displayName: 'Front squat',
        weight_kg: 30,
        reps: 6,
        sets: 3,
        rest_sec: ACC_REST,
        counts_toward_tm: false,
      }),
      slot({
        slot_id: 'bw-d-pull',
        role: 'accessory',
        exercise_id: 'pull_up',
        displayName: 'Pull-up',
        alternatives: ['lat_pulldown_band', 'pull_up_cable'],
        plan_label: '3 × 6–8',
        note: 'Or lat pulldown. 6–8 reps.',
        weight_kg: 0,
        reps: 6,
        sets: 3,
        rest_sec: ACC_REST,
        counts_toward_tm: false,
      }),
      slot({
        slot_id: 'bw-d-curl',
        role: 'accessory',
        exercise_id: 'curl_db',
        displayName: 'DB curl',
        optional: true,
        weight_kg: 8,
        reps: 12,
        sets: 2,
        rest_sec: CORE_REST,
        counts_toward_tm: false,
      }),
      slot({
        slot_id: 'bw-d-pushdown',
        role: 'accessory',
        exercise_id: 'cable_rope_pushdown',
        displayName: 'Tricep pushdown',
        optional: true,
        plan_label: '2 × 12',
        note: 'Enter the stack.',
        weight_kg: 0,
        reps: 12,
        sets: 2,
        rest_sec: CORE_REST,
        open_load: true,
        counts_toward_tm: false,
      }),
    ],
  };
}

function warm(weight_kg: number, reps: number): SeedSet {
  return { weight_kg, reps, rpe: 5, rpe_label: '', warmup: true, rest_sec: 60 };
}

function workSets(count: number, weight_kg: number, reps: number, rest_sec: number): SeedSet[] {
  return Array.from({ length: count }, () => ({
    weight_kg,
    reps,
    rpe: 6,
    rpe_label: '',
    rest_sec,
  }));
}

function slot(options: {
  slot_id: string;
  role: TemplateSlot['role'];
  exercise_id: TemplateSlot['exercise_id'];
  displayName: string;
  weight_kg: number;
  reps: number;
  sets: number;
  rest_sec: number;
  note?: string;
  plan_label?: string;
  optional?: boolean;
  alternatives?: TemplateSlot['alternatives'];
  open_load?: boolean;
  counts_toward_tm?: false;
}): TemplateSlot {
  return {
    slot_id: options.slot_id,
    role: options.role,
    exercise_id: options.exercise_id,
    alternatives: options.alternatives ?? [],
    displayName: options.displayName,
    skipWarmup: true,
    ...(options.optional ? { optional: true } : {}),
    ...(options.note ? { note: options.note } : {}),
    ...(options.plan_label ? { plan_label: options.plan_label } : {}),
    ...(options.counts_toward_tm === false ? { counts_toward_tm: false as const } : {}),
    sets: workSets(options.sets, options.weight_kg, options.reps, options.rest_sec).map((set) =>
      options.open_load ? { ...set, open_load: true } : set,
    ),
  };
}
